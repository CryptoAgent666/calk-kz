import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, TrendingUp, X } from 'lucide-react';
import LocalizedLink from '../LocalizedLink';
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
import { getSources } from '../../data/calculatorSources';
import { averageEarningsGuide } from '../../data/guides/average-earnings';
import {
  DEFAULT_EVENT, FIRST_EVENT, LAST_EVENT, monthOf, mrpOf, mzpOf, norm, PERIOD, PURPOSES, rowMonths, SAMPLE_DAYS, SAMPLE_PAY,
  SICK_LIMIT_MRP, SO_CAP_MZP, socialAverage, socialNet, workAverage, yearOf, type PayRow, type Purpose, type Week,
} from '../../data/averageEarnings';
import { formatFixed, formatMonthYear, NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-teal-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const whole = (n: number) => Math.round(n).toLocaleString(NUMBER_LOCALE);
const tenge = (n: number) => `${whole(n)}\u00A0₸`;
const exact = (n: number) => `${formatFixed(n, 2)}\u00A0₸`;

const MAX_ROWS = 8;
const ANY_PERIODS = ['3', '6', '12', '24'] as const;
type AnyPeriod = typeof ANY_PERIODS[number];
/** Куда идти дальше с этой суммой */
const LINKS: Record<Purpose, string[]> = {
  work: ['vacation-pay', 'sick-leave', 'severance-pay'],
  unemployment: ['unemployment'],
  maternity: ['maternity-benefits'],
  childcare: ['maternity-benefits'],
  any: ['salary'],
};
const EVENTS = Array.from({ length: LAST_EVENT - FIRST_EVENT + 1 }, (_, i) => FIRST_EVENT + i);

export default function AverageEarningsCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const kk = i18n.language === 'kk';
  const tr = (key: string, options?: Record<string, unknown>) => t(`average-earnings.${key}`, options) as string;
  const monthName = (index: number) =>
    formatMonthYear(`${yearOf(index)}-${String(monthOf(index) + 1).padStart(2, '0')}-01`, toUiLang(i18n.language));
  const monthsText = (n: number) => `${n}\u00A0${kk ? 'ай' : pluralizeRu(n, 'месяц', 'месяца', 'месяцев')}`;
  const daysText = (n: number) => `${whole(n)}\u00A0${kk ? 'жұмыс күні' : pluralizeRu(n, 'рабочий день', 'рабочих дня', 'рабочих дней')}`;

  const [purpose, setPurpose] = useState<Purpose>('work');
  const [event, setEvent] = useState(DEFAULT_EVENT);
  const [pay, setPay] = useState(String(SAMPLE_PAY));
  const [earlier, setEarlier] = useState<{ pay: string; months: string }[]>([]);
  const [raised, setRaised] = useState(false);
  const [entry, setEntry] = useState<'rows' | 'total'>('rows');
  const [sum, setSum] = useState(String(SAMPLE_PAY * 12));
  const [sumDays, setSumDays] = useState('247');
  const [sumHours, setSumHours] = useState('1976');
  const [week, setWeek] = useState<'5' | '6'>('5');
  const [bonus, setBonus] = useState('0');
  const [bonusMonth, setBonusMonth] = useState(DEFAULT_EVENT - 10);
  const [other, setOther] = useState('0');
  const [paidDays, setPaidDays] = useState(String(SAMPLE_DAYS));
  const [anyPeriod, setAnyPeriod] = useState<AnyPeriod>('12');

  const isWork = purpose === 'work';
  const byTotal = isWork && entry === 'total';
  const period = purpose === 'any' ? Number(anyPeriod) : PERIOD[purpose];
  const rows: PayRow[] = [
    { pay: toNumber(pay), months: null },
    ...earlier.map((r) => ({ pay: toNumber(r.pay), months: Math.min(period, Math.floor(toNumber(r.months))) })),
  ];
  const months = rowMonths(rows, period);
  const tooMany = rows.reduce((s, r) => s + (r.months ?? 0), 0) >= period && earlier.length > 0;
  const hasOlderPay = months.some((m, i) => i > 0 && m > 0 && rows[i].pay > 0);
  // Месяц выплаты премии выбирают из расчётного периода: при смене месяца события он сдвигается вместе с ним
  const bonusAt = Math.min(Math.max(bonusMonth, event - 12), event - 1);
  const weekNumber = Number(week) as Week;

  const work = workAverage({
    rows, event, week: weekNumber, raised: raised && hasOlderPay, bonus: toNumber(bonus), bonusMonth: bonusAt, other: toNumber(other),
  });
  const typed = {
    total: toNumber(sum),
    days: toNumber(sumDays),
    hours: toNumber(sumHours),
  };
  const total = byTotal ? typed.total : work.total;
  const days = byTotal ? typed.days : work.days;
  const hours = byTotal ? typed.hours : work.hours;
  const daily = days > 0 ? total / days : 0;
  const hourly = hours > 0 ? total / hours : 0;
  const payout = daily * toNumber(paidDays);

  const social = purpose === 'work' || purpose === 'any' ? null : { purpose, ...socialAverage(rows, event, period) };
  const anyPaid = months.reduce((s, m, i) => s + m * rows[i].pay, 0) + toNumber(other);
  const anyMonths = months.reduce((s, m, i) => s + (rows[i].pay > 0 ? m : 0), 0);

  const main = isWork ? daily : social ? social.average : anyPaid / period;
  const from = event - period;
  const span = tr('span', { from: monthName(from), to: monthName(event - 1) });

  interface Line { label: string; value: string; strong?: boolean }
  const lines: Line[] = isWork ? [
    ...(byTotal ? [] : [
      { label: tr(raised && hasOlderPay ? 'salaryRaised' : 'salaryTotal', { months: monthsText(work.months.length) }), value: tenge(work.salary) },
      ...(work.bonusPart > 0 ? [{ label: tr('bonusPart', { n: work.twelfths }), value: tenge(work.bonusPart) }] : []),
      ...(toNumber(other) > 0 ? [{ label: tr('otherPart'), value: tenge(toNumber(other)) }] : []),
      { label: tr('workDays'), value: whole(work.days) },
    ]),
    { label: tr('avgHour'), value: exact(hourly) },
    ...(byTotal ? [] : [{ label: tr('avgMonth'), value: tenge(work.monthly) }]),
    { label: tr('payout', { days: daysText(toNumber(paidDays)) }), value: tenge(payout), strong: true },
  ] : social ? [
    { label: tr('paidAverage', { months: monthsText(period) }), value: tenge(social.paid / period) },
    { label: tr('monthsWithPay'), value: tr('monthsOf', { n: social.months, period }) },
    { label: tr('baseTotal'), value: tenge(social.base) },
    { label: tr(`net.${social.purpose}`), value: tenge(socialNet(social.average, social.purpose)), strong: true },
  ] : [
    { label: tr('anyTotal', { months: monthsText(period) }), value: tenge(anyPaid) },
    ...(anyMonths > 0 && anyMonths < period ? [{ label: tr('anyWorked', { months: monthsText(anyMonths) }), value: tenge(anyPaid / anyMonths) }] : []),
    { label: tr('anyMzp'), value: formatFixed(main / mzpOf(event - 1), 1) },
  ];
  const mainText = isWork ? exact(daily) : tenge(main);
  const mainNote = isWork
    ? tr('dailyNote', { total: tenge(total), days: daysText(days) })
    : social ? tr('socialNote', { total: tenge(social.base), period: monthsText(period) }) : tr('anyNote', { total: tenge(anyPaid), period: monthsText(period) });

  const changeRow = (i: number, key: 'pay' | 'months', v: string) =>
    setEarlier((list) => list.map((r, j) => (j === i ? { ...r, [key]: v } : r)));

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`avg-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`avg-${id}`} type="number" inputMode="decimal" min="0" step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const chips = <T extends string>(id: string, label: string, options: readonly T[], value: T, set: (v: T) => void, name: (v: T) => string, grid: string) => (
    <div role="group" aria-labelledby={`avg-${id}`}>
      <div id={`avg-${id}`} className="block text-sm font-medium text-gray-700 mb-2">{label}</div>
      <div className={`grid gap-2 ${grid}`}>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => set(o)} className={chip(value === o)}>{name(o)}</button>
        ))}
      </div>
    </div>
  );
  const monthSelect = (id: string, label: string, list: number[], value: number, set: (v: number) => void, hint?: string) => (
    <div>
      <label htmlFor={`avg-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <select id={`avg-${id}`} value={value} onChange={(e) => set(Number(e.target.value))} className={inputClass}>
        {list.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
      </select>
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );

  const exportData = {
    title: tr('heading'),
    subtitle: tr(`purposes.${purpose}`),
    sections: main > 0 ? [{
      title: tr('resultsTitle'),
      data: [{ label: tr(`main.${purpose}`), value: mainText }, ...lines.map(({ label, value }) => ({ label, value }))],
    }] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-teal-600 to-cyan-700 rounded-lg flex items-center justify-center">
          <TrendingUp className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="average-earnings" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div>
            {chips('purpose', tr('purpose'), PURPOSES, purpose, setPurpose, (p) => tr(`purposes.${p}`), 'grid-cols-2 [&>button:first-child]:col-span-2')}
            <p className="mt-2 text-xs text-gray-600">{tr(`purposeHints.${purpose}`)}</p>
          </div>

          {isWork && chips('entry', tr('entry'), ['rows', 'total'] as const, entry, setEntry, (e) => tr(`entries.${e}`), 'grid-cols-2')}

          {byTotal ? (
            <>
              {field('sum', tr('sum'), sum, setSum, tr('sumHint'))}
              <div className="grid grid-cols-2 gap-4 items-end">
                {field('sum-days', tr('sumDays'), sumDays, setSumDays)}
                {field('sum-hours', tr('sumHours'), sumHours, setSumHours)}
              </div>
            </>
          ) : (
            <>
              {purpose === 'any'
                ? chips('any-period', tr('anyPeriod'), ANY_PERIODS, anyPeriod, setAnyPeriod, (p) => monthsText(Number(p)), 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-2')
                : monthSelect('event', tr(`event.${purpose}`), EVENTS, event, setEvent, span)}

              <div>
                {field('pay', tr('pay'), pay, setPay, tr('payHint', { months: monthsText(months[0]) }))}
                {earlier.map((r, i) => (
                  <div key={i} className="mt-3 grid grid-cols-[1fr_5.5rem_2.75rem] gap-2 items-end">
                    {field(`pay-${i}`, tr('earlierPay'), r.pay, (v) => changeRow(i, 'pay', v))}
                    {field(`months-${i}`, tr('earlierMonths'), r.months, (v) => changeRow(i, 'months', v))}
                    <button type="button" onClick={() => setEarlier((list) => list.filter((_, j) => j !== i))}
                      aria-label={tr('removeRow', { n: i + 1 })}
                      className="h-[50px] flex items-center justify-center rounded-lg border border-gray-300 text-gray-700">
                      <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {earlier.length < MAX_ROWS && (
                  <button type="button" onClick={() => setEarlier((list) => [...list, { pay: list.length ? '0' : String(Math.round(toNumber(pay) * 0.8)), months: '2' }])}
                    className="mt-3 inline-flex items-center gap-1 min-h-[44px] text-sm font-medium text-teal-800">
                    <Plus className="w-4 h-4" aria-hidden="true" />{tr('addRow')}
                  </button>
                )}
                <p className="text-xs text-gray-600">{tr(isWork ? 'gapHintWork' : social ? 'gapHintSocial' : 'gapHintAny')}</p>
                {tooMany && <p className="mt-2 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">{tr('tooMany', { period: monthsText(period) })}</p>}
              </div>

              {isWork && hasOlderPay && (
                <label className="flex items-start gap-3 min-h-[44px] text-sm text-gray-800">
                  <input type="checkbox" checked={raised} onChange={(e) => setRaised(e.target.checked)} className="mt-0.5 w-5 h-5 accent-teal-700" />
                  <span>{tr('raised')}</span>
                </label>
              )}

              {isWork && (
                <details className="border border-gray-200 rounded-lg">
                  <summary className="cursor-pointer px-4 py-3 min-h-[44px] text-sm font-medium text-gray-900">{tr('bonusTitle')}</summary>
                  <div className="px-4 pb-4 space-y-4">
                    {field('bonus', tr('bonus'), bonus, setBonus)}
                    {monthSelect('bonus-month', tr('bonusMonth'), Array.from({ length: 12 }, (_, i) => event - 12 + i), bonusAt, setBonusMonth, tr('bonusHint'))}
                    {field('other', tr('other'), other, setOther, tr('otherHint'))}
                  </div>
                </details>
              )}
              {purpose === 'any' && field('any-other', tr('anyOther'), other, setOther)}
              {isWork && chips('week', tr('week'), ['5', '6'] as const, week, setWeek, (w) => tr(`weeks.${w}`), 'grid-cols-2')}
            </>
          )}
          {isWork && field('paid-days', tr('paidDays'), paidDays, setPaidDays, tr('paidDaysHint'))}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!(main > 0) ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr('emptyNote')}</p>
          ) : (
            <>
              <div className="bg-gradient-to-r from-teal-50 to-cyan-50 rounded-lg p-5 border border-teal-200">
                <div className="text-sm text-gray-700">{tr(`main.${purpose}`)}</div>
                <div className="text-3xl font-bold text-teal-800">{mainText}</div>
                <div className="text-sm text-gray-700 mt-1">{mainNote}</div>
              </div>

              <div className="divide-y divide-gray-100 text-sm">
                {lines.map((l) => (
                  <div key={l.label} className={`flex justify-between items-baseline gap-3 py-2 ${l.strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
                    <span className="min-w-0">{l.label}</span>
                    <span className="text-right whitespace-nowrap">{l.value}</span>
                  </div>
                ))}
              </div>

              {isWork && <p className="text-xs text-gray-600">{tr('workNote', { limit: tenge(SICK_LIMIT_MRP * mrpOf(event)) })}</p>}
              {social && (
                <p className="text-xs text-gray-600">
                  {tr(social.capped ? 'cappedNote' : 'baseNote', { cap: tenge(SO_CAP_MZP * mzpOf(event - 1)), min: tenge(mzpOf(event - 1)) })}
                </p>
              )}
              {social && <p className="text-xs text-gray-600">{tr(`netNote.${social.purpose}`)}</p>}

              <ul>
                {LINKS[purpose].map((id) => (
                  <li key={id}>
                    <LocalizedLink to={`/calculator/${id}/`} className="inline-flex items-center min-h-[44px] text-sm font-medium text-teal-800 underline">
                      {tr(`links.${id}`)}
                    </LocalizedLink>
                  </li>
                ))}
              </ul>

              {isWork && !byTotal && (
                <details className="border border-gray-200 rounded-lg">
                  <summary className="cursor-pointer px-4 py-3 min-h-[44px] text-sm font-medium text-gray-900">{tr('daysTitle')}</summary>
                  <table className="w-full text-sm mb-3">
                    <thead>
                      <tr className="border-b border-gray-200 text-gray-700">
                        <th scope="col" className="px-4 py-2 text-left font-medium">{tr('columns.month')}</th>
                        <th scope="col" className="py-2 text-right font-medium">{tr('columns.days')}</th>
                        <th scope="col" className="px-4 py-2 text-right font-medium">{tr('columns.hours')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...work.months].reverse().map((m) => {
                        const n = norm(m, weekNumber);
                        return (
                          <tr key={m} className="border-b border-gray-100 text-gray-800">
                            <th scope="row" className="px-4 py-1.5 text-left font-normal">{monthName(m)}</th>
                            <td className="py-1.5 text-right">{n.days}</td>
                            <td className="px-4 py-1.5 text-right">{n.hours}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </details>
              )}
            </>
          )}
        </div>
      </div>

      {main > 0 && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="average-earnings" />
        </div>
      )}

      <NextSteps calculatorId="average-earnings" />
      <PageGuide guide={averageEarningsGuide} />
      <LegalDisclaimer type="social" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="average-earnings" />
      <MethodologySection calculatorId="average-earnings" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('average-earnings')}
      />
      <EmbedWidget calculatorId="average-earnings" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="average-earnings" />
    </div>
  );
}
