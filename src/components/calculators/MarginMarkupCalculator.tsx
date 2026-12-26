import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, TrendingUp } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { marginMarkupGuide } from '../../data/guides/margin-markup';
import {
  EXAMPLE, KASPI_FEES, listTotals, monthTotals, SAMPLE_ITEMS, unitEconomics,
  type KaspiFee, type PriceMode, type TaxMode, type VatMode,
} from '../../data/marginPricing';
import { NUMBER_LOCALE } from '../../utils/localeFormat';

type View = 'single' | 'list';
const VIEWS: View[] = ['single', 'list'];
const MODES: PriceMode[] = ['markup', 'margin', 'price'];
const VAT_MODES: VatMode[] = ['none', 'input', 'noInput'];
const TAX_MODES: TaxMode[] = ['none', 'simplified', 'gain', 'corporate'];
const FEES: KaspiFee[] = ['low', 'base', 'high'];
const MAX_ITEMS = 50;

interface Item {
  id: number;
  /** Пока название не правили, оно берётся из перевода — иначе не сменится вместе с языком */
  sample?: string;
  name?: string;
  cost: string;
  price: string;
  qty: string;
}

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-lime-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-lime-700 text-white border-lime-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const upTo = (n: number, digits: number) => (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
/** Копейки нужны только у дешёвых товаров */
const tenge = (n: number) => `${upTo(n, Math.abs(n) < 100 ? 2 : 0)}\u00A0₸`;
const pct = (n: number) => `${upTo(n, 1)}%`;

export default function MarginMarkupCalculator() {
  const { t } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`margin-markup.${key}`, options) as string;

  const [view, setView] = useState<View>('single');
  const [mode, setMode] = useState<PriceMode>('markup');
  const [cost, setCost] = useState(String(EXAMPLE.cost));
  const [values, setValues] = useState<Record<PriceMode, string>>({
    markup: String(EXAMPLE.markup), margin: String(EXAMPLE.margin), price: '15000',
  });
  const [fee, setFee] = useState('0');
  const [extra, setExtra] = useState('0');
  const [vat, setVat] = useState<VatMode>('none');
  const [volume, setVolume] = useState(String(EXAMPLE.volume));
  const [fixed, setFixed] = useState('0');
  const [tax, setTax] = useState<TaxMode>('none');
  const [items, setItems] = useState<Item[]>(() =>
    SAMPLE_ITEMS.map((s, i) => ({ id: i + 1, sample: s.id, cost: String(s.cost), price: String(s.price), qty: String(s.qty) })));
  const nextId = useRef(SAMPLE_ITEMS.length + 1);

  // На упрощёнке НДС не платят (НК ст. 99 п. 3), выбранный раньше режим не должен влиять на расчёт
  const vatMode: VatMode = tax === 'simplified' ? 'none' : vat;
  const feeKind = vatMode === 'none' ? 'gross' : 'net';
  const changeVat = (nextVat: VatMode, nextTax: TaxMode) => {
    const kind = nextTax === 'simplified' || nextVat === 'none' ? 'gross' : 'net';
    // Ставка Kaspi для плательщика НДС — без НДС: налог в комиссии он возьмёт в зачёт
    const preset = FEES.find((k) => KASPI_FEES[k][feeKind] === toNumber(fee));
    if (preset) setFee(String(KASPI_FEES[preset][kind]));
    setVat(nextVat);
    setTax(nextTax);
  };

  const costValue = toNumber(cost);
  const extraValue = toNumber(extra);
  const ready = costValue > 0 && (mode !== 'price' || toNumber(values.price) > 0);
  const unit = ready
    ? unitEconomics({ mode, cost: costValue, value: toNumber(values[mode]), fee: toNumber(fee), extra: extraValue, vat: vatMode })
    : null;
  const month = unit && monthTotals(unit, toNumber(volume), toNumber(fixed), tax);
  const detailed = toNumber(fee) > 0 || extraValue > 0 || vatMode !== 'none';
  const monthDetailed = toNumber(fixed) > 0 || tax !== 'none';

  const rows = items.map((item) => {
    const own = { cost: toNumber(item.cost), price: toNumber(item.price), qty: toNumber(item.qty) };
    return { item, name: item.name ?? (item.sample ? tr(`items.${item.sample}`) : ''), own, sum: listTotals([own]) };
  });
  const total = listTotals(rows.map((r) => r.own));
  const updateItem = (id: number, patch: Partial<Item>) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const addItem = () => {
    const id = nextId.current++;
    setItems((prev) => [...prev, { id, cost: '', price: '', qty: '1' }]);
  };

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`margin-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`margin-${id}`} type="number" inputMode="decimal" min="0" step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const row = (label: string, text: string, strong = false) => (
    <div className={`flex justify-between items-baseline gap-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
      <span className="min-w-0">{label}</span>
      <span className="text-right whitespace-nowrap">{text}</span>
    </div>
  );
  const minus = (n: number) => (n < 0 ? `+${tenge(-n)}` : n > 0 ? `−${tenge(n)}` : tenge(0));
  const money = (n: number) => (n < 0 ? `−${tenge(-n)}` : tenge(n));
  const share = (n: number) => (n < 0 ? `−${pct(-n)}` : pct(n));

  const unitRows = unit ? [
    { label: tr('sellingPrice'), value: tenge(unit.price) },
    { label: tr('cost'), value: minus(costValue) },
    ...(vatMode !== 'none' ? [{ label: tr('vatDue'), value: minus(unit.vatDue) }] : []),
    ...(unit.fee > 0 ? [{ label: tr('feeLine', { pct: pct(toNumber(fee)) }), value: minus(unit.fee) }] : []),
    ...(extraValue > 0 ? [{ label: tr('extraLine'), value: minus(extraValue) }] : []),
    { label: tr('profitPerUnit'), value: money(unit.profit) },
  ] : [];
  const monthRows = month ? [
    { label: tr(vatMode === 'none' ? 'monthlyRevenue' : 'monthlyRevenueVat'), value: tenge(month.revenue) },
    { label: tr('monthlyProfit'), value: money(month.gross) },
    ...(toNumber(fixed) > 0 ? [{ label: tr('fixedLine'), value: minus(toNumber(fixed)) }] : []),
    ...(tax !== 'none' ? [{ label: tr(`taxLines.${tax}`), value: minus(month.tax) }] : []),
    ...(monthDetailed ? [{ label: tr('afterTax'), value: money(month.profit) }] : []),
  ] : [];

  const singleExport = {
    title: tr('exportTitle'),
    subtitle: tr(`modes.${mode}`),
    sections: [
      { title: tr('unitTitle'), data: [
        ...unitRows,
        ...(unit ? [{ label: tr('markup'), value: share(unit.markup) }, { label: tr('margin'), value: share(unit.margin) }] : []),
      ] },
      { title: tr('monthTitle', { n: upTo(toNumber(volume), 2) }), data: monthRows },
    ],
    footer: 'calk.kz',
  };
  const listExport = {
    title: tr('listExportTitle'),
    sections: [
      {
        title: tr('views.list'),
        data: [],
        table: {
          head: ['name', 'cost', 'price', 'qty', 'markup', 'margin', 'profit'].map((k) => tr(`columns.${k}`)),
          rows: rows.map((r) => [r.name || '—', r.own.cost, r.own.price, r.own.qty, share(r.sum.markup), share(r.sum.margin), Math.round(r.sum.profit)]),
        },
      },
      { title: tr('totalTitle'), data: [
        { label: tr('totalRevenue'), value: tenge(total.revenue) },
        { label: tr('totalProfit'), value: money(total.profit) },
        { label: tr('avgMargin'), value: share(total.margin) },
        { label: tr('avgMarkup'), value: share(total.markup) },
      ] },
    ],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-lime-600 to-green-700 rounded-lg flex items-center justify-center">
          <TrendingUp className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="margin-markup" />

      <div className="mb-6 grid grid-cols-2 gap-2" role="group" aria-label={tr('viewLabel')}>
        {VIEWS.map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`${chip(view === v)} font-medium`}>
            {tr(`views.${v}`)}
          </button>
        ))}
      </div>

      {view === 'single' ? (
        <div className="grid lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
            <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

            <div role="group" aria-labelledby="margin-mode">
              <div id="margin-mode" className="block text-sm font-medium text-gray-700 mb-2">{tr('mode')}</div>
              <div className="grid grid-cols-3 gap-2">
                {MODES.map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={chip(mode === m)}>
                    {tr(`modes.${m}`)}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-gray-600">{tr(`modeHints.${mode}`)}</p>
            </div>

            {field('cost', tr('costField'), cost, setCost, tr('costHint'))}
            {field(mode, tr(`valueFields.${mode}`), values[mode], (v) => setValues((prev) => ({ ...prev, [mode]: v })))}

            <div>
              {field('fee', tr('feeField'), fee, setFee)}
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label={tr('feeField')}>
                <button type="button" aria-pressed={toNumber(fee) === 0} onClick={() => setFee('0')} className={chip(toNumber(fee) === 0)}>{tr('feeNone')}</button>
                {FEES.map((k) => {
                  const value = KASPI_FEES[k][feeKind];
                  return (
                    <button key={k} type="button" aria-pressed={toNumber(fee) === value} onClick={() => setFee(String(value))} className={chip(toNumber(fee) === value)}>
                      {`Kaspi ${pct(value)}`}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-gray-600">{tr(feeKind === 'net' ? 'feeHintNet' : 'feeHint')}</p>
            </div>

            {field('extra', tr('extraField'), extra, setExtra)}

            <div>
              <label htmlFor="margin-vat" className="block text-sm font-medium text-gray-700 mb-1">{tr('vatField')}</label>
              <select id="margin-vat" value={vatMode} disabled={tax === 'simplified'} className={`${inputClass} disabled:bg-gray-100 disabled:text-gray-600`}
                onChange={(e) => changeVat(e.target.value as VatMode, tax)}>
                {VAT_MODES.map((v) => <option key={v} value={v}>{tr(`vatModes.${v}`)}</option>)}
              </select>
              {(tax === 'simplified' || vatMode !== 'none') && (
                <p className="mt-1 text-xs text-gray-600">{tr(tax === 'simplified' ? 'vatOffHint' : `vatHints.${vatMode}`)}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 items-end">
              {field('volume', tr('volume'), volume, setVolume)}
              {field('fixed', tr('fixedCosts'), fixed, setFixed)}
            </div>

            <div>
              <label htmlFor="margin-tax" className="block text-sm font-medium text-gray-700 mb-1">{tr('tax')}</label>
              <select id="margin-tax" value={tax} onChange={(e) => changeVat(vat, e.target.value as TaxMode)} className={inputClass}>
                {TAX_MODES.map((m) => <option key={m} value={m}>{tr(`taxModes.${m}`)}</option>)}
              </select>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

            {!unit || !month ? (
              <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">
                {ready ? tr('impossibleNote', { margin: pct(toNumber(values.margin)) }) : tr('emptyNote')}
              </p>
            ) : (
              <>
                <div className="bg-gradient-to-r from-lime-50 to-green-50 rounded-lg p-5 border border-lime-200">
                  <div className="text-sm text-gray-700">{tr('sellingPrice')}</div>
                  <div className="text-3xl font-bold text-lime-800 break-words">{tenge(unit.price)}</div>
                  <div className="text-sm text-gray-700 mt-1">{tr('profitPerUnit')}: <span className="font-semibold">{money(unit.profit)}</span></div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="text-sm text-gray-700">{tr('markup')}</div>
                    <div className="text-2xl font-bold text-gray-900">{share(unit.markup)}</div>
                    <div className="text-xs text-gray-600">{tr('markupBase')}</div>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="text-sm text-gray-700">{tr('margin')}</div>
                    <div className="text-2xl font-bold text-gray-900">{share(unit.margin)}</div>
                    <div className="text-xs text-gray-600">{tr(vatMode === 'none' ? 'marginBase' : 'marginBaseVat')}</div>
                  </div>
                </div>

                {unit.profit < 0 && (
                  <p className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-900">
                    {unit.minPrice !== null ? tr('lossNote', { price: tenge(Math.ceil(unit.minPrice)) }) : tr('feeTooHighNote')}
                  </p>
                )}

                {detailed && (
                  <div className="divide-y divide-gray-100 text-sm">
                    {unitRows.map((r, i) => <div key={r.label}>{row(r.label, r.value, i === unitRows.length - 1)}</div>)}
                  </div>
                )}

                {unit.profit > 0 && unit.minPrice !== null && (
                  <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
                    {tr('minPriceNote', { price: tenge(unit.minPrice >= 100 ? Math.ceil(unit.minPrice - 1e-6) : unit.minPrice), discount: pct(unit.maxDiscount) })}
                  </p>
                )}

                <div>
                  <h3 className="font-semibold text-gray-900">{tr('monthTitle', { n: upTo(toNumber(volume), 2) })}</h3>
                  <div className="divide-y divide-gray-100 text-sm">
                    {monthRows.map((r, i) => <div key={r.label}>{row(r.label, r.value, i === monthRows.length - 1)}</div>)}
                  </div>
                  {toNumber(fixed) > 0 && (
                    <p className="mt-2 text-sm text-gray-700">
                      {month.breakEven !== null ? tr('breakEvenNote', { n: upTo(month.breakEven, 0) }) : tr('breakEvenNever')}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('views.list')}</h2>
          <p className="text-sm text-gray-700">{tr('listIntro')}</p>

          <ul className="space-y-4">
            {rows.map(({ item, name, own, sum }, index) => {
              const input = (key: 'cost' | 'price' | 'qty') => (
                <div>
                  <label htmlFor={`margin-item-${item.id}-${key}`} className="block text-xs font-medium text-gray-700 mb-1">{tr(`columns.${key}`)}</label>
                  <input id={`margin-item-${item.id}-${key}`} type="number" inputMode="decimal" min="0" step="any" value={item[key]}
                    onChange={(e) => updateItem(item.id, { [key]: e.target.value })} className={`${inputClass} px-2`} />
                </div>
              );
              return (
                <li key={item.id} className="border border-gray-200 rounded-lg p-3 space-y-3">
                  <div className="flex gap-2">
                    <input type="text" value={name} aria-label={tr('itemName', { n: index + 1 })} placeholder={tr('itemName', { n: index + 1 })}
                      onChange={(e) => updateItem(item.id, { name: e.target.value })} className={`${inputClass} min-w-0`} />
                    <button type="button" aria-label={tr('removeItem', { name: name || index + 1 })} disabled={items.length === 1}
                      onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                      className="w-12 min-h-[44px] flex-shrink-0 rounded-lg border border-gray-300 flex items-center justify-center text-gray-700 disabled:opacity-40">
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">{input('cost')}{input('price')}{input('qty')}</div>
                  {own.price > 0 && own.cost > 0 && (
                    <p className={`text-sm ${sum.profit < 0 ? 'text-red-800' : 'text-gray-800'}`}>
                      {tr('itemLine', { margin: share(((own.price - own.cost) / own.price) * 100), markup: share(((own.price - own.cost) / own.cost) * 100), profit: money(sum.profit) })}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          {items.length < MAX_ITEMS && (
            <button type="button" onClick={addItem} className="w-full min-h-[44px] rounded-lg border border-lime-700 text-lime-800 font-medium flex items-center justify-center gap-2">
              <Plus className="w-4 h-4" aria-hidden="true" />{tr('addItem')}
            </button>
          )}

          <div className="bg-gradient-to-r from-lime-50 to-green-50 rounded-lg p-5 border border-lime-200">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-sm text-gray-700">{tr('avgMargin')}</div>
                <div className="text-3xl font-bold text-lime-800">{share(total.margin)}</div>
              </div>
              <div>
                <div className="text-sm text-gray-700">{tr('avgMarkup')}</div>
                <div className="text-3xl font-bold text-lime-800">{share(total.markup)}</div>
              </div>
            </div>
            <div className="mt-3 divide-y divide-lime-100 text-sm">
              {row(tr('totalRevenue'), tenge(total.revenue))}
              {row(tr('totalCost'), tenge(total.cost))}
              {row(tr('totalProfit'), money(total.profit), true)}
            </div>
          </div>
          <p className="text-xs text-gray-600">{tr('avgNote')}</p>
        </div>
      )}

      {(view === 'list' || unit) && (
        <div className="mt-8">
          <ExportButtons data={view === 'list' ? listExport : singleExport} filename="margin-markup" />
        </div>
      )}

      <NextSteps calculatorId="margin-markup" />
      <PageGuide guide={marginMarkupGuide} />
      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="margin-markup" />
      <MethodologySection calculatorId="margin-markup" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('margin-markup')}
      />
      <EmbedWidget calculatorId="margin-markup" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="margin-markup" />
    </div>
  );
}
