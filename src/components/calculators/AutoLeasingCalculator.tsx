import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Car } from 'lucide-react';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { LastUpdated } from '../ui/LastUpdated';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { capFor, CREDIT_RATE, FIRST_YEAR_LIMIT, leasing, START, TERMS, VAT_FREE_TERM, type Who } from '../../data/autoLeasing';
import { getSources } from '../../data/calculatorSources';
import { autoLeasingGuide } from '../../data/guides/auto-leasing';
import { NUMBER_LOCALE } from '../../utils/localeFormat';

const inputClass = 'w-full h-12 px-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-indigo-700 text-white border-indigo-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const plain = (n: number, digits = 0) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
const money = (n: number) => `${plain(Math.round(n))}\u00A0₸`;
/** Рыночная цена — оценка, точнее 10 000 ₸ не нужно */
const about = (n: number) => money(Math.round(n / 10000) * 10000);
const percent = (n: number) => `${plain(n, 1)}%`;

const WHO: Who[] = ['person', 'business'];
const NOTE = { good: 'bg-green-50 border-green-200 text-green-900', warn: 'bg-amber-50 border-amber-200 text-amber-900', bad: 'bg-red-50 border-red-200 text-red-900' };

interface Line { label: string; value: string; strong?: boolean }

export default function AutoLeasingCalculator() {
  const { t } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`auto-leasing.${key}`, options) as string;

  const [who, setWho] = useState<Who>('person');
  const [price, setPrice] = useState('15000000');
  const [down, setDown] = useState('20');
  const [term, setTerm] = useState(37);
  const [rate, setRate] = useState(String(START.person.rate));
  const [residual, setResidual] = useState(String(START.person.residual));
  const [fee, setFee] = useState(String(START.person.fee));
  const [kasko, setKasko] = useState('4');
  const [creditRate, setCreditRate] = useState(String(CREDIT_RATE));

  // Вместе с получателем меняем только те поля, которые человек не трогал
  const chooseWho = (next: Who) => {
    const keep = (from: number, to: number) => (value: string) => (value === String(from) ? String(to) : value);
    setRate(keep(START[who].rate, START[next].rate));
    setResidual(keep(START[who].residual, START[next].residual));
    setFee(keep(START[who].fee, START[next].fee));
    setWho(next);
  };

  const input = {
    price: toNumber(price), down: toNumber(down), residual: toNumber(residual), fee: toNumber(fee), kasko: toNumber(kasko),
    term, rate: toNumber(rate), creditRate: toNumber(creditRate),
  };
  const r = leasing(input);
  const ready = input.price > 0 && input.down < 100 && input.down + input.residual <= 100 && r.gesv >= 0;
  const cap = capFor(input.price);
  const hasKasko = input.kasko > 0;
  const capState = r.gesv > cap ? 'over' : hasKasko && !(r.gesvKasko <= cap) ? 'kasko' : 'ok';
  const gain = r.market - r.buyout;

  const totals: Line[] = [
    { label: tr('lines.down'), value: money(r.down) },
    { label: tr('lines.payments', { n: term }), value: money(r.payments) },
  ];
  if (r.fee > 0) totals.push({ label: tr('lines.fee'), value: money(r.fee) });
  if (r.buyout > 0) totals.push({ label: tr('lines.buyout'), value: money(r.buyout) });
  totals.push({ label: tr('lines.total'), value: money(r.total), strong: true }, { label: tr('lines.over'), value: money(r.over) });
  if (hasKasko) totals.push({ label: tr('lines.kasko'), value: money(r.kaskoSum) });

  const rates: Line[] = [{ label: tr('lines.gesv'), value: percent(r.gesv) }];
  if (hasKasko && r.gesvKasko >= 0) rates.push({ label: tr('lines.gesvKasko'), value: percent(r.gesvKasko) });
  if (who === 'person') rates.push({ label: tr('lines.cap'), value: percent(cap) });

  const end: Line[] = [{ label: tr('lines.market'), value: about(r.market) }];
  if (r.buyout > 0) end.push({ label: tr('lines.buyout'), value: money(r.buyout) });

  const credit: Line[] = [
    { label: tr('lines.creditPayment'), value: money(r.creditPayment) },
    { label: tr('lines.creditTotal'), value: money(r.creditTotal) },
  ];
  const verdict = tr(r.today === 0 ? 'equal' : r.today > 0 ? 'creditCheaper' : 'leaseCheaper', { sum: money(Math.abs(r.today)) });

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`lease-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`lease-${id}`} type="number" inputMode="decimal" min="0" step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const rows = (lines: Line[]) => (
    <div className="divide-y divide-gray-100 text-sm">
      {lines.map((l) => (
        <div key={l.label} className={`flex justify-between items-baseline gap-x-3 py-2 ${l.strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
          <span className="min-w-0">{l.label}</span>
          <span className="text-right whitespace-nowrap">{l.value}</span>
        </div>
      ))}
    </div>
  );
  const note = (kind: keyof typeof NOTE, text: string) => <p className={`mt-1 border rounded-lg p-3 text-sm ${NOTE[kind]}`}>{text}</p>;

  const exportData = {
    title: tr('heading'),
    subtitle: `${tr(`whos.${who}`)}, ${money(input.price)}`,
    sections: ready ? [
      { title: tr('main'), data: [{ label: tr('main'), value: money(r.payment) }, ...totals].map(({ label, value }) => ({ label, value })) },
      { title: tr('gesvTitle'), data: rates.map(({ label, value }) => ({ label, value })) },
      { title: tr('creditTitle'), data: credit.map(({ label, value }) => ({ label, value })) },
    ] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-indigo-600 to-violet-700 rounded-lg flex items-center justify-center">
          <Car className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="auto-leasing" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div role="group" aria-labelledby="lease-who">
            <div id="lease-who" className="block text-sm font-medium text-gray-700 mb-2">{tr('who')}</div>
            <div className="grid grid-cols-2 gap-2">
              {WHO.map((w) => (
                <button key={w} type="button" aria-pressed={who === w} onClick={() => chooseWho(w)} className={chip(who === w)}>{tr(`whos.${w}`)}</button>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-600">{tr(`whoHints.${who}`)}</p>
          </div>

          {field('price', tr('price'), price, setPrice)}
          <div className="grid grid-cols-2 gap-4 items-start">
            {field('down', tr('down'), down, setDown, money(r.down))}
            <div>
              <label htmlFor="lease-term" className="block text-sm font-medium text-gray-700 mb-1">{tr('term')}</label>
              <select id="lease-term" value={term} onChange={(e) => setTerm(Number(e.target.value))} className={inputClass}>
                {TERMS.map((n) => <option key={n} value={n}>{tr('months', { n })}</option>)}
              </select>
            </div>
          </div>
          {field('rate', tr('rate'), rate, setRate, tr(`rateHints.${who}`))}
          {field('residual', tr('residual'), residual, setResidual, tr('residualHint', { sum: money(r.buyout) }))}
          <div className="grid grid-cols-2 gap-4 items-end">
            {field('fee', tr('fee'), fee, setFee)}
            {field('kasko', tr('kasko'), kasko, setKasko)}
          </div>
          <p className="!mt-1 text-xs text-gray-600">{tr('kaskoHint')}</p>
          {field('credit', tr('creditRate'), creditRate, setCreditRate, tr('creditHint'))}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!ready ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr('emptyNote')}</p>
          ) : (
            <>
              <div className="bg-indigo-50 rounded-lg p-5 border border-indigo-200">
                <div className="text-sm text-gray-700">{tr('main')}</div>
                <div className="text-3xl font-bold text-indigo-800">{money(r.payment)}</div>
                <div className="text-sm text-gray-700 mt-1">{tr('mainNote', { n: term })}</div>
              </div>
              {r.vat > 0 && note('warn', tr('vatShort', { sum: money(r.vat) }))}
              {term === VAT_FREE_TERM && note('warn', tr('vat36'))}
              {term >= VAT_FREE_TERM && r.firstYearShare > FIRST_YEAR_LIMIT && note('warn', tr('firstYear', { percent: percent(r.firstYearShare * 100) }))}

              <div>
                <h3 className="text-sm font-semibold text-gray-900">{tr('totalTitle')}</h3>
                {rows(totals)}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900">{tr('gesvTitle')}</h3>
                {rows(rates)}
                {who === 'person' && note(capState === 'ok' ? 'good' : capState === 'kasko' ? 'warn' : 'bad', tr(`caps.${capState}`, { cap }))}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900">{tr('endTitle')}</h3>
                {rows(end)}
                {r.buyout > 0
                  ? note(gain > 0 ? 'good' : 'warn', tr(gain > 0 ? 'keep' : 'giveBack', { sum: about(Math.abs(gain)) }))
                  : <p className="mt-1 text-sm text-gray-700">{tr('noBuyout')}</p>}
                <p className="mt-2 text-xs text-gray-600">{tr('marketNote')}</p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900">{tr('creditTitle')}</h3>
                {rows(credit)}
                {note(r.today > 0 ? 'warn' : 'good', verdict)}
                <p className="mt-2 text-xs text-gray-600">{tr('creditNote', { n: term })}</p>
              </div>
              {who === 'business' && <p className="text-sm text-gray-700">{tr('priceVat', { sum: money(r.priceVat) })}</p>}
            </>
          )}
        </div>
      </div>

      {ready && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="car-leasing" />
        </div>
      )}

      <NextSteps calculatorId="auto-leasing" />
      <PageGuide guide={autoLeasingGuide} />
      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="auto-leasing" />
      <MethodologySection calculatorId="auto-leasing" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('auto-leasing')}
      />
      <EmbedWidget calculatorId="auto-leasing" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="auto-leasing" />
    </div>
  );
}
