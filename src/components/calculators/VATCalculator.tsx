import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronDown, FileText, Info, Minus, Plus, Receipt, RotateCcw, Trash2 } from 'lucide-react';
import SharePrintButtons from '../SharePrintButtons';
import { TaxPieChart } from '../ui/ChartComponents';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { PageGuide } from '../ui/PageGuide';
import { vatGuide } from '../../data/guides/vat';
import { RangeSlider } from '../ui/RangeSlider';
import { MoneyInput } from '../ui/MoneyInput';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { NUMBER_LOCALE, formatFixed } from '../../utils/localeFormat';
import { MAX_VAT_SUM, VAT_RATES, splitVat, type VatMode, type VatParts } from '../../utils/vat';
import { BUDGET_YEAR, MRP } from '../../data/budgetConstants';
import { NextSteps } from '../ui/NextSteps';

interface VATItem {
  id: string;
  description: string;
  amount: number;
  rate: number;
}

interface HistoryEntry {
  id: string;
  mode: VatMode;
  sum: number;
  rate: number;
  timestamp: Date;
}

const MODES = [
  { id: 'add', icon: Plus },
  { id: 'extract', icon: Minus },
  { id: 'bulk', icon: FileText },
] as const;

/** В историю попадает сумма, которую перестали менять, а не каждая набранная цифра. */
const HISTORY_DELAY = 1500;
const HISTORY_SIZE = 10;
/** Порог постановки на учёт по НДС, НК РК ст. 99 п. 4. */
const THRESHOLD_MRP = 10_000;

const SELECT = 'min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-green-500';
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function VATCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [mode, setMode] = useState<VatMode | 'bulk'>('add');
  const [amount, setAmount] = useState<string>('100000');
  const [vatRate, setVatRate] = useState<string>('16');
  const [precision, setPrecision] = useState<number>(2);

  const [items, setItems] = useState<VATItem[]>([]);
  const [newItemDescription, setNewItemDescription] = useState<string>('');
  const [newItemAmount, setNewItemAmount] = useState<string>('');
  const [newItemVatRate, setNewItemVatRate] = useState<string>('16');

  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const money = (value: number) => `${value.toLocaleString(NUMBER_LOCALE, {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  })}\u00A0₸`;
  /** Для формулы: без нулей после запятой. */
  const plain = (value: number) => value.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 4 });

  const sum = Number(amount) || 0;
  const rate = Number(vatRate);
  const tooLarge = sum > MAX_VAT_SUM;

  // Расчёт СИНХРОННЫЙ: пререндер сохраняет страницу уже с числами, и первый клиентский рендер обязан дать те же.
  const results = useMemo<VatParts | null>(
    () => (mode === 'bulk' || sum <= 0 || tooLarge ? null : splitVat(mode, sum, rate, precision)),
    [mode, sum, tooLarge, rate, precision]
  );

  const rows = useMemo(
    () => items.map((item) => ({ ...item, parts: splitVat('add', item.amount, item.rate, precision) })),
    [items, precision]
  );
  const totals = rows.reduce<VatParts>(
    (acc, { parts }) => ({
      withoutVat: acc.withoutVat + parts.withoutVat,
      vat: acc.vat + parts.vat,
      withVat: acc.withVat + parts.withVat,
    }),
    { withoutVat: 0, vat: 0, withVat: 0 }
  );

  // Сумма, с которой страница открылась, — не расчёт посетителя, в историю она не идёт.
  const lastSaved = useRef('add 100000 16');
  useEffect(() => {
    if (mode === 'bulk' || sum <= 0 || tooLarge) return;
    const key = `${mode} ${sum} ${rate}`;
    const timer = window.setTimeout(() => {
      if (lastSaved.current === key) return;
      lastSaved.current = key;
      setHistory((prev) => [{ id: newId(), mode, sum, rate, timestamp: new Date() }, ...prev.slice(0, HISTORY_SIZE - 1)]);
    }, HISTORY_DELAY);
    return () => window.clearTimeout(timer);
  }, [mode, sum, tooLarge, rate]);

  const newItemSum = Number(newItemAmount) || 0;
  const canAddItem = newItemSum > 0 && newItemSum <= MAX_VAT_SUM;
  const addItem = () => {
    if (!canAddItem) return;
    setItems((prev) => [...prev, { id: newId(), description: newItemDescription.trim(), amount: newItemSum, rate: Number(newItemVatRate) }]);
    setNewItemDescription('');
    setNewItemAmount('');
  };

  const clearAll = () => {
    setAmount('');
    setVatRate('16');
    setItems([]);
    setNewItemDescription('');
    setNewItemAmount('');
    setNewItemVatRate('16');
  };

  const itemName = (description: string, index: number) => (
    description ? `${index + 1}. ${description}` : t('vat.bulk.itemFallback', { n: index + 1 })
  );

  const labels = {
    withoutVat: t('vat.result.amountWithoutVat'),
    vat: t('vat.result.vat'),
    withVat: t('vat.result.amountWithVat'),
  };

  // Порядок строк — как считают: сначала то, что ввели, потом налог, потом ответ.
  const known = mode === 'extract' ? 'withVat' : 'withoutVat';
  const answer = mode === 'extract' ? 'withoutVat' : 'withVat';
  const formula = results && [
    `${labels.vat}: ${plain(results[known])} ${mode === 'extract' ? `× ${rate} ÷ ${100 + rate}` : `× ${rate}%`} = ${plain(results.vat)}\u00A0₸`,
    `${labels[answer]}: ${plain(results[known])} ${mode === 'extract' ? '−' : '+'} ${plain(results.vat)} = ${plain(results[answer])}\u00A0₸`,
  ];

  const exportText = () => {
    if (mode === 'bulk') {
      if (!rows.length) return '';
      const list = rows.map(({ id, description, rate: itemRate, parts }, index) => [
        itemName(description, index),
        `   ${labels.withoutVat}: ${money(parts.withoutVat)}`,
        `   ${labels.vat} (${itemRate}%): ${money(parts.vat)}`,
        `   ${labels.withVat}: ${money(parts.withVat)}`,
        ...(id === rows[rows.length - 1].id ? [] : ['']),
      ].join('\n'));
      return [
        `${t('vat.bulk.title')}:`, '', ...list, '',
        `${t('vat.bulk.totalWithoutVat')}: ${money(totals.withoutVat)}`,
        `${t('vat.bulk.totalVat')}: ${money(totals.vat)}`,
        `${t('vat.bulk.totalWithVat')}: ${money(totals.withVat)}`,
      ].join('\n');
    }
    if (!results || !formula) return '';
    return [
      t(`calculators:vat.types.${mode}.name`), '',
      `${t('vat.export.vatRate')}: ${vatRate}%`,
      `${labels[known]}: ${money(results[known])}`,
      `${labels.vat}: ${money(results.vat)}`,
      `${labels[answer]}: ${money(results[answer])}`, '',
      `${t('vat.export.formula')}:`, ...formula,
    ].join('\n');
  };

  const resultRow = (label: string, value: number, kind: 'known' | 'vat' | 'answer') => (
    <div className={`flex flex-wrap items-baseline justify-between gap-x-3 ${kind === 'answer' ? 'border-t border-green-200 pt-3' : ''}`}>
      <span className={kind === 'answer' ? 'font-semibold text-gray-900' : 'text-gray-700'}>{label}</span>
      <span className={`ml-auto whitespace-nowrap font-bold ${
        kind === 'answer' ? 'text-xl text-green-700 sm:text-2xl lg:text-xl' : kind === 'vat' ? 'text-lg text-green-700' : 'text-gray-900'
      }`}>{money(value)}</span>
    </div>
  );

  const precisionSelect = (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor="precision" className="text-sm font-medium text-gray-700">{t('vat.input.precision')}</label>
      <select id="precision" value={precision} onChange={(e) => setPrecision(Number(e.target.value))} className={`${SELECT} text-sm`}>
        <option value={0}>{t('vat.input.precision0')}</option>
        <option value={2}>{t('vat.input.precision2')}</option>
        <option value={4}>{t('vat.input.precision4')}</option>
      </select>
    </div>
  );

  const clearButton = (
    <button
      type="button"
      onClick={clearAll}
      className="flex min-h-[44px] items-center gap-2 rounded-lg bg-gray-100 px-4 text-gray-700 transition-colors hover:bg-gray-200"
    >
      <RotateCcw className="h-4 w-4" />
      <span>{t('vat.actions.clear')}</span>
    </button>
  );

  const tooLargeNote = (
    <p role="alert" className="mt-2 flex items-start gap-2 text-sm text-red-600">
      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
      <span>{t('vat.validation.tooLarge')}</span>
    </p>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-emerald-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Receipt className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('vat.title')}</h1>
          <p className="text-gray-600">{t('vat.subtitle')}</p>
        </div>
      </div>

      {/* Форма и ответ — сразу под заголовком: справки и краткий ответ ниже. На телефоне карточки идут подряд,
          на компьютере ответ стоит справа на обе строки. */}
      <div className="grid gap-5 lg:grid-cols-3 lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6 lg:col-span-2">
          <h2 className="sr-only">{t('vat.calculationType')}</h2>

          <div className="grid grid-cols-3 gap-2">
            {MODES.map(({ id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                aria-pressed={mode === id}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-lg border-2 px-1.5 py-1.5 text-sm font-medium leading-tight transition-colors ${
                  mode === id
                    ? 'border-green-600 bg-green-50 text-green-800'
                    : 'border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <Icon className="hidden h-4 w-4 flex-shrink-0 sm:block" />
                <span>{t(`calculators:vat.types.${id}.name`)}</span>
              </button>
            ))}
          </div>

          {mode !== 'bulk' ? (
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="vatAmount" className="mb-1.5 block text-sm font-medium text-gray-700">
                  {t(mode === 'add' ? 'vat.input.amountWithoutVat' : 'vat.input.amountWithVat')}
                </label>
                <MoneyInput
                  id="vatAmount"
                  value={amount}
                  onChange={setAmount}
                  invalid={tooLarge}
                  placeholder={t('vat.input.placeholder')}
                />
                {tooLarge && tooLargeNote}
                {/* Ползунок только с планшета: на телефоне он отодвигал ответ ниже */}
                <div className="mt-5 hidden sm:block">
                  <RangeSlider
                    ariaLabel={t(mode === 'add' ? 'vat.input.amountWithoutVat' : 'vat.input.amountWithVat')}
                    value={sum}
                    onChange={(val) => setAmount(String(val))}
                    min={10000}
                    max={10000000}
                    step={10000}
                    showValue={false}
                    formatValue={(v) => `${v.toLocaleString(NUMBER_LOCALE)}\u00A0₸`}
                    color="#22c55e"
                  />
                </div>
              </div>

              <div role="group" aria-labelledby="vatRateLabel">
                <div id="vatRateLabel" className="mb-1.5 text-sm font-medium text-gray-700">{t('vat.input.vatRate')}</div>
                <div className="grid grid-cols-5 gap-2">
                  {VAT_RATES.map(({ value }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setVatRate(value)}
                      aria-pressed={vatRate === value}
                      className={`min-h-[44px] rounded-lg border-2 font-semibold transition-colors ${
                        vatRate === value
                          ? 'border-green-600 bg-green-50 text-green-800'
                          : 'border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {value}%
                    </button>
                  ))}
                </div>
                {/* Место под две строки занято всегда: иначе ответ под пояснением прыгал бы при смене ставки */}
                <p className="mt-1.5 min-h-[2rem] text-xs text-gray-600">
                  {t(`calculators:vat.rates.${VAT_RATES.find((r) => r.value === vatRate)?.key}.description`)}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <form
                className="grid grid-cols-2 gap-3"
                onSubmit={(e) => { e.preventDefault(); addItem(); }}
              >
                <input
                  type="text"
                  value={newItemDescription}
                  onChange={(e) => setNewItemDescription(e.target.value)}
                  aria-label={t('vat.bulk.itemDescription')}
                  placeholder={t('vat.bulk.itemDescription')}
                  className="col-span-2 w-full rounded-lg border border-gray-300 px-4 py-3 max-[359px]:px-3 max-[359px]:placeholder:text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-green-500 sm:col-span-1"
                />
                <MoneyInput
                  id="vatItemAmount"
                  value={newItemAmount}
                  onChange={setNewItemAmount}
                  invalid={newItemSum > MAX_VAT_SUM}
                  ariaLabel={t('vat.bulk.amountWithoutVat')}
                  placeholder={t('vat.bulk.amountWithoutVat')}
                  className="col-span-2 sm:col-span-1"
                />
                <select
                  id="vatItemRate"
                  value={newItemVatRate}
                  onChange={(e) => setNewItemVatRate(e.target.value)}
                  aria-label={t('vat.input.vatRate')}
                  className={SELECT}
                >
                  {VAT_RATES.map(({ value }) => <option key={value} value={value}>{t('vat.result.vat')} {value}%</option>)}
                </select>
                <button
                  type="submit"
                  disabled={!canAddItem}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 font-medium transition-colors ${
                    canAddItem ? 'bg-green-700 text-white hover:bg-green-800' : 'cursor-not-allowed bg-gray-100 text-gray-500'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                  <span>{t('vat.bulk.add')}</span>
                </button>
              </form>
              {newItemSum > MAX_VAT_SUM && tooLargeNote}

              {rows.length > 0 && (
                <div className="mt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-gray-900">{t('vat.bulk.itemList')}</h3>
                    <button
                      type="button"
                      onClick={() => setItems([])}
                      className="min-h-[44px] px-2 text-sm text-red-700 transition-colors hover:text-red-800"
                    >
                      {t('vat.bulk.clearAll')}
                    </button>
                  </div>
                  <ul className="max-h-72 space-y-2 overflow-y-auto">
                    {rows.map(({ id, description, rate: itemRate, parts }, index) => (
                      <li key={id} className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 py-2 pl-3">
                        <div className="min-w-0">
                          <div className="break-words font-medium text-gray-900">{itemName(description, index)}</div>
                          <div className="text-sm text-gray-600">
                            <span className="whitespace-nowrap">{money(parts.withoutVat)}</span>{' + '}
                            <span className="whitespace-nowrap">{labels.vat} {itemRate}% {money(parts.vat)}</span>{' = '}
                            <strong className="whitespace-nowrap">{money(parts.withVat)}</strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((item) => item.id !== id))}
                          aria-label={`${t('vat.bulk.remove')}: ${itemName(description, index)}`}
                          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded text-red-600 transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:self-start">
          <h2 className="mb-3 text-lg font-semibold text-gray-900">{t(mode === 'bulk' ? 'vat.bulk.totalSums' : 'vat.result.title')}</h2>

          {mode !== 'bulk' && (results && formula ? (
            <div className="space-y-4">
              <div id="vatResult" className="space-y-2.5 rounded-lg bg-gradient-to-r from-green-50 to-emerald-50 p-4">
                {resultRow(labels[known], results[known], 'known')}
                {resultRow(`${labels.vat} (${vatRate}%)`, results.vat, 'vat')}
                {resultRow(labels[answer], results[answer], 'answer')}
              </div>

              <div>
                <h3 className="text-sm font-medium text-gray-700">{t('vat.result.formula')}</h3>
                {formula.map((line) => <p key={line} className="mt-1 text-sm text-gray-700">{line}</p>)}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-gray-500">{t('vat.result.enterAmount')}</div>
          ))}

          {mode === 'bulk' && (rows.length > 0 ? (
            <div className="space-y-4">
              <div id="vatResult" className="space-y-2.5 rounded-lg bg-gradient-to-r from-green-50 to-emerald-50 p-4">
                {resultRow(t('vat.bulk.totalWithoutVat'), totals.withoutVat, 'known')}
                {resultRow(t('vat.bulk.totalVat'), totals.vat, 'vat')}
                {resultRow(t('vat.bulk.totalWithVat'), totals.withVat, 'answer')}
              </div>
              <div className="space-y-1 text-sm text-gray-700">
                <div>{t('vat.bulk.itemCount')}: <strong>{rows.length}</strong></div>
                <div>{t('vat.bulk.averageRate')}: <strong>{formatFixed((totals.vat / totals.withoutVat) * 100 || 0, 2)}%</strong></div>
                <div>{t('vat.bulk.vatShare')}: <strong>{formatFixed((totals.vat / totals.withVat) * 100 || 0, 1)}%</strong></div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-gray-500">{t('vat.bulk.addItemsPrompt')}</div>
          ))}

          <div className="mt-4 space-y-3 border-t border-gray-200 pt-4">
            {precisionSelect}
            <div className="flex flex-wrap items-center gap-2">
              <SharePrintButtons
                title={t(mode === 'bulk' ? 'vat.export.bulkShareTitle' : 'vat.export.shareTitle')}
                description={mode === 'bulk'
                  ? t('vat.export.bulkDescription', { count: rows.length })
                  : `${t(`calculators:vat.types.${mode}.name`)} ${t('vat.export.atRate', { rate: vatRate })}`}
                results={exportText()}
                disabled={!exportText()}
              />
              {clearButton}
            </div>
          </div>
        </div>

        {/* Свёрнута: запись появляется через полторы секунды после ввода и не должна сдвигать страницу */}
        <details className="group rounded-xl border border-gray-100 bg-white px-4 shadow-sm sm:px-6 lg:col-span-2 lg:self-start">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 font-medium text-gray-900 [&::-webkit-details-marker]:hidden">
            <span>{t('vat.history.title')}{history.length > 0 && `: ${history.length}`}</span>
            <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="pb-4">
            {history.length > 0 ? (
              <>
                <ul className="space-y-2">
                  {history.map(({ id, mode: entryMode, sum: entrySum, rate: entryRate, timestamp }) => {
                    const parts = splitVat(entryMode, entrySum, entryRate, precision);
                    const add = entryMode === 'add';
                    return (
                      <li key={id} className="rounded-lg bg-gray-50 p-3 text-sm">
                        <div className="flex items-start justify-between gap-3">
                          <span className="font-medium text-gray-900">{t(`calculators:vat.types.${entryMode}.name`)}, {entryRate}%</span>
                          <span className="text-xs text-gray-600">{timestamp.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div className="text-gray-700">
                          <span className="whitespace-nowrap">{money(add ? parts.withoutVat : parts.withVat)}</span>{add ? ' + ' : ' − '}
                          <span className="whitespace-nowrap">{labels.vat} {money(parts.vat)}</span>{' = '}
                          <strong className="whitespace-nowrap">{money(add ? parts.withVat : parts.withoutVat)}</strong>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <button type="button" onClick={() => setHistory([])} className="mt-1 min-h-[44px] text-sm text-gray-600 transition-colors hover:text-gray-800">
                  {t('vat.history.clear')}
                </button>
              </>
            ) : (
              <p className="text-sm text-gray-600">{t('vat.history.empty')}</p>
            )}
          </div>
        </details>
      </div>

      <NextSteps calculatorId="vat" />

      <div className="mt-8">
        <QuickAnswer calculatorId="vat" />
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 sm:p-6">
        <div className="flex items-start space-x-3">
          <Info className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-semibold text-blue-900 mb-2">
              {t('vat.info.title')}
            </h2>
            <div className="text-blue-800 space-y-1 text-sm">
              <p>• <strong>{t('vat.info.standardRate.label')}:</strong> {t('vat.info.standardRate.description')}</p>
              <p>• <strong>{t('vat.info.zeroRate.label')}:</strong> {t('vat.info.zeroRate.description')}</p>
              <p>• <strong>{t('vat.info.exemption.label')}:</strong> {t('vat.info.exemption.description')}</p>
              <p>• <strong>{t('vat.info.payers.label')}:</strong> {t('vat.info.payers.description', {
                threshold: `${(THRESHOLD_MRP * MRP).toLocaleString(NUMBER_LOCALE)}\u00A0₸`,
                year: BUDGET_YEAR,
              })}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('vat.reference.title')}</h2>

        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">{t('vat.reference.kazakhstan')}</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm py-2 px-3 bg-green-100 rounded border border-green-300">
                <span className="text-green-800">{t('vat.reference.standardRate')}</span>
                <span className="font-bold text-green-700">16%</span>
              </div>
              <div className="flex justify-between text-sm py-2 px-3 bg-blue-100 rounded">
                <span className="text-blue-800">{t('vat.reference.zeroRate')}</span>
                <span className="font-bold text-blue-700">0%</span>
              </div>
            </div>

            <div className="mt-4 text-xs text-gray-600">
              <p><strong>{t('vat.reference.zeroAppliesTo')}:</strong></p>
              <ul className="list-disc list-inside space-y-1 mt-1">
                <li>{t('vat.reference.export')}</li>
                <li>{t('vat.reference.medical')}</li>
                <li>{t('vat.reference.education')}</li>
                <li>{t('vat.reference.social')}</li>
              </ul>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">{t('vat.reference.comparison')}</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm py-2 px-3 bg-gray-50 rounded">
                <span className="text-gray-700">{t('vat.reference.russia')}</span>
                <span className="font-medium">22%</span>
              </div>
              <div className="flex justify-between text-sm py-2 px-3 bg-gray-50 rounded">
                <span className="text-gray-700">{t('vat.reference.eu')}</span>
                <span className="font-medium">17–27%</span>
              </div>
              <div className="flex justify-between text-sm py-2 px-3 bg-gray-50 rounded">
                <span className="text-gray-700">{t('vat.reference.usa')}</span>
                <span className="font-medium">0-13%</span>
              </div>
            </div>

            <div className="mt-4 text-xs text-gray-600">
              <p><strong>{t('vat.reference.lowestRate')}</strong></p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('vat.examples.title')}</h2>

       <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          <div className="text-center p-6 bg-green-50 rounded-lg">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <span className="text-2xl">🛒</span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('vat.examples.retail.title')}</h3>
            <p className="text-gray-600 text-sm mb-2">
              {t('vat.examples.retail.description')}
            </p>
            <p className="text-green-700 font-semibold">
              {t('vat.examples.retail.result')}
            </p>
          </div>

          <div className="text-center p-6 bg-blue-50 rounded-lg">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <span className="text-2xl">🏢</span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('vat.examples.business.title')}</h3>
            <p className="text-gray-600 text-sm mb-2">
              {t('vat.examples.business.description')}
            </p>
            <p className="text-blue-700 font-semibold">
              {t('vat.examples.business.result')}
            </p>
          </div>

          <div className="text-center p-6 bg-teal-50 rounded-lg">
            <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <span className="text-2xl">📋</span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('vat.examples.mixed.title')}</h3>
            <p className="text-gray-600 text-sm mb-2">
              {t('vat.examples.mixed.description')}
            </p>
            <p className="text-teal-700 font-semibold">
              {t('vat.examples.mixed.result')}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('vat.tips.title')}</h2>

        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">{t('vat.tips.business.title')}</h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('vat.tips.business.tip1')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('vat.tips.business.tip2')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('vat.tips.business.tip3')}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 mb-3">{t('vat.tips.accuracy.title')}</h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('vat.tips.accuracy.tip1')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('vat.tips.accuracy.tip2')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('vat.tips.accuracy.tip3')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <PageGuide guide={vatGuide} />
      <CalculatorExamples calculatorId="vat" />
      <MethodologySection calculatorId="vat" />
      <FAQSection
        items={[
          { question: t('vat.faq.q1'), answer: t('vat.faq.a1') },
          { question: t('vat.faq.q2'), answer: t('vat.faq.a2') },
          { question: t('vat.faq.q3'), answer: t('vat.faq.a3') },
          { question: t('vat.faq.q4'), answer: t('vat.faq.a4') },
          { question: t('vat.faq.q5'), answer: t('vat.faq.a5') }
        ]}
        sources={[
          { title: i18n.language === 'kk' ? 'ҚР Салық кодексі, 7-бөлім (503-бап — мөлшерлемелер)' : 'Налоговый кодекс РК, Раздел 7 (ст. 503 — ставки)', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
          { title: i18n.language === 'kk' ? 'Мемлекеттік кірістер комитеті' : 'Комитет государственных доходов', url: 'https://kgd.gov.kz/' },
        ]}
      />

      {/* Диаграмма структуры НДС */}
      {results && results.vat > 0 && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: i18n.language === 'kk' ? 'ҚҚС-сыз сома' : 'Сумма без НДС', value: results.withoutVat },
              { name: i18n.language === 'kk' ? 'ҚҚС' : 'НДС', value: results.vat },
            ]}
            title={i18n.language === 'kk' ? 'ҚҚС қосылған соманың құрылымы' : 'Структура суммы с НДС'}
          />
        </div>
      )}

      {/* Экспорт результатов */}
      {results && results.vat > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('vat.title'),
              subtitle: `${t('vat.exportDoc.rate')} ${vatRate}%`,
              sections: [
                {
                  title: t('common:exportDoc.results'),
                  data: [
                    { label: t('vat.exportDoc.withoutVat'), value: money(results.withoutVat) },
                    { label: t('vat.exportDoc.vat'), value: money(results.vat) },
                    { label: t('vat.exportDoc.withVat'), value: money(results.withVat) },
                  ]
                }
              ],
              footer: t('common:buttons.calculatedOn')
            }}
            filename="vat-calculation"
          />
        </div>
      )}

      {/* Виджет для встраивания */}
      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <EmbedWidget
        calculatorId="vat"
        calculatorTitle={t('vat.title')}
      />
      <LastUpdated calculatorId="vat" />
    </div>
  );
}
