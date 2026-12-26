import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, Ticket } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { ExportButtons } from '../ui/ExportButtons';
import { LastUpdated } from '../ui/LastUpdated';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { RangeSlider } from '../ui/RangeSlider';
import { getSources } from '../../data/calculatorSources';
import { casinoWinningsTaxGuide } from '../../data/guides/casino-winnings-tax';
import {
  isGame, type Payer, RATE, type Relief, SAMPLE, type Status, topLimit, WIN_YEAR, WIN_YEARS, type WinKind, winningsTax, type WinYear,
} from '../../data/winningsTax';
import { NUMBER_LOCALE } from '../../utils/localeFormat';

// Ставки, пороги и сам расчёт — в data/winningsTax.ts, общие с разбором на странице.

const KINDS: { id: WinKind; icon: string }[] = [
  { id: 'lottery', icon: '🎟️' }, { id: 'bets', icon: '⚽' }, { id: 'casino', icon: '🎰' }, { id: 'promo', icon: '🎁' },
];
const PAYERS: Payer[] = ['kz', 'abroad'];
const STATUSES: Status[] = ['resident', 'nonresident'];
const RELIEFS: Relief[] = ['none', 'group3', 'group12'];

const num = (n: number) => Math.round(n).toLocaleString(NUMBER_LOCALE);
const money = (n: number) => `${num(n)}\u00A0₸`;
const amount = (s: string) => Math.max(0, parseFloat(s) || 0);
const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent';

export default function CasinoWinningsTaxCalculator() {
  const { t } = useTranslation('calculators');
  const tr = (key: string, vars?: Record<string, string | number>): string => t(`casino-winnings-tax.${key}`, vars) as string;

  const [kind, setKind] = useState<WinKind>('lottery');
  const [sums, setSums] = useState<Record<WinKind, string>>({
    lottery: String(SAMPLE.lottery.amount), bets: String(SAMPLE.bets.amount), casino: String(SAMPLE.casino.amount), promo: String(SAMPLE.promo.amount),
  });
  const [stakes, setStakes] = useState({ bets: String(SAMPLE.bets.stake), casino: String(SAMPLE.casino.stake) });
  const [payer, setPayer] = useState<Payer>('kz');
  const [year, setYear] = useState<WinYear>(WIN_YEAR);
  const [other, setOther] = useState('');
  const [relief, setRelief] = useState<Relief>('none');
  const [status, setStatus] = useState<Status>('resident');

  const game = isGame(kind);
  const sum = amount(sums[kind]);
  const stakeInput = kind === 'bets' || kind === 'casino' ? stakes[kind] : '';
  const r = winningsTax({ kind, amount: sum, stake: amount(stakeInput), year, payer, status, relief, other: amount(other) });
  const top = topLimit(year);
  const next = year + 1;

  const rows: [string, string][] = [
    [tr(`amount.${kind}`), money(sum)],
    ...(game ? [[tr('minusStake'), `− ${money(amount(stakeInput))}`] as [string, string]] : []),
    ...(r.free > 0 ? [[tr('minusFree'), `− ${money(r.free)}`] as [string, string]] : []),
    ...(r.deduction > 0 ? [[tr('minusRelief'), `− ${money(r.deduction)}`] as [string, string]] : []),
    [tr('base'), money(r.base)],
  ];

  const how = r.base <= 0
    ? tr(game ? 'noWin' : 'noTax')
    : r.nonresident
      ? `${game ? 10 : 20}% × ${money(r.base)}`
      : r.tax === Math.round(r.base * RATE)
        ? `10% × ${money(r.base)}`
        : amount(other) >= top ? `15% × ${money(r.base)}` : tr('mixed', { limit: money(top) });

  const notes = [
    r.tax <= 0 ? tr('payNothing') : r.withheld > 0 ? tr(kind === 'promo' ? 'payPromo' : 'payKz', { amount: money(r.withheld) }) : '',
    r.toPay > 0 ? tr(payer === 'abroad' ? 'payAbroad' : 'paySelf', { amount: money(r.toPay), next }) : '',
    r.declare ? tr(payer === 'abroad' ? 'declareAbroad' : 'declareTop', { limit: money(top), next }) : '',
  ].filter(Boolean);

  const choice = <T extends string | number>(label: string, items: T[], current: T, set: (v: T) => void, text: (v: T) => string, hint?: string) => (
    <div role="group" aria-label={label}>
      <div className="text-sm font-medium text-gray-700 mb-2">{label}</div>
      <div className="flex flex-wrap gap-2">
        {items.map((v) => (
          <button key={v} type="button" aria-pressed={current === v} onClick={() => set(v)}
            className={`min-h-[44px] px-4 py-2 rounded-lg border text-sm text-left ${current === v ? 'border-emerald-700 bg-emerald-50 text-emerald-900 font-medium ring-1 ring-emerald-700' : 'border-gray-300 bg-white text-gray-800'}`}>
            {text(v)}
          </button>
        ))}
      </div>
      {hint && <p className="mt-2 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const field = (id: string, label: string, val: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <input id={id} type="number" inputMode="numeric" min="0" value={val} placeholder="0" onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8 flex items-center gap-3">
        <div className="w-10 h-10 bg-emerald-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <Ticket className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="casino-winnings-tax" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
          <div role="group" aria-label={tr('kindLabel')} className="grid grid-cols-2 gap-2">
            {KINDS.map((k) => (
              <button key={k.id} type="button" onClick={() => setKind(k.id)} aria-pressed={kind === k.id}
                className={`min-h-[44px] p-3 rounded-lg border text-left flex flex-col items-start gap-1 ${kind === k.id ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white border-gray-300 text-gray-900'}`}>
                <span aria-hidden="true">{k.icon}</span><span className="text-sm sm:text-base">{tr(`kinds.${k.id}`)}</span>
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="win-amount" className="block text-sm font-medium text-gray-700 mb-2">{tr(`amount.${kind}`)}, ₸</label>
            <RangeSlider ariaLabel={tr(`amount.${kind}`)} value={sum} onChange={(v) => setSums({ ...sums, [kind]: String(v) })}
              min={0} max={10_000_000} step={10_000} formatValue={money} color="#047857" />
            <input id="win-amount" type="number" inputMode="numeric" min="0" value={sums[kind]}
              onChange={(e) => setSums({ ...sums, [kind]: e.target.value })} className={`${inputClass} mt-3`} />
            <p className="mt-1 text-xs text-gray-600">{tr(`amountHint.${kind}`)}</p>
          </div>

          {(kind === 'bets' || kind === 'casino') && field('win-stake', `${tr(`stake.${kind}`)}, ₸`, stakes[kind], (v) => setStakes({ ...stakes, [kind]: v }), tr(`stakeHint.${kind}`))}
          {choice(tr('payer'), PAYERS, payer, setPayer, (p) => tr(`payers.${p}`))}
          {choice(tr('year'), WIN_YEARS, year, setYear, String)}

          <details className="border border-gray-200 rounded-lg">
            <summary className="cursor-pointer px-4 py-3 min-h-[44px] text-sm font-medium text-gray-900">{tr('more')}</summary>
            <div className="px-4 pb-4 space-y-6">
              {field('win-other', tr('other'), other, setOther, tr('otherHint', { limit: money(top) }))}
              {choice(tr('relief'), RELIEFS, relief, setRelief, (v) => tr(`reliefs.${v}`), tr('reliefHint'))}
              {payer === 'kz' && choice(tr('status'), STATUSES, status, setStatus, (v) => tr(`statuses.${v}`), tr('statusHint'))}
            </div>
          </details>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('results')}</h2>

          <div className="rounded-lg p-5 border bg-emerald-50 border-emerald-200">
            <div className="text-sm text-gray-700">{tr('tax')}</div>
            <div className="text-3xl font-bold my-1 text-emerald-800">{money(r.tax)}</div>
            <div className="text-sm text-gray-700">{how}</div>
          </div>

          <div className="rounded-lg p-5 bg-gray-50">
            <div className="text-sm text-gray-700">{tr(kind === 'promo' ? 'netPrize' : 'net')}</div>
            <div className="text-2xl font-bold text-gray-900 my-1">{money(r.net)}</div>
            {game && r.win > 0 && <div className="text-sm text-gray-600">{tr('profit', { amount: money(r.net - r.stake) })}</div>}
          </div>

          <dl className="text-sm divide-y divide-gray-100">
            {rows.map(([label, value], i) => (
              <div key={label} className={`flex justify-between gap-4 py-2 ${i === rows.length - 1 ? 'font-medium text-gray-900' : 'text-gray-700'}`}>
                <dt>{label}</dt><dd className="whitespace-nowrap">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="bg-blue-50 rounded-lg p-4 flex items-start gap-3 text-sm text-blue-900">
            <CalendarClock className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              {notes.map((n) => <p key={n}>{n}</p>)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons
          data={{
            title: tr('title'), subtitle: tr(`kinds.${kind}`),
            sections: [{ title: tr('results'), data: [...rows.map(([label, value]) => ({ label, value })), { label: tr('tax'), value: money(r.tax) }, { label: tr(kind === 'promo' ? 'netPrize' : 'net'), value: money(r.net) }] }],
            footer: 'Calk.kz',
          }}
          filename="winnings-tax"
        />
      </div>

      <NextSteps calculatorId="casino-winnings-tax" />
      <PageGuide guide={casinoWinningsTaxGuide} />
      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="casino-winnings-tax" />
      <MethodologySection calculatorId="casino-winnings-tax" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('casino-winnings-tax')}
      />
      <EmbedWidget calculatorId="casino-winnings-tax" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="casino-winnings-tax" />
    </div>
  );
}
