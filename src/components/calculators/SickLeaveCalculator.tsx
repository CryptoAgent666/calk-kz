import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronDown, HeartPulse, Info } from 'lucide-react';
import LocalizedLink from '../LocalizedLink';
import SharePrintButtons from '../SharePrintButtons';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { PayDetails, PayFields, CHOICE, FIELD, Checkbox, FieldLabel, fieldBorder, usePayBasis } from '../ui/PayBasis';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { PageGuide } from '../ui/PageGuide';
import { sickLeaveGuide } from '../../data/guides/sick-leave';
import { TaxPieChart } from '../ui/ChartComponents';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { NextSteps } from '../ui/NextSteps';
import { NUMBER_LOCALE, formatFixed, formatMonthYear, formatShortDate, toUiLang } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';
import { CALENDAR_YEARS, parseIsoDate } from '../../utils/workingTime';
import { isKnownStart } from '../../utils/averageDay';
import { DEDUCTION_MRP } from '../../utils/vacationPay';
import {
  addDays, calendarDays, DEFAULT_FIRST, DEFAULT_LAST, lastDayError, MAX_SICK_WORK_DAYS, SICK_LIMIT_MRP, sickLimit, sickPay,
} from '../../utils/sickPay';
import { monthOf, yearOf, type Week } from '../../data/averageEarnings';
import { BUDGET_YEAR, MRP_BY_YEAR } from '../../data/budgetConstants';
import { getSources } from '../../data/calculatorSources';
import { NO_AD_INTENTS } from '../../utils/adIntents';

const LAST_CALENDAR_YEAR = CALENDAR_YEARS[CALENDAR_YEARS.length - 1];
/** Пока последний день не меняли, он идёт за первым: лист на неделю. */
const DEFAULT_LENGTH = calendarDays(DEFAULT_FIRST, DEFAULT_LAST);

const tenge = (n: number) => `${Math.round(n).toLocaleString(NUMBER_LOCALE)}\u00A0₸`;
const number = (n: number) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 1 });

export default function SickLeaveCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const kk = i18n.language === 'kk';
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`sick-leave.${key}`, options) as string;
  const pb = (key: string) => t(`common:payBasis.${key}`) as string;

  const [byDates, setByDates] = useState(true);
  const [first, setFirst] = useState(DEFAULT_FIRST);
  const [last, setLast] = useState(DEFAULT_LAST);
  const [lastTouched, setLastTouched] = useState(false);
  const [days, setDays] = useState('5');
  const [atWork, setAtWork] = useState(false);
  const [week, setWeek] = useState<Week>(5);
  const [deduction, setDeduction] = useState(false);

  const knownFirst = isKnownStart(first) ? first : null;
  // Год набирают по цифре: «0202» — ещё не ошибка
  const typing = (date: string) => Number(date.slice(0, 4)) < 1000;
  const firstInvalid = !knownFirst && !typing(first);
  const lastReady = !typing(last) && parseIsoDate(last) !== null;
  const lastError = knownFirst && lastReady ? lastDayError(knownFirst, last) : null;
  const dayCount = Number(days);
  const daysInvalid = days !== '' && (dayCount < 1 || dayCount > MAX_SICK_WORK_DAYS);

  const changeFirst = (date: string) => {
    setFirst(date);
    if (!lastTouched && isKnownStart(date)) setLast(addDays(date, DEFAULT_LENGTH - 1));
  };
  const changeLast = (date: string) => {
    setLast(date);
    setLastTouched(true);
  };

  const start = byDates ? knownFirst : null;
  const form = usePayBasis({ start, week, initialPay: '300000' });
  const { mode, pay, sum, basis } = form;
  const ready = byDates ? Boolean(knownFirst) && lastReady && !lastError : dayCount >= 1 && !daysInvalid;

  // Расчёт СИНХРОННЫЙ: пререндер сохраняет страницу уже с числами, и первый клиентский рендер обязан дать те же.
  const result = useMemo(() => (basis && ready ? sickPay({
    basis, period: byDates ? { first, last } : null, workDays: dayCount, week, limited: !atWork, deduction,
  }) : null), [basis, ready, byDates, first, last, dayCount, week, atWork, deduction]);
  const paid = result && result.paidDays > 0 ? result : null;

  const workDaysText = (n: number) => {
    const word = kk ? 'жұмыс күні' : pluralizeRu(n, 'рабочий день', 'рабочих дня', 'рабочих дней');
    return `${number(n)}\u00A0${word.replace(' ', '\u00A0')}`;
  };
  const monthName = (year: number, month: number) => formatMonthYear(new Date(year, month - 1, 1), lang);
  const indexName = (index: number) => monthName(yearOf(index), monthOf(index) + 1);
  const futureYear = paid?.months.find((m) => m.year > LAST_CALENDAR_YEAR)?.year;
  const periodError = firstInvalid ? tr('startError', { from: CALENDAR_YEARS[0], to: LAST_CALENDAR_YEAR })
    : lastError ? tr(`${lastError}Error`) : '';

  interface Line { label: string; value: string; strong?: boolean }
  const baseLines: Line[] = paid ? [
    ...(paid.baseMonths && mode === 'month' ? [{ label: pb('basePeriod'), value: [...new Set(paid.baseMonths)].map(indexName).join(' – ') }] : []),
    { label: pb('earned'), value: tenge(paid.earned) },
    ...(paid.raisedBy > 0 ? [{ label: pb('raisedBy'), value: tenge(paid.raisedBy) }] : []),
    { label: pb('baseDays'), value: number(paid.baseDays) },
    { label: tr('averageDailyIncome'), value: `${formatFixed(paid.daily, 2)}\u00A0₸` },
    { label: tr('paidDays'), value: number(paid.paidDays) },
    ...(paid.cut ? [{ label: tr('uncapped'), value: tenge(paid.uncapped) }] : []),
    { label: tr('gross'), value: tenge(paid.gross), strong: true },
  ] : [];
  const taxLines: Line[] = paid ? [
    { label: `${tr('opv')} (10%)`, value: tenge(paid.opv) },
    { label: `${tr('vosms')} (2%)`, value: tenge(paid.vosms) },
    ...(paid.deduction > 0 ? [{ label: tr('standardDeduction', { n: DEDUCTION_MRP }), value: `−${tenge(paid.deduction)}` }] : []),
    { label: tr('taxable'), value: tenge(paid.taxable) },
    { label: `${tr('ipn')} (10%)`, value: tenge(paid.ipn) },
    { label: tr('withheld'), value: tenge(paid.withheld), strong: true },
    { label: tr('net'), value: tenge(paid.net), strong: true },
  ] : [];
  const inputLines: Line[] = [
    mode === 'month' ? { label: pb('pay'), value: tenge(Number(pay)) } : { label: pb('sum'), value: tenge(Number(sum)) },
    ...(byDates ? [{ label: tr('first'), value: start ? formatShortDate(start) : '' }, { label: tr('last'), value: lastReady ? formatShortDate(last) : '' }] : []),
    { label: tr('cause'), value: tr(atWork ? 'causes.work' : 'causes.ordinary') },
    { label: tr('week'), value: tr(`weeks.${week}`) },
  ];

  const renderLines = (lines: Line[]) => (
    <div className="divide-y divide-gray-100 text-sm">
      {lines.map(({ label, value, strong }) => (
        <div key={label} className={`flex flex-wrap items-baseline justify-between gap-x-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
          <span className="min-w-0">{label}</span>
          <span className="ml-auto text-right text-gray-900">{value}</span>
        </div>
      ))}
    </div>
  );
  const asText = (lines: Line[]) => lines.map(({ label, value }) => `${label}: ${value}`).join('\n');

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-red-500 to-pink-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <HeartPulse className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      {/* Форма и ответ — сразу под заголовком, краткий ответ и нормы ниже. На телефоне карточки идут подряд,
          на компьютере ответ стоит справа на обе строки. */}
      <div className="grid gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <div className={`${NO_AD_INTENTS} rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6`}>
          <h2 className="sr-only">{tr('inputData')}</h2>

          <PayFields form={form} />

          {byDates ? (
            <div className="mt-4 grid items-end gap-3 min-[360px]:grid-cols-2">
              <div>
                <FieldLabel htmlFor="sickFirst">{tr('first')}</FieldLabel>
                <input id="sickFirst" type="date" value={first} min={`${CALENDAR_YEARS[0]}-01-01`} max={`${LAST_CALENDAR_YEAR}-12-31`} aria-invalid={firstInvalid || undefined}
                  onChange={(e) => changeFirst(e.target.value)} className={`${FIELD} ${fieldBorder(firstInvalid)}`} />
              </div>
              <div>
                <FieldLabel htmlFor="sickLast">{tr('last')}</FieldLabel>
                <input id="sickLast" type="date" value={last} min={knownFirst ?? undefined} max={`${LAST_CALENDAR_YEAR + 1}-12-31`} aria-invalid={lastError ? true : undefined}
                  onChange={(e) => changeLast(e.target.value)} className={`${FIELD} ${fieldBorder(lastError !== null)}`} />
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <FieldLabel htmlFor="sickDays">{tr('workDays')}</FieldLabel>
              <input id="sickDays" type="text" inputMode="numeric" autoComplete="off" value={days} aria-invalid={daysInvalid || undefined}
                onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 3))} className={`${FIELD} ${fieldBorder(daysInvalid)} text-lg font-semibold`} />
            </div>
          )}
          <div className="mt-1 flex min-h-[44px] items-center justify-between gap-3 text-xs">
            <p className={periodError || (!byDates && daysInvalid) ? 'text-red-700' : 'text-gray-600'}>
              {byDates ? periodError || (result && lastReady ? tr('dayCount', { work: result.paidDays, total: calendarDays(first, last) }) : '')
                : daysInvalid ? tr('daysError', { max: MAX_SICK_WORK_DAYS }) : tr('daysHint', { year: BUDGET_YEAR })}
            </p>
            <button type="button" onClick={() => setByDates(!byDates)} className="min-h-[44px] flex-shrink-0 text-right font-medium text-emerald-800 underline">
              {tr(byDates ? 'enterDays' : 'enterDates')}
            </button>
          </div>

          <details className="group mt-2 border-t border-gray-200">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 pt-2 text-sm [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-medium text-gray-900">{tr('more')}</span>
                <span className="block text-xs text-gray-600">{tr('moreHint')}</span>
              </span>
              <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-4 pt-4">
              <div role="group" aria-labelledby="sickCause">
                <div id="sickCause" className="mb-1.5 text-sm font-medium text-gray-700">{tr('cause')}</div>
                <div className="grid gap-2 min-[375px]:grid-cols-2">
                  {[false, true].map((v) => (
                    <button key={String(v)} type="button" aria-pressed={atWork === v} onClick={() => setAtWork(v)} className={CHOICE(atWork === v)}>{tr(v ? 'causes.work' : 'causes.ordinary')}</button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-gray-600">{tr(atWork ? 'causeWorkHint' : 'causeHint', { n: SICK_LIMIT_MRP })}</p>
              </div>

              <PayDetails form={form} noDateHint={tr('monthsNoDate')} underMonth />

              <div role="group" aria-labelledby="sickWeek">
                <div id="sickWeek" className="mb-1.5 text-sm font-medium text-gray-700">{tr('week')}</div>
                <div className="grid grid-cols-2 gap-2">
                  {([5, 6] as const).map((w) => (
                    <button key={w} type="button" aria-pressed={week === w} onClick={() => setWeek(w)} className={CHOICE(week === w)}>{tr(`weeks.${w}`)}</button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-gray-600">{tr('shiftHint')}</p>
              </div>

              <Checkbox id="sickDeduction" label={tr('deduction', { n: DEDUCTION_MRP })} checked={deduction} onChange={setDeduction} hint={tr('deductionHint')} />

              <LocalizedLink to="/calculator/average-earnings/" className="inline-flex min-h-[44px] items-center text-sm font-medium text-emerald-800 underline">
                {tr('averageLink')}
              </LocalizedLink>
            </div>
          </details>
        </div>

        <div className="space-y-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className={`${NO_AD_INTENTS} rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6`}>
            <h2 className="mb-3 text-lg font-semibold text-gray-900">{tr('resultTitle')}</h2>
            {paid ? (
              <div className="space-y-4">
                <div id="sickResult" className="rounded-lg bg-gradient-to-r from-emerald-50 to-teal-50 p-4">
                  <div className="text-sm text-gray-700">{tr('net')}</div>
                  <div className={`font-bold text-emerald-800 ${paid.net < 1e9 ? 'text-3xl' : 'text-2xl'}`}>{tenge(paid.net)}</div>
                  <div className="mt-3 space-y-1.5 border-t border-emerald-200 pt-3 text-sm">
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <span className="text-gray-700">{tr('gross')}</span>
                      <span className="ml-auto font-semibold text-gray-900">{tenge(paid.gross)}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <span className="text-gray-700">{tr('withheld')}</span>
                      <span className="ml-auto font-semibold text-gray-900">−{tenge(paid.withheld)}</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-gray-700">{formatFixed(paid.daily, 2)}{'\u00A0₸ × '}{workDaysText(paid.paidDays)}</p>
                </div>

                {paid.cut && (
                  <p id="sickCut" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    {tr('cutNote', { n: SICK_LIMIT_MRP, sum: tenge(paid.uncapped) })}
                  </p>
                )}

                {paid.months.length > 1 && (
                  <div id="sickMonths" className="rounded-lg border border-gray-200 p-4 text-sm">
                    <h3 className="mb-1 font-medium text-gray-900">{tr('byMonths')}</h3>
                    <ul className="divide-y divide-gray-100">
                      {paid.months.map((m) => (
                        <li key={`${m.year}-${m.month}`} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                          <span className="text-gray-700">{monthName(m.year, m.month)}, {workDaysText(m.days)}</span>
                          <span className="ml-auto font-semibold text-gray-900">{tenge(m.amount)}{m.cut && <span className="font-normal text-amber-800"> ({tr('cutShort')})</span>}</span>
                        </li>
                      ))}
                    </ul>
                    {futureYear && <p className="mt-2 text-xs text-gray-600">{tr('futureYear', { year: futureYear, known: BUDGET_YEAR })}</p>}
                  </div>
                )}
              </div>
            ) : (
              <p className="py-8 text-center text-gray-600">{tr(result ? 'noWorkDays' : 'fillDataPrompt')}</p>
            )}
          </div>

          {paid && (
            <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
              <h3 className="mb-2 text-lg font-semibold text-gray-900">{tr('detailedCalculation')}</h3>
              {renderLines(baseLines)}
              <div className="mt-4 text-sm font-medium text-gray-700">{tr('withheld')}</div>
              {renderLines(taxLines)}
              <SharePrintButtons
                className="mt-4"
                title={tr('shareTitle')}
                description={`${tr('net')}: ${tenge(paid.net)}`}
                results={`${asText(inputLines)}\n\n${asText([...baseLines, ...taxLines])}`}
              />
            </div>
          )}

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-start space-x-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-700" />
              <div className="text-sm text-amber-900">
                <p className="mb-1 font-semibold">{tr('payTitle')}</p>
                <p>{tr('payInfo')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50 p-4 lg:self-start">
          <h3 className="mb-2 text-sm font-medium text-emerald-900">{tr('limitTitle')}</h3>
          <div className="space-y-1 text-xs text-emerald-800">
            {CALENDAR_YEARS.map((year) => (
              <div key={year}>• {tr('limitForYear', { year, n: SICK_LIMIT_MRP, mrp: MRP_BY_YEAR[year].toLocaleString(NUMBER_LOCALE), limit: tenge(sickLimit(year)) })}</div>
            ))}
          </div>
        </div>
      </div>

      <NextSteps calculatorId="sick-leave" />

      <div className="mt-8">
        <QuickAnswer calculatorId="sick-leave" />
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
          <Info className="w-5 h-5 mr-2 text-blue-600" />
          {tr('referenceInformation')}
        </h2>

        <div className="space-y-4 text-sm text-gray-700">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <h3 className="font-semibold text-green-900 mb-2">{tr('whoPaysSickLeave')}</h3>
            <p className="text-green-800">{tr('employerPaysInfo')}</p>
          </div>

          <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
            <h3 className="font-semibold text-teal-900 mb-2">{tr('specialCases')}</h3>
            <p className="text-teal-800">{tr('specialCasesInfo')}</p>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h3 className="font-semibold text-yellow-900 mb-2">{tr('electronicSickLeave')}</h3>
            <p className="text-yellow-800">{tr('electronicSickLeaveInfo')}</p>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <PageGuide guide={sickLeaveGuide} />
      <CalculatorExamples calculatorId="sick-leave" />
      <MethodologySection calculatorId="sick-leave" />
      <FAQSection
        items={['1', '2', '3', '4', '6', '7', '8', '5'].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('sick-leave')}
      />

      {paid && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: tr('onHand'), value: paid.net },
              { name: tr('opv'), value: paid.opv },
              { name: tr('ipn'), value: paid.ipn },
              { name: tr('vosms'), value: paid.vosms },
            ].filter((item) => item.value > 0)}
            title={tr('chartTitle')}
          />
        </div>
      )}

      {paid && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('exportReportTitle'),
              subtitle: `${tr('net')}: ${tenge(paid.net)}`,
              sections: [
                { title: tr('inputData'), data: inputLines.map(({ label, value }) => ({ label, value })) },
                { title: tr('detailedCalculation'), data: [...baseLines, ...taxLines].map(({ label, value }) => ({ label, value })) },
              ],
              footer: tr('exportFooter'),
            }}
            filename="sick-leave-calculation"
          />
        </div>
      )}

      {/* Виджет для встраивания */}
      <LegalDisclaimer type="social" />
      <ExpertBlock />
      <EmbedWidget
        calculatorId="sick-leave"
        calculatorTitle={tr('title')}
      />
      <LastUpdated calculatorId="sick-leave" />
    </div>
  );
}
