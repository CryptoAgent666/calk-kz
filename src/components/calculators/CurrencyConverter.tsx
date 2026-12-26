import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowLeftRight, DollarSign } from 'lucide-react';
import { useCurrencyRates } from '../../hooks/useCurrencyRates';
import { CURRENCIES, FALLBACK_RATES_DATE, YEAR_AVERAGES, YEAR_AVERAGE_YEARS } from '../../data/nbrkCurrencies';
import { currencyConverterGuide } from '../../data/guides/currency-converter';
import SharePrintButtons from '../SharePrintButtons';
import { ExportButtons } from '../ui/ExportButtons';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { PageGuide } from '../ui/PageGuide';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { NUMBER_LOCALE, formatFixed, formatShortDate } from '../../utils/localeFormat';

type RateMode = 'today' | 'date' | 'year';

interface HistoryEntry {
  id: number;
  amount: number;
  from: string;
  to: string;
  result: number;
  /** «26.12.2026» или «среднее за 2025» */
  rateLabel: string;
}

const NBSP = String.fromCharCode(160);
const QUICK_AMOUNTS = [100, 500, 1_000, 5_000, 10_000, 50_000, 100_000, 500_000];
/** Сколько валют в таблице видно сразу; остальные — по кнопке (в HTML они есть). */
const VISIBLE_RATES = 16;

const SYMBOLS: Record<string, string> = Object.fromEntries(CURRENCIES.map((c) => [c.code, c.symbol ?? c.code]));

/** «1 250,50», «1250.5», «1 250» → число; минус и мусор → 0 */
const toNumber = (v: string) => {
  const n = parseFloat(v.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const formatInt = (n: number) => n.toLocaleString(NUMBER_LOCALE);
/** Две цифры после запятой; у сумм меньше 0,1 — ещё две значащие, чтобы вьетнамские донги не стали нулём */
const formatAmount = (n: number) => {
  const digits = n > 0 && n < 0.1 ? Math.min(8, 1 - Math.floor(Math.log10(n))) : 2;
  return n.toLocaleString(NUMBER_LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: digits });
};
const formatMoney = (n: number, code: string) => `${formatAmount(n)}${NBSP}${SYMBOLS[code]}`;
/** Курс: 456,73; 0,0379; 0,002189 — не меньше четырёх значащих цифр */
const formatRate = (r: number) => {
  const digits = r >= 1 ? 4 : Math.min(8, 3 - Math.floor(Math.log10(r)));
  return r.toLocaleString(NUMBER_LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: digits });
};

/** Ходовые суммы под «вес» валюты: доллары считают десятками, рубли — тысячами, сумы — сотнями тысяч */
function popularSums(rateToKzt: number): number[] {
  if (rateToKzt < 1) return [1_000, 10_000, 50_000, 100_000, 200_000, 500_000, 1_000_000, 5_000_000];
  if (rateToKzt === 1) return [1_000, 5_000, 10_000, 20_000, 50_000, 100_000, 500_000, 1_000_000];
  if (rateToKzt < 30) return [100, 500, 1_000, 2_000, 5_000, 10_000, 50_000, 100_000];
  return [1, 10, 50, 100, 200, 500, 1_000, 5_000];
}

const yearRates = (year: number) => {
  const i = YEAR_AVERAGE_YEARS.findIndex((y) => y === year);
  const entries = Object.entries(YEAR_AVERAGES);
  return {
    rates: Object.fromEntries(entries.map(([code, a]) => [code, a.rates[i] / (a.nominal ?? 1)])) as Record<string, number>,
    nominals: Object.fromEntries(entries.map(([code, a]) => [code, a.nominal ?? 1])) as Record<string, number>,
    changes: {} as Record<string, number>,
  };
};

const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent';
const labelClass = 'block text-sm font-medium text-gray-700 mb-2';
const cardClass = 'bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6';

export default function CurrencyConverter() {
  const { t, i18n } = useTranslation('calculators');
  const kk = i18n.language === 'kk';
  const tr = (key: string, params?: Record<string, string>) => t(`currency-converter.${key}`, params);

  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('KZT');
  const [amount, setAmount] = useState('1000');
  const [mode, setMode] = useState<RateMode>('today');
  const [date, setDate] = useState('');
  const [year, setYear] = useState<number>(YEAR_AVERAGE_YEARS[0]);
  const [ownRate, setOwnRate] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const touched = useRef(false);
  const historyId = useRef(0);

  const { rates: loaded, previous, status, reload } = useCurrencyRates(mode === 'date' && date ? date : null);
  const average = useMemo(() => yearRates(year), [year]);
  const set = mode === 'year' ? average : loaded;
  // Таблицы под формой: пока грузится другая дата, остаётся прежний набор со своей датой в заголовке.
  const tableSet = set ?? previous;

  const rateIn = (rates: typeof tableSet, code: string): number => (code === 'KZT' ? 1 : rates?.rates[code] ?? 0);
  const rateOf = (code: string) => rateIn(set, code);
  const tableRate = (code: string) => rateIn(tableSet, code);
  const fromRate = rateOf(from);
  const toRate = rateOf(to);
  const rate = fromRate > 0 && toRate > 0 ? (from === to ? 1 : fromRate / toRate) : 0;

  const value = toNumber(amount);
  const result = value * rate;
  const missing = set ? [from, to].filter((c) => rateOf(c) === 0) : [];

  const labelOf = (rates: typeof loaded) => (mode === 'year'
    ? tr('averageFor', { year: String(year) })
    : rates ? formatShortDate(rates.date) : '');
  const rateLabel = labelOf(loaded);
  const tableLabel = labelOf(loaded ?? previous);

  // Курс банка или обменника — всегда в тенге за единицу валюты, поэтому только для пар с тенге.
  const foreign = from === 'KZT' ? to : from;
  const withTenge = (from === 'KZT') !== (to === 'KZT');
  const own = withTenge ? toNumber(ownRate) : 0;
  const ownResult = own > 0 ? (from === 'KZT' ? value / own : value * own) : 0;
  const ownDiff = ownResult - result;

  const change = (fn: () => void) => { touched.current = true; fn(); };
  // Свой курс введён для одной валюты: при выборе другой он теряет смысл, при обмене местами — нет.
  const choose = (nextFrom: string, nextTo: string) => {
    setFrom(nextFrom);
    setTo(nextTo);
    if ((nextFrom === 'KZT' ? nextTo : nextFrom) !== foreign) setOwnRate('');
  };
  const swap = () => change(() => { setFrom(to); setTo(from); });
  const pick = (code: string) => {
    change(() => { setFrom(code); setTo('KZT'); if (code !== foreign) setOwnRate(''); });
    document.getElementById('currency-converter-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // В историю — только то, что посчитал сам человек, и когда ввод утих на 1,2 с.
  useEffect(() => {
    if (!touched.current || result <= 0) return;
    const timer = setTimeout(() => {
      historyId.current += 1;
      const entry = { id: historyId.current, amount: value, from, to, result, rateLabel };
      setHistory((prev) => [entry, ...prev].slice(0, 10));
    }, 1200);
    return () => clearTimeout(timer);
  }, [value, from, to, result, rateLabel]);

  const problem = mode === 'year'
    ? null
    : status === 'fallback' ? tr('ratesFallback', { date: formatShortDate(FALLBACK_RATES_DATE) })
      : status === 'not-set' ? tr('notSet')
        : status === 'too-old' ? tr('tooOld')
          : status === 'unavailable' ? tr('unavailable')
            : null;

  const exportText = result > 0
    ? [
        `${formatMoney(value, from)} = ${formatMoney(result, to)}`,
        `${tr('exchangeRate')}: 1 ${from} = ${formatRate(rate)} ${to}`,
        `${tr('rateSource')}: ${rateLabel}`,
        tr('exportSource'),
      ].join('\n')
    : '';

  const tableRows = CURRENCIES.filter((c) => c.code !== 'KZT' && tableRate(c.code) > 0);
  const hasChanges = mode !== 'year';

  const option = (c: (typeof CURRENCIES)[number]) => (
    <option key={c.code} value={c.code}>{`${c.flag} ${c.code} — ${kk ? c.kk : c.ru}`}</option>
  );

  const sumsTable = (a: string, b: string) => {
    const r = tableRate(a) / tableRate(b);
    return (
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-gray-700">
            <th scope="col" className="py-2 pr-3 text-right font-medium">{a}</th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">{b}</th>
          </tr>
        </thead>
        <tbody>
          {popularSums(tableRate(a)).map((n) => (
            <tr key={n} className="border-b border-gray-100 last:border-0">
              <td className="py-2 pr-3 text-right text-gray-700 whitespace-nowrap">{formatInt(n)}{NBSP}{SYMBOLS[a]}</td>
              <td className="py-2 pl-3 text-right font-semibold text-gray-900 whitespace-nowrap">{formatMoney(n * r, b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center space-x-3 mb-6">
        <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <DollarSign className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <div className="mb-6"><QuickAnswer calculatorId="currency-converter" /></div>

      <div id="currency-converter-form" className="grid lg:grid-cols-2 gap-6 scroll-mt-20">
        <div className={cardClass}>
          <h2 className="text-xl font-semibold text-gray-900 mb-4">{tr('conversionTitle')}</h2>

          <div className="space-y-5">
            <div>
              <label htmlFor="currency-converter-amount" className={labelClass}>{tr('amountLabel')}</label>
              <input
                id="currency-converter-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                onChange={(e) => change(() => setAmount(e.target.value.slice(0, 20)))}
                placeholder={tr('amountPlaceholder')}
                className={`${inputClass} text-lg`}
              />
              <div className="grid grid-cols-4 gap-2 mt-2">
                {QUICK_AMOUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => change(() => setAmount(formatInt(n)))}
                    className="min-h-[40px] px-1 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-blue-100 hover:text-blue-700 transition-colors whitespace-nowrap"
                  >
                    {formatInt(n)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-4 items-end">
              <div className="min-w-0">
                <label htmlFor="currency-converter-from" className={labelClass}>{tr('fromCurrency')}</label>
                <select id="currency-converter-from" value={from} onChange={(e) => change(() => choose(e.target.value, to))} className={inputClass}>
                  {CURRENCIES.map(option)}
                </select>
              </div>
              <button
                type="button"
                onClick={swap}
                aria-label={tr('swapCurrencies')}
                title={tr('swapCurrencies')}
                className="row-span-2 self-center w-12 h-12 flex items-center justify-center bg-blue-50 text-blue-700 rounded-full hover:bg-blue-100 transition-colors"
              >
                <ArrowLeftRight className="w-5 h-5 rotate-90" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <label htmlFor="currency-converter-to" className={labelClass}>{tr('toCurrency')}</label>
                <select id="currency-converter-to" value={to} onChange={(e) => change(() => choose(from, e.target.value))} className={inputClass}>
                  {CURRENCIES.map(option)}
                </select>
              </div>
            </div>

            {/* На телефоне карточка результата ниже формы — ответ нужен сразу под валютами */}
            {result > 0 && (
              <div className="lg:hidden flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
                <span className="text-sm text-gray-700">{formatMoney(value, from)} =</span>
                <span className="text-xl font-bold text-emerald-800 break-words">{formatMoney(result, to)}</span>
              </div>
            )}

            <div>
              <div className={labelClass} id="currency-converter-mode">{tr('rateKind')}</div>
              <div role="group" aria-labelledby="currency-converter-mode" className="grid grid-cols-3 gap-1 p-1 bg-gray-100 rounded-lg">
                {(['today', 'date', 'year'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => change(() => setMode(m))}
                    className={`min-h-[44px] px-2 rounded-md text-sm font-medium transition-colors ${mode === m ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-700 hover:text-gray-900'}`}
                  >
                    {tr(`mode.${m}`)}
                  </button>
                ))}
              </div>

              {mode === 'date' && (
                <div className="mt-3">
                  <label htmlFor="currency-converter-date" className={labelClass}>{tr('dateLabel')}</label>
                  <input
                    id="currency-converter-date"
                    type="date"
                    min="2000-01-01"
                    value={date}
                    onChange={(e) => change(() => setDate(e.target.value))}
                    className={inputClass}
                  />
                  <p className="text-sm text-gray-600 mt-2">{tr('dateHint')}</p>
                </div>
              )}

              {mode === 'year' && (
                <div className="mt-3">
                  <label htmlFor="currency-converter-year" className={labelClass}>{tr('yearLabel')}</label>
                  <select id="currency-converter-year" value={year} onChange={(e) => change(() => setYear(Number(e.target.value)))} className={inputClass}>
                    {YEAR_AVERAGE_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <p className="text-sm text-gray-600 mt-2">{tr('yearHint')}</p>
                </div>
              )}
            </div>

            {withTenge && (
              <div>
                <label htmlFor="currency-converter-own" className={labelClass}>{tr('ownRateLabel', { code: foreign })}</label>
                <input
                  id="currency-converter-own"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={ownRate}
                  onChange={(e) => setOwnRate(e.target.value.slice(0, 12))}
                  placeholder={tr('ownRatePlaceholder')}
                  className={inputClass}
                />
              </div>
            )}
          </div>
        </div>

        <div className={cardClass}>
          <h2 className="text-xl font-semibold text-gray-900 mb-4">{tr('resultTitle')}</h2>

          {problem && (
            <div className="mb-4 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900" role="status">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" aria-hidden="true" />
              <div>
                <p>{problem}</p>
                {(status === 'fallback' || status === 'unavailable') && (
                  <button type="button" onClick={reload} className="mt-2 min-h-[40px] font-medium underline">{tr('retry')}</button>
                )}
              </div>
            </div>
          )}

          {result > 0 ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4" aria-live="polite">
                <div className="text-sm text-gray-700">{formatMoney(value, from)} =</div>
                <div className="text-3xl font-bold text-emerald-800 break-words">{formatMoney(result, to)}</div>
              </div>

              <dl className="text-sm">
                <div className="flex justify-between gap-4 py-2 border-b border-gray-100">
                  <dt className="text-gray-600">{tr('exchangeRate')}</dt>
                  <dd className="font-semibold text-gray-900 text-right">1 {from} = {formatRate(rate)} {to}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2 border-b border-gray-100">
                  <dt className="text-gray-600">{tr('reverseRate')}</dt>
                  <dd className="font-semibold text-gray-900 text-right">1 {to} = {formatRate(1 / rate)} {from}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2 border-b border-gray-100">
                  <dt className="text-gray-600">{tr('rateSource')}</dt>
                  <dd className="font-semibold text-gray-900 text-right">{rateLabel}</dd>
                </div>
              </dl>

              {ownResult > 0 && (
                <div className="rounded-lg border border-gray-200 p-4 text-sm text-gray-700">
                  <div className="flex justify-between gap-4">
                    <span>{tr('ownResult')}</span>
                    <span className="font-semibold text-gray-900 text-right">{formatMoney(ownResult, to)}</span>
                  </div>
                  <div className="flex justify-between gap-4 mt-2">
                    <span>{tr('ownDiff')}</span>
                    <span className="font-semibold text-gray-900 text-right">
                      {ownDiff < 0 ? '−' : '+'}{formatMoney(Math.abs(ownDiff), to)}
                    </span>
                  </div>
                </div>
              )}

              <p className="text-sm text-gray-600">{tr(mode === 'year' ? 'yearNote' : 'officialNote')}</p>

              <SharePrintButtons
                title={tr('exportTitle')}
                description={`${from} → ${to}`}
                results={exportText}
                disabled={!exportText}
              />
            </div>
          ) : (
            <p className="text-gray-600 py-6">
              {missing.length > 0
                ? tr(mode === 'year' ? 'noYearRate' : 'noRate', { code: missing.join(', ') })
                : set ? tr('enterAmount') : status === 'loading' ? tr('loading') : tr('noDateRate')}
            </p>
          )}
        </div>
      </div>

      {tableRate(from) > 0 && tableRate(to) > 0 && from !== to && (
        <section className={`${cardClass} mt-6`}>
          <h2 className="text-xl font-semibold text-gray-900">{tr('sumsTitle', { from, to })}</h2>
          <p className="text-sm text-gray-600 mt-1 mb-4">{tr('sumsNote', { label: tableLabel })}</p>
          <div className="grid sm:grid-cols-2 gap-x-10 gap-y-6">
            {sumsTable(from, to)}
            {sumsTable(to, from)}
          </div>
        </section>
      )}

      {tableRows.length > 0 && (
        <section className={`${cardClass} mt-6`}>
          <h2 className="text-xl font-semibold text-gray-900">{tr('ratesTitle', { label: tableLabel })}</h2>
          <p className="text-sm text-gray-600 mt-1 mb-4">{tr(hasChanges ? 'ratesNote' : 'ratesNoteYear')}</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="py-2 pr-2 text-left font-medium">{tr('tableHeaders.currency')}</th>
                <th scope="col" className="py-2 px-1 sm:px-3 text-right font-medium">{tr('tableHeaders.rate')}</th>
                {hasChanges && <th scope="col" className="py-2 pl-1 sm:pl-3 text-right font-medium">{tr('tableHeaders.change')}</th>}
              </tr>
            </thead>
            <tbody>
              {tableRows.map((c, i) => {
                const nominal = tableSet?.nominals[c.code] ?? 1;
                const delta = tableSet?.changes[c.code] ?? 0;
                return (
                  <tr key={c.code} className={`border-b border-gray-100 ${!showAll && i >= VISIBLE_RATES ? 'hidden' : ''}`}>
                    <td className="py-1 pr-2">
                      <button type="button" onClick={() => pick(c.code)} className="flex items-center gap-2 min-h-[40px] text-left text-gray-900 hover:text-blue-700">
                        <span aria-hidden="true">{c.flag}</span>
                        <span>
                          <span className="font-medium">{nominal > 1 ? `${formatInt(nominal)}${NBSP}` : ''}{c.code}</span>
                          <span className="block text-xs text-gray-600">{kk ? c.kk : c.ru}</span>
                        </span>
                      </button>
                    </td>
                    <td className="py-1 px-1 sm:px-3 text-right font-semibold text-gray-900 whitespace-nowrap">{formatFixed(tableRate(c.code) * nominal, 2)}{NBSP}₸</td>
                    {hasChanges && (
                      <td className={`py-1 pl-1 sm:pl-3 text-right whitespace-nowrap ${delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-red-700' : 'text-gray-600'}`}>
                        {delta === 0 ? '0' : `${delta > 0 ? '+' : '−'}${formatFixed(Math.abs(delta), 2)}`}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {tableRows.length > VISIBLE_RATES && (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
              className="mt-4 w-full min-h-[44px] rounded-lg border border-gray-300 text-sm font-medium text-gray-800 hover:bg-gray-50"
            >
              {showAll ? tr('showLess') : tr('showAll', { n: String(tableRows.length) })}
            </button>
          )}
        </section>
      )}

      {history.length > 0 && (
        <section className={`${cardClass} mt-6`}>
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-xl font-semibold text-gray-900">{tr('historyTitle')}</h2>
            <button type="button" onClick={() => setHistory([])} className="min-h-[40px] text-sm text-gray-600 hover:text-gray-900">{tr('clearHistory')}</button>
          </div>
          <ul className="divide-y divide-gray-100 text-sm">
            {history.map((h) => (
              <li key={h.id} className="py-2 flex flex-wrap justify-between gap-x-4">
                <span className="font-medium text-gray-900">{formatMoney(h.amount, h.from)} → {formatMoney(h.result, h.to)}</span>
                <span className="text-gray-600">{h.rateLabel}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PageGuide guide={currencyConverterGuide} />

      <CalculatorExamples calculatorId="currency-converter" />
      <MethodologySection calculatorId="currency-converter" />

      <FAQSection
        items={['1', '2', '3', '4', '5', '6', '7', '8'].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={[
          { title: tr('sourceDaily'), url: `https://nationalbank.kz/${kk ? 'kz' : 'ru'}/exchangerates/ezhednevnye-oficialnye-rynochnye-kursy-valyut` },
          { title: tr('sourceAverage'), url: `https://nationalbank.kz/${kk ? 'kz' : 'ru'}/news/oficialnye-kursy` },
        ]}
      />

      {result > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('heading'),
              subtitle: `${from} → ${to}`,
              sections: [{
                title: tr('resultTitle'),
                data: [
                  { label: from, value: formatMoney(value, from) },
                  { label: to, value: formatMoney(result, to) },
                  { label: tr('exchangeRate'), value: `1 ${from} = ${formatRate(rate)} ${to}` },
                  { label: tr('rateSource'), value: rateLabel },
                ],
              }],
              footer: 'calk.kz',
            }}
            filename="currency-conversion"
          />
        </div>
      )}

      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <EmbedWidget calculatorId="currency-converter" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="currency-converter" />
    </div>
  );
}
