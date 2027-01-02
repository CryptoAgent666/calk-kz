import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarDays, ChevronDown, Info, Palmtree } from 'lucide-react';
import LocalizedLink from '../LocalizedLink';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { MoneyInput } from '../ui/MoneyInput';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { TaxPieChart } from '../ui/ChartComponents';
import { NUMBER_LOCALE, formatFixed, formatLongDate, formatMonthYear, formatShortDate, toUiLang } from '../../utils/localeFormat';
import { pluralizeRu, unitWord } from '../../utils/pluralize';
import { CALENDAR_YEARS } from '../../utils/workingTime';
import {
  DEDUCTION_MRP, isKnownStart, MAX_PAY, MAX_PERIOD_DAYS, MAX_VACATION_DAYS, OPV_CAP_MZP, periodWorkDays, VOSMS_CAP_MZP, vacationPay,
} from '../../utils/vacationPay';
import { monthOf, yearOf, type Week } from '../../data/averageEarnings';
import { MRP, MZP, BUDGET_YEAR } from '../../data/budgetConstants';
import { getSources } from '../../data/calculatorSources';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { vacationPayGuide } from '../../data/guides/vacation-pay';

const LAST_CALENDAR_YEAR = CALENDAR_YEARS[CALENDAR_YEARS.length - 1];
const FULL_YEAR = 12;

const FIELD = 'h-[54px] w-full min-w-0 rounded-lg border bg-white px-3 text-base text-gray-900 focus:border-transparent focus:outline-none focus:ring-2';
const border = (invalid: boolean) => (invalid ? 'border-red-300 bg-red-50 focus:ring-red-500' : 'border-gray-300 focus:ring-emerald-600');
const choice = (active: boolean) => `min-h-[48px] rounded-lg border-2 px-2 py-1.5 text-sm font-medium leading-tight transition-colors ${
  active ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50'
}`;

const digits = (text: string, max: number) => text.replace(/\D/g, '').slice(0, max);
const tenge = (n: number) => `${Math.round(n).toLocaleString(NUMBER_LOCALE)}\u00A0₸`;
const number = (n: number) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 1 });

export default function VacationPayCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const kk = i18n.language === 'kk';
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`vacation-pay.${key}`, options) as string;
  const mrp = kk ? 'АЕК' : 'МРП';
  const mzp = kk ? 'ЕТЖ' : 'МЗП';

  const [mode, setMode] = useState<'month' | 'total'>('month');
  const [pay, setPay] = useState('250000');
  // null — поле ещё не трогали: показываем сумму и дни, которые следуют из зарплаты в месяц
  const [typedSum, setTypedSum] = useState<string | null>(null);
  const [typedSumDays, setTypedSumDays] = useState<string | null>(null);
  const [days, setDays] = useState('24');
  const [startText, setStartText] = useState('');

  const [months, setMonths] = useState(FULL_YEAR);
  const [changed, setChanged] = useState(false);
  const [earlierPay, setEarlierPay] = useState('');
  const [earlierMonths, setEarlierMonths] = useState(6);
  const [raised, setRaised] = useState(true);
  const [before, setBefore] = useState('');
  const [rateFrom, setRateFrom] = useState('');
  const [rateTo, setRateTo] = useState('');
  const [week, setWeek] = useState<Week>(5);
  const [resident, setResident] = useState(true);
  const [deduction, setDeduction] = useState(true);

  const start = isKnownStart(startText) ? startText : null;
  // Год набирают по цифре: «0202» — ещё не ошибка
  const startInvalid = !start && Number(startText.slice(0, 4)) >= 1000;
  const dayCount = Number(days);
  const daysInvalid = days !== '' && (dayCount < 1 || dayCount > MAX_VACATION_DAYS);

  const sum = typedSum ?? String(Math.round(Number(pay) * FULL_YEAR) || '');
  const sumDays = typedSumDays ?? String(Math.round(periodWorkDays(start, FULL_YEAR, week)));
  const sumDaysInvalid = Number(sumDays) > MAX_PERIOD_DAYS;
  const base = Number(mode === 'month' ? pay : sum);
  const tooLarge = base > MAX_PAY;
  const oldMonths = Math.min(earlierMonths, months);

  // Расчёт СИНХРОННЫЙ: пререндер сохраняет страницу уже с числами, и первый клиентский рендер обязан дать те же.
  const result = useMemo(() => {
    if (tooLarge || daysInvalid || (mode === 'total' && sumDaysInvalid)) return null;
    return vacationPay({
      basis: mode === 'month'
        ? { kind: 'month', pay: Number(pay), months, earlier: changed ? { pay: Number(earlierPay), months: oldMonths, raised } : undefined }
        : { kind: 'total', sum: Number(sum), days: Number(sumDays), raise: changed ? { before: Number(before), from: Number(rateFrom), to: Number(rateTo) } : undefined },
      days: dayCount, start, week, resident, deduction,
    });
  }, [tooLarge, daysInvalid, sumDaysInvalid, mode, pay, months, changed, earlierPay, oldMonths, raised, sum, sumDays, before, rateFrom, rateTo, dayCount, start, week, resident, deduction]);

  const monthsText = (n: number) => `${n}\u00A0${unitWord(lang, n, 'month', 'ай')}`;
  const daysText = (n: number) => `${n}\u00A0${unitWord(lang, n, 'day', 'күнге')}`;
  const workDaysText = (n: number) => {
    const shown = Math.round(n * 10) / 10;
    const word = kk ? 'жұмыс күні' : shown % 1 ? 'рабочего дня' : pluralizeRu(shown, 'рабочий день', 'рабочих дня', 'рабочих дней');
    return `${number(shown)}\u00A0${word.replace(' ', '\u00A0')}`;
  };
  const monthName = (index: number) => formatMonthYear(new Date(yearOf(index), monthOf(index), 1), lang);

  const period = result?.period;
  const lastYear = period ? Number(period.last.slice(0, 4)) : 0;

  interface Line { label: string; value: string; strong?: boolean }
  const baseLines: Line[] = result ? [
    ...(result.baseMonths && mode === 'month' ? [{ label: tr('basePeriod'), value: result.baseMonths.map(monthName).join(' – ') }] : []),
    { label: tr('earned'), value: tenge(result.earned) },
    ...(result.raisedBy > 0 ? [{ label: tr('raisedBy'), value: tenge(result.raisedBy) }] : []),
    { label: tr('baseDays'), value: number(result.baseDays) },
    { label: tr('averageDailyPay'), value: `${formatFixed(result.daily, 2)}\u00A0₸` },
    { label: tr('paidWorkingDays') + (period ? '' : ` ${tr('approx')}`), value: number(result.paidDays) },
    { label: tr('grossVacationPay'), value: tenge(result.gross), strong: true },
  ] : [];
  const taxLines: Line[] = result ? [
    { label: `${tr('opv')} (10%)`, value: tenge(result.opv) },
    { label: `${tr('vosms')} (2%)`, value: tenge(result.vosms) },
    ...(result.deduction > 0 ? [{ label: tr('standardDeduction'), value: `−${tenge(result.deduction)}` }] : []),
    { label: tr('taxableIncome'), value: tenge(result.taxable) },
    { label: `${tr('ipn')} (10%)`, value: tenge(result.ipn) },
    { label: tr('totalDeductions'), value: tenge(result.withheld), strong: true },
    { label: tr('netVacationPay'), value: tenge(result.net), strong: true },
  ] : [];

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

  const checkbox = (id: string, label: string, checked: boolean, set: (v: boolean) => void, hint?: string) => (
    <div>
      <label htmlFor={id} className="flex min-h-[44px] items-center gap-3 text-sm text-gray-800">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)} className="h-5 w-5 flex-shrink-0 rounded border-gray-300 accent-emerald-700" />
        <span>{label}</span>
      </label>
      {hint && <p className="pl-8 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-gray-700">{text}</label>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Palmtree className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      {/* Форма и ответ — сразу под заголовком, краткий ответ и нормы ниже. На телефоне карточки идут подряд,
          на компьютере ответ стоит справа на обе строки. */}
      <div className="grid gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="sr-only">{tr('parameters')}</h2>

          <div className="grid grid-cols-2 gap-2">
            {(['month', 'total'] as const).map((id) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={choice(mode === id)}>{tr(`modes.${id}`)}</button>
            ))}
          </div>

          <div className="mt-4">
            {mode === 'month' ? (
              <>
                {label('monthlyIncome', tr('pay'))}
                <MoneyInput id="monthlyIncome" value={pay} onChange={setPay} invalid={tooLarge} placeholder={tr('monthlyIncomePlaceholder')} />
                {/* Ползунок только с планшета: на телефоне он отодвигал ответ ниже */}
                <div className="mt-5 hidden sm:block">
                  <RangeSlider
                    ariaLabel={tr('pay')}
                    value={Number(pay) || 0}
                    onChange={(val) => setPay(String(val))}
                    min={100000}
                    max={3000000}
                    step={10000}
                    showValue={false}
                    formatValue={(v) => `${v.toLocaleString(NUMBER_LOCALE)}\u00A0₸`}
                    color="#10b981"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-[1fr_6.5rem] items-end gap-3">
                  <div>
                    {label('vacationSum', tr('sum'))}
                    <MoneyInput compact id="vacationSum" value={sum} onChange={setTypedSum} invalid={tooLarge} placeholder="0" />
                  </div>
                  <div>
                    {label('vacationSumDays', tr('sumDays'))}
                    <input id="vacationSumDays" type="text" inputMode="numeric" autoComplete="off" value={sumDays} aria-invalid={sumDaysInvalid || undefined}
                      onChange={(e) => setTypedSumDays(digits(e.target.value, 3))} className={`${FIELD} ${border(sumDaysInvalid)} text-lg font-semibold`} />
                  </div>
                </div>
                <p className={`mt-1.5 text-xs ${sumDaysInvalid ? 'text-red-700' : 'text-gray-600'}`}>
                  {sumDaysInvalid ? tr('sumDaysError', { max: MAX_PERIOD_DAYS }) : tr('sumHint')}
                </p>
              </>
            )}
            {tooLarge && <p role="alert" className="mt-1.5 text-sm text-red-700">{tr('tooLarge')}</p>}
          </div>

          <div className="mt-4 grid grid-cols-[2fr_3fr] items-end gap-3">
            <div>
              {label('vacationDays', tr('vacationDays'))}
              <input id="vacationDays" type="text" inputMode="numeric" autoComplete="off" value={days} aria-invalid={daysInvalid || undefined}
                onChange={(e) => setDays(digits(e.target.value, 3))} className={`${FIELD} ${border(daysInvalid)} text-lg font-semibold`} />
            </div>
            <div>
              {label('vacationStart', tr('vacationStart'))}
              <input id="vacationStart" type="date" value={startText} min={`${CALENDAR_YEARS[0]}-01-01`} max={`${LAST_CALENDAR_YEAR}-12-31`} aria-invalid={startInvalid || undefined}
                onChange={(e) => setStartText(e.target.value)} className={`${FIELD} ${border(startInvalid)}`} />
            </div>
          </div>
          {/* Место под подсказку занято всегда: ответ под подсказкой не прыгает, когда она сменяется ошибкой */}
          <p className={`mt-1.5 min-h-[3rem] text-xs min-[360px]:min-h-[2rem] ${daysInvalid || startInvalid ? 'text-red-700' : 'text-gray-600'}`}>
            {daysInvalid ? tr('daysError', { max: MAX_VACATION_DAYS })
              : startInvalid ? tr('startError', { from: CALENDAR_YEARS[0], to: LAST_CALENDAR_YEAR })
                : tr('daysHint')}
          </p>

          <details className="group mt-2 border-t border-gray-200">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 pt-2 text-sm [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-medium text-gray-900">{tr('more')}</span>
                <span className="block text-xs text-gray-600">{tr('moreHint')}</span>
              </span>
              <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-4 pt-4">
              {mode === 'month' && (
                <div>
                  {label('workMonths', tr('workMonths'))}
                  <select id="workMonths" value={months} onChange={(e) => setMonths(Number(e.target.value))} className={`${FIELD} ${border(false)}`}>
                    {Array.from({ length: FULL_YEAR }, (_, i) => FULL_YEAR - i).map((n) => (
                      <option key={n} value={n}>{n === FULL_YEAR ? tr('fullYear') : monthsText(n)}</option>
                    ))}
                  </select>
                  {months < FULL_YEAR && !start && <p className="mt-1.5 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{tr('monthsNoDate')}</p>}
                </div>
              )}

              <div>
                {checkbox('payChanged', tr(mode === 'month' ? 'changed' : 'changedTotal'), changed, setChanged)}
                {changed && mode === 'month' && (
                  <div className="mt-2 space-y-3">
                    <div className="grid grid-cols-[3fr_2fr] items-end gap-3">
                      <div>
                        {label('earlierPay', tr('earlierPay'))}
                        <MoneyInput compact id="earlierPay" value={earlierPay} onChange={setEarlierPay} placeholder="0" />
                      </div>
                      <div>
                        {label('earlierMonths', tr('earlierMonths'))}
                        <select id="earlierMonths" value={oldMonths} onChange={(e) => setEarlierMonths(Number(e.target.value))} className={`${FIELD} ${border(false)}`}>
                          {Array.from({ length: months }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{monthsText(n)}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[true, false].map((v) => (
                        <button key={String(v)} type="button" aria-pressed={raised === v} onClick={() => setRaised(v)} className={choice(raised === v)}>{tr(v ? 'reasonRaise' : 'reasonOther')}</button>
                      ))}
                    </div>
                    <p className="text-xs text-gray-600">{tr(raised ? 'raiseHint' : 'otherHint')}</p>
                  </div>
                )}
                {changed && mode === 'total' && (
                  <div className="mt-2 space-y-3">
                    <div>
                      {label('sumBefore', tr('sumBefore'))}
                      <MoneyInput id="sumBefore" value={before} onChange={setBefore} placeholder="0" />
                    </div>
                    <div className="grid grid-cols-2 items-end gap-3">
                      <div>
                        {label('rateFrom', tr('rateFrom'))}
                        <MoneyInput compact id="rateFrom" value={rateFrom} onChange={setRateFrom} placeholder="0" />
                      </div>
                      <div>
                        {label('rateTo', tr('rateTo'))}
                        <MoneyInput compact id="rateTo" value={rateTo} onChange={setRateTo} placeholder="0" />
                      </div>
                    </div>
                    <p className="text-xs text-gray-600">{tr('raiseTotalHint')}</p>
                  </div>
                )}
              </div>

              <div role="group" aria-labelledby="vacationWeek">
                <div id="vacationWeek" className="mb-1.5 text-sm font-medium text-gray-700">{tr('week')}</div>
                <div className="grid grid-cols-2 gap-2">
                  {([5, 6] as const).map((w) => (
                    <button key={w} type="button" aria-pressed={week === w} onClick={() => setWeek(w)} className={choice(week === w)}>{tr(`weeks.${w}`)}</button>
                  ))}
                </div>
              </div>

              <div>
                {checkbox('isResident', tr('isResident'), resident, setResident)}
                {resident && checkbox('deduction', tr('deduction', { n: DEDUCTION_MRP }), deduction, setDeduction, tr('deductionHint'))}
              </div>

              <LocalizedLink to="/calculator/average-earnings/" className="inline-flex min-h-[44px] items-center text-sm font-medium text-emerald-800 underline">
                {tr('averageLink')}
              </LocalizedLink>
            </div>
          </details>
        </div>

        <div className="space-y-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-gray-900">{tr('resultTitle')}</h2>
            {result ? (
              <div className="space-y-4">
                <div id="vacationResult" className="rounded-lg bg-gradient-to-r from-emerald-50 to-teal-50 p-4">
                  <div className="text-sm text-gray-700">{tr('netVacationPay')}</div>
                  <div className={`font-bold text-emerald-800 ${result.net < 1e9 ? 'text-3xl' : 'text-2xl'}`}>{tenge(result.net)}</div>
                  <div className="mt-3 space-y-1.5 border-t border-emerald-200 pt-3 text-sm">
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <span className="text-gray-700">{tr('grossVacationPay')}</span>
                      <span className="ml-auto font-semibold text-gray-900">{tenge(result.gross)}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <span className="text-gray-700">{tr('totalDeductions')}</span>
                      <span className="ml-auto font-semibold text-gray-900">−{tenge(result.withheld)}</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-gray-700">{formatFixed(result.daily, 2)}{'\u00A0₸ × '}{workDaysText(result.paidDays)}{period ? '' : ` ${tr('approx')}`}</p>
                </div>

                {period ? (
                  <div id="vacationDates" className="rounded-lg border border-gray-200 p-4 text-sm">
                    <div className="flex flex-wrap justify-between gap-x-3">
                      <span className="text-gray-700">{tr('lastDay')}</span>
                      <span className="ml-auto font-semibold text-gray-900">{formatLongDate(period.last, lang)}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap justify-between gap-x-3">
                      <span className="text-gray-700">{tr('backDay')}</span>
                      <span className="ml-auto font-semibold text-gray-900">{formatLongDate(period.back, lang)}</span>
                    </div>
                    {period.holidays.length > 0 && (
                      <p className="mt-2 text-xs text-gray-600">{tr('extended', { days: daysText(period.holidays.length), dates: period.holidays.map(formatShortDate).join(', ') })}</p>
                    )}
                    {lastYear > LAST_CALENDAR_YEAR && <p className="mt-2 text-xs text-gray-600">{tr('futureYear', { year: lastYear })}</p>}
                  </div>
                ) : (
                  <p className="flex items-start gap-2 text-sm text-gray-700">
                    <CalendarDays className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>{tr('noDate')}</span>
                  </p>
                )}
              </div>
            ) : (
              <p className="py-8 text-center text-gray-600">{tr('fillDataPrompt')}</p>
            )}
          </div>

          {result && (
            <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
              <h3 className="mb-2 text-lg font-semibold text-gray-900">{tr('detailedBreakdown')}</h3>
              {renderLines(baseLines)}
              <div className="mt-4 text-sm font-medium text-gray-700">{tr('deductions')}</div>
              {renderLines(taxLines)}
            </div>
          )}

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-start space-x-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-700" />
              <div className="text-sm text-amber-900">
                <p className="mb-1 font-semibold">{tr('paymentDeadlineTitle')}</p>
                <p>{tr('paymentDeadlineInfo')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50 p-4 lg:self-start">
          <h3 className="mb-2 text-sm font-medium text-emerald-900">{tr('currentRates')}</h3>
          <div className="space-y-1 text-xs text-emerald-800">
            <div>• {tr('opvRate')}: 10% ({tr('maxBase')} {OPV_CAP_MZP} {mzp})</div>
            <div>• {tr('vosmsRate')}: 2% ({tr('maxBase')} {VOSMS_CAP_MZP} {mzp})</div>
            <div>• {tr('ipnRate')}: 10%</div>
            <div>• {tr('standardDeductionInfo')}: {DEDUCTION_MRP} {mrp} ({tenge(DEDUCTION_MRP * MRP)})</div>
            <div>• {mrp} {BUDGET_YEAR}: {tenge(MRP)}</div>
            <div>• {mzp} {BUDGET_YEAR}: {tenge(MZP)}</div>
          </div>
        </div>
      </div>

      <NextSteps calculatorId="vacation-pay" />

      <div className="mt-8">
        <QuickAnswer calculatorId="vacation-pay" />
      </div>

      {/* Legislative info section */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
          <Info className="w-5 h-5 mr-2 text-emerald-600" />
          {t('vacation-pay.legislativeInfo')}
        </h2>

        <div className="space-y-4 text-sm text-gray-700">
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
            <h3 className="font-semibold text-emerald-900 mb-2">{t('vacation-pay.calculationMethod')}</h3>
            <ul className="space-y-1 text-emerald-800">
              <li>• {t('vacation-pay.methodStep1')}</li>
              <li>• {t('vacation-pay.methodStep2')}</li>
              <li>• {t('vacation-pay.methodStep3')}</li>
            </ul>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-2">{t('vacation-pay.standardVacation')}</h3>
            <p className="text-blue-800">{t('vacation-pay.standardVacationInfo')}</p>
          </div>

          <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
            <h3 className="font-semibold text-teal-900 mb-2">{t('vacation-pay.extendedVacation')}</h3>
            <p className="text-teal-800">{t('vacation-pay.extendedVacationInfo')}</p>
          </div>
        </div>
      </div>

      {result && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: t('vacation-pay.chart.net'), value: result.net },
              { name: t('vacation-pay.chart.opv'), value: result.opv },
              { name: t('vacation-pay.chart.ipn'), value: result.ipn },
              { name: t('vacation-pay.chart.vosms'), value: result.vosms },
            ].filter(item => item.value > 0)}
            title={t('vacation-pay.chart.title')}
          />
        </div>
      )}

      {result && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('vacation-pay.export.title'),
              subtitle: `${tenge(result.net)} ${t('vacation-pay.export.netLabel')}`,
              sections: [
                {
                  title: t('vacation-pay.export.inputSection'),
                  data: [
                    mode === 'month'
                      ? { label: tr('pay'), value: tenge(Number(pay)) }
                      : { label: tr('sum'), value: tenge(Number(sum)) },
                    { label: tr('vacationDays'), value: days },
                    ...(period && start ? [
                      { label: tr('vacationStart'), value: formatShortDate(start) },
                      { label: tr('lastDay'), value: formatShortDate(period.last) },
                      { label: tr('backDay'), value: formatShortDate(period.back) },
                    ] : []),
                    { label: tr('week'), value: tr(`weeks.${week}`) },
                  ]
                },
                {
                  title: t('vacation-pay.export.resultSection'),
                  data: [...baseLines, ...taxLines].map(({ label: name, value }) => ({ label: name, value })),
                }
              ],
              footer: t('vacation-pay.export.footer')
            }}
            filename="vacation-pay-calculation"
          />
        </div>
      )}

      {/* FAQ Section */}
      <PageGuide guide={vacationPayGuide} />
      <CalculatorExamples calculatorId="vacation-pay" />
      <MethodologySection calculatorId="vacation-pay" />
      <FAQSection
        items={[
          { question: t('vacation-pay.faq.q1'), answer: t('vacation-pay.faq.a1') },
          { question: t('vacation-pay.faq.q2'), answer: t('vacation-pay.faq.a2') },
          { question: t('vacation-pay.faq.q3'), answer: t('vacation-pay.faq.a3') },
          { question: t('vacation-pay.faq.q4'), answer: t('vacation-pay.faq.a4') },
          { question: t('vacation-pay.faq.q5'), answer: t('vacation-pay.faq.a5') }
        ]}
        sources={getSources('vacation-pay')}
      />

      {/* Embed Widget */}
      <LegalDisclaimer type="social" />
      <ExpertBlock />
      <EmbedWidget
        calculatorId="vacation-pay"
        calculatorTitle={t('vacation-pay.title')}
      />
      <LastUpdated calculatorId="vacation-pay" />
    </div>
  );
}
