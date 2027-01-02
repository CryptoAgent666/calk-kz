import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Baby, Briefcase, Building2, Calendar, CheckCircle, ChevronDown, Clock, FileText, Users } from 'lucide-react';
import LocalizedLink from '../LocalizedLink';
import SharePrintButtons from '../SharePrintButtons';
import { TaxPieChart } from '../ui/ChartComponents';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { PageGuide } from '../ui/PageGuide';
import { maternityBenefitsGuide } from '../../data/guides/maternity-benefits';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { MoneyInput } from '../ui/MoneyInput';
import { NextSteps } from '../ui/NextSteps';
import { CHOICE, Checkbox, FIELD, FieldLabel, fieldBorder } from '../ui/PayBasis';
import { NUMBER_LOCALE, decimalComma, formatFixed, formatMonthYear, toUiLang } from '../../utils/localeFormat';
import { unitWord } from '../../utils/pluralize';
import { MAX_PAY } from '../../utils/averageDay';
import {
  BIRTHS, BIRTH_MRP, CARE_MONTHS, CARE_MRP, babiesOf, careMonthsRange, maternityPay, usualCareMonths, type Birth,
} from '../../utils/maternityPay';
import { SO_CAP_MZP, monthOf, yearOf } from '../../data/averageEarnings';
import { DEFAULT_START, START_MONTHS, capsOf } from '../../data/maternityIncome';
import { BENEFIT_MRP, BUDGET_YEAR, MZP, MZP_PREV, PREV_YEAR } from '../../data/budgetConstants';
import { getSources } from '../../data/calculatorSources';

const CHILDREN = [1, 2, 3, 4] as const;
/** Сколько последних месяцев могли платить нынешнюю зарплату, если до неё была другая */
const CURRENT_PAY_MONTHS = Array.from({ length: 21 }, (_, i) => i + 1);

const tenge = (n: number) => `${Math.round(n).toLocaleString(NUMBER_LOCALE)}\u00A0₸`;
const number = (n: number) => decimalComma(String(n));

interface Line { label: string; value: string; strong?: boolean }

function Lines({ items }: { items: Line[] }) {
  return (
    <div className="divide-y divide-gray-100 text-sm">
      {items.map(({ label, value, strong }) => (
        <div key={label} className={`flex flex-wrap items-baseline justify-between gap-x-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
          <span className="min-w-0">{label}</span>
          <span className="ml-auto text-right text-gray-900">{value}</span>
        </div>
      ))}
    </div>
  );
}

function Note({ id, tone = 'gray', children }: { id: string; tone?: 'gray' | 'amber'; children: ReactNode }) {
  const color = tone === 'amber' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-gray-200 bg-gray-50 text-gray-700';
  return <p id={id} className={`rounded-lg border p-3 text-sm ${color}`}>{children}</p>;
}

export default function MaternityBenefitsCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`maternity-benefits.${key}`, options) as string;

  const [working, setWorking] = useState(true);
  const [salary, setSalary] = useState('300000');
  const [start, setStart] = useState(DEFAULT_START);
  const [child, setChild] = useState(1);
  const [birth, setBirth] = useState<Birth>('normal');
  const [months12, setMonths12] = useState(12);
  // null — поле не трогали: берём обычное число месяцев с отчислениями для такого декрета
  const [own24, setOwn24] = useState<number | null>(null);
  const [changed, setChanged] = useState(false);
  const [earlierPay, setEarlierPay] = useState('');
  const [currentMonths, setCurrentMonths] = useState(6);
  const [zone, setZone] = useState(false);
  const [highLevel, setHighLevel] = useState(false);

  const pay = Number(salary);
  const earlier = Number(earlierPay);
  const tooLarge = pay > MAX_PAY;
  const earlierTooLarge = changed && earlier > MAX_PAY;
  const [least24, most24] = careMonthsRange(months12);
  const months24 = Math.min(Math.max(own24 ?? usualCareMonths(months12, zone), least24), most24);

  // Расчёт СИНХРОННЫЙ: пререндер сохраняет страницу уже с числами, и первый клиентский рендер обязан дать те же.
  const result = useMemo(() => (working && (tooLarge || earlierTooLarge) ? null : maternityPay({
    work: working ? { salary: pay, earlier: changed && earlier > 0 ? { salary: earlier, current: currentMonths } : undefined, months12, months24 } : null,
    start, birth, zone: working && zone, child, highLevel,
  })), [working, tooLarge, earlierTooLarge, pay, changed, earlier, currentMonths, months12, months24, start, birth, zone, child, highLevel]);

  const babies = babiesOf(birth);
  const monthName = (index: number) => formatMonthYear(new Date(yearOf(index), monthOf(index), 1), lang);
  const startName = (index: number) => (index === START_MONTHS[0] ? tr('startBefore', { year: BUDGET_YEAR }) : monthName(index));
  const period = (event: number, length: number) => `${monthName(event - length)} – ${monthName(event - 1)}`;
  const monthsText = (n: number) => (n ? `${n}\u00A0${unitWord(lang, n, 'month', 'ай')}` : tr('noMonths'));
  const forBabies = babies > 1 ? ` (${tr(`babies${babies}`)})` : '';
  const [capFrom, capTo] = capsOf(start, 12);
  const caps = capFrom === capTo ? tenge(capFrom) : tr('capTwoYears', { from: tenge(capFrom), to: tenge(capTo) });

  const maternity = result?.maternity ?? null;
  const careLabel = `${tr('careMonthly')}${forBabies}`;
  const birthLabel = `${tr('birthBenefit')}${forBabies}`;
  const main = maternity ? { label: tr('maternityNet'), value: maternity.net } : { label: `${tr('birthOnce')}${forBabies}`, value: result?.birth.amount ?? 0 };

  const maternityLines: Line[] = result && maternity ? [
    ...(start === START_MONTHS[0] ? [] : [{ label: tr('period12'), value: period(start, 12) }]),
    { label: tr('average12'), value: tenge(maternity.average) },
    { label: tr('coefficient', { days: result.days }), value: formatFixed(result.coefficient, 1) },
    { label: tr('accrued'), value: tenge(maternity.gross) },
    { label: tr('opv'), value: `−${tenge(maternity.opv)}` },
    { label: tr('maternityNet'), value: tenge(maternity.net), strong: true },
  ] : [];
  const careLines: Line[] = result ? [
    ...(result.care.fund ? [
      ...(start === START_MONTHS[0] ? [] : [{ label: tr('period24'), value: period(result.birthMonth, 24) }]),
      { label: tr('average24'), value: tenge(result.care.fund.average) },
      { label: `${tr('careAccrued')}${forBabies}`, value: tenge(result.care.gross) },
      { label: tr('opv'), value: `−${tenge(result.care.opv)}` },
    ] : [{ label: tr('careRate'), value: highLevel ? tr('notPaid') : `${number(result.care.mrp)} ${tr('mrp')} × ${tenge(BENEFIT_MRP)}` }]),
    { label: careLabel, value: tenge(result.care.net), strong: true },
    { label: tr('careSum', { n: CARE_MONTHS }), value: tenge(result.care.net * CARE_MONTHS) },
  ] : [];
  const totalLines: Line[] = result ? [
    { label: tr('birthRate'), value: highLevel ? tr('notPaid') : `${result.birth.mrp} ${tr('mrp')} × ${tenge(BENEFIT_MRP)}` },
    { label: birthLabel, value: tenge(result.birth.amount), strong: true },
    { label: tr('total'), value: tenge(result.total), strong: true },
  ] : [];
  const inputLines: Line[] = [
    { label: tr('work'), value: tr(working ? 'working' : 'notWorking') },
    ...(working ? [
      { label: tr('salary'), value: tenge(pay) },
      ...(changed && earlier > 0 ? [{ label: tr('earlierPay'), value: tenge(earlier) }, { label: tr('currentFor'), value: monthsText(currentMonths) }] : []),
      { label: tr('start'), value: startName(start) },
      { label: tr('months12'), value: monthsText(months12) },
      { label: tr('months24'), value: monthsText(months24) },
      ...(zone ? [{ label: tr('zone'), value: tr('yes') }] : []),
    ] : []),
    { label: tr('births'), value: tr(!working && babies === 1 ? 'oneBaby' : `birth.${birth}`) },
    { label: tr('child'), value: tr(child === 4 ? 'order4Long' : `order.${child}`) },
    { label: tr('level'), value: tr(highLevel ? 'levelHigh' : 'levelOther') },
  ];
  const asText = (lines: Line[]) => lines.map(({ label, value }) => `${label}: ${value}`).join('\n');
  const levelBox = <Checkbox id="maternityLevel" label={tr('levelBox')} checked={highLevel} onChange={setHighLevel} hint={tr('levelHint')} />;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-pink-500 to-rose-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <Baby className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('description')}</p>
        </div>
      </div>

      {/* Форма и ответ — сразу под заголовком. На телефоне карточки идут подряд, на компьютере ответ справа на обе строки. */}
      <div className="grid gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-8">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="sr-only">{tr('inputData')}</h2>

          <div role="group" aria-label={tr('work')} className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <button key={String(v)} type="button" aria-pressed={working === v} onClick={() => setWorking(v)} className={CHOICE(working === v)}>{tr(v ? 'working' : 'notWorking')}</button>
            ))}
          </div>
          {!working && <p className="mt-1.5 text-xs text-gray-600">{tr('notWorkingHint')}</p>}

          {working && (
            <div className="mt-4">
              <FieldLabel htmlFor="maternitySalary">{tr('salary')}</FieldLabel>
              <MoneyInput id="maternitySalary" value={salary} onChange={setSalary} invalid={tooLarge} placeholder={tr('salaryPlaceholder')} />
              {tooLarge && <p role="alert" className="mt-1.5 text-sm text-red-700">{tr('tooLarge')}</p>}
              <div className="mt-3 hidden sm:block">
                <RangeSlider value={Math.min(pay, 1000000)} onChange={(v) => setSalary(String(v))} min={85000} max={1000000} step={5000}
                  ariaLabel={tr('salary')} showValue={false} formatValue={(v) => tenge(v)} color="#10b981" />
              </div>
            </div>
          )}

          <div className={`mt-4 grid items-end gap-3 ${!working ? '' : lang === 'kk' ? 'min-[375px]:grid-cols-[3fr_2fr]' : 'min-[375px]:grid-cols-[5fr_4fr]'}`}>
            {working && (
              <div>
                <FieldLabel htmlFor="maternityStart">{tr('start')}</FieldLabel>
                <select id="maternityStart" value={start} onChange={(e) => setStart(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                  {START_MONTHS.map((m) => <option key={m} value={m}>{startName(m)}</option>)}
                </select>
              </div>
            )}
            <div>
              <FieldLabel htmlFor="maternityChild">{tr('child')}</FieldLabel>
              <select id="maternityChild" value={child} onChange={(e) => setChild(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                {CHILDREN.map((n) => <option key={n} value={n}>{tr(`order.${n}`)}</option>)}
              </select>
            </div>
          </div>

          <div role="group" aria-labelledby="maternityBirths" className="mt-4">
            <div id="maternityBirths" className="mb-1.5 text-sm font-medium text-gray-700">{tr('births')}</div>
            {working ? (
              <div className="grid grid-cols-2 gap-2">
                {BIRTHS.map((b) => (
                  <button key={b} type="button" aria-pressed={birth === b} onClick={() => setBirth(b)} className={CHOICE(birth === b)}>{tr(`birth.${b}`)}</button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {(['normal', 'twins', 'triplets'] as const).map((b) => (
                  <button key={b} type="button" aria-pressed={babies === babiesOf(b)} onClick={() => setBirth(b)} className={CHOICE(babies === babiesOf(b))}>{tr(b === 'normal' ? 'oneBaby' : `birth.${b}`)}</button>
                ))}
              </div>
            )}
            {babies > 1 && <p className="mt-1.5 text-xs text-gray-600">{tr('babiesHint')}</p>}
          </div>

          {!working && <div className="mt-3">{levelBox}</div>}

          {working && (
            <details className="group mt-4 border-t border-gray-200">
              <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 pt-2 text-sm [&::-webkit-details-marker]:hidden">
                <span>
                  <span className="block font-medium text-gray-900">{tr('more')}</span>
                  <span className="block text-xs text-gray-600">{tr('moreHint')}</span>
                </span>
                <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="space-y-4 pt-4">
                <div>
                  <div className="grid items-end gap-3 min-[360px]:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="maternityMonths12">{tr('months12')}</FieldLabel>
                      <select id="maternityMonths12" value={months12} onChange={(e) => { setMonths12(Number(e.target.value)); setOwn24(null); }} className={`${FIELD} ${fieldBorder(false)}`}>
                        {Array.from({ length: 13 }, (_, i) => 12 - i).map((n) => <option key={n} value={n}>{monthsText(n)}</option>)}
                      </select>
                    </div>
                    <div>
                      <FieldLabel htmlFor="maternityMonths24">{tr('months24')}</FieldLabel>
                      <select id="maternityMonths24" value={months24} onChange={(e) => setOwn24(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                        {Array.from({ length: most24 - least24 + 1 }, (_, i) => most24 - i).map((n) => <option key={n} value={n}>{monthsText(n)}</option>)}
                      </select>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-gray-600">{tr('monthsHint')}</p>
                </div>

                <div>
                  <Checkbox id="maternityChanged" label={tr('changed')} checked={changed} onChange={setChanged} />
                  {changed && (
                    <>
                      <div className="mt-2 grid items-end gap-3 min-[360px]:grid-cols-[3fr_2fr]">
                        <div>
                          <FieldLabel htmlFor="maternityEarlier">{tr('earlierPay')}</FieldLabel>
                          <MoneyInput compact id="maternityEarlier" value={earlierPay} onChange={setEarlierPay} invalid={earlierTooLarge} placeholder="0" />
                        </div>
                        <div>
                          <FieldLabel htmlFor="maternityCurrent">{tr('currentFor')}</FieldLabel>
                          <select id="maternityCurrent" value={currentMonths} onChange={(e) => setCurrentMonths(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                            {CURRENT_PAY_MONTHS.map((n) => <option key={n} value={n}>{monthsText(n)}</option>)}
                          </select>
                        </div>
                      </div>
                      {earlierTooLarge && <p role="alert" className="mt-1.5 text-sm text-red-700">{tr('tooLarge')}</p>}
                    </>
                  )}
                </div>

                {levelBox}
                <Checkbox id="maternityZone" label={tr('zone')} checked={zone} onChange={setZone} hint={tr('zoneHint')} />
              </div>
            </details>
          )}
        </div>

        <div className="space-y-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-gray-900">{tr('resultTitle')}</h2>
            {result ? (
              <div className="space-y-4">
                <div id="maternityResult" className="rounded-lg bg-gradient-to-r from-emerald-50 to-teal-50 p-4">
                  <div className="text-sm text-gray-700">{main.label}</div>
                  <div className={`font-bold text-emerald-800 ${main.value < 1e9 ? 'text-3xl' : 'text-2xl'}`}>{tenge(main.value)}</div>
                  <div className="mt-3 space-y-1.5 border-t border-emerald-200 pt-3 text-sm">
                    {[
                      { label: careLabel, value: result.care.net },
                      ...(maternity ? [{ label: birthLabel, value: result.birth.amount }] : []),
                      { label: tr('total'), value: result.total },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex flex-wrap justify-between gap-x-3">
                        <span className="text-gray-700">{label}</span>
                        <span className="ml-auto font-semibold text-gray-900">{tenge(value)}</span>
                      </div>
                    ))}
                  </div>
                  {maternity && maternity.net > 0 && (
                    <p className="mt-3 text-xs text-gray-700">{tr('formula', { income: tenge(maternity.average), coefficient: formatFixed(result.coefficient, 1), days: result.days })}</p>
                  )}
                </div>

                {maternity && months12 === 0 && <Note id="maternity-none" tone="amber">{tr('noneNote')}</Note>}
                {maternity && maternity.extra > 0 && <Note id="maternity-extra">{tr('extraNote', { sum: tenge(maternity.extra) })}</Note>}
                {maternity?.cut && <Note id="maternity-cut" tone="amber">{tr('cutNote', { n: SO_CAP_MZP, caps })}</Note>}
                {maternity?.raised && <Note id="maternity-raised">{tr('raisedNote')}</Note>}
                {maternity && !result.care.fund && <Note id="maternity-budget">{tr('budgetNote')}</Note>}
                {result.care.floor && <Note id="maternity-floor">{tr('floorNote')}</Note>}
                <Note id="maternity-level" tone={highLevel ? 'amber' : 'gray'}>
                  {tr(`levelNote.${working ? 'work' : 'none'}${highLevel ? 'High' : ''}`)}{' '}
                  <a href="#family-level" className="whitespace-nowrap font-medium text-emerald-800 underline">{tr('levelMore')}</a>
                </Note>
              </div>
            ) : (
              <p className="py-8 text-center text-gray-600">{tr('fillDataPrompt')}</p>
            )}
          </div>

          {result && (
            <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
              <h3 className="mb-2 text-lg font-semibold text-gray-900">{tr('detailedCalculation')}</h3>
              {maternity && (
                <>
                  <h4 className="text-sm font-medium text-gray-700">{tr('maternityPart')}</h4>
                  <Lines items={maternityLines} />
                </>
              )}
              <h4 className={`text-sm font-medium text-gray-700 ${maternity ? 'mt-4' : ''}`}>{tr(result.care.fund ? 'carePart' : 'careBudgetPart')}</h4>
              <Lines items={careLines} />
              <h4 className="mt-4 text-sm font-medium text-gray-700">{tr('birthPart')}</h4>
              <Lines items={totalLines} />
              <SharePrintButtons
                className="mt-4"
                title={tr('shareTitle')}
                description={`${main.label}: ${tenge(main.value)}`}
                results={`${asText(inputLines)}\n\n${asText([...maternityLines, ...careLines, ...totalLines])}`}
              />
            </div>
          )}
        </div>

        <div className="rounded-xl bg-emerald-50 p-4 lg:self-start">
          <h3 className="mb-2 text-sm font-medium text-emerald-900">{tr('normsTitle', { year: BUDGET_YEAR })}</h3>
          <div className="space-y-1 text-xs text-emerald-800">
            <div>• {tr('normBirth', { first: tenge(BIRTH_MRP[0] * BENEFIT_MRP), firstMrp: BIRTH_MRP[0], next: tenge(BIRTH_MRP[3] * BENEFIT_MRP), nextMrp: BIRTH_MRP[3] })}</div>
            <div>• {tr('normCare')} {CHILDREN.map((n) => `${tr(n === 4 ? 'order4Long' : `order.${n}`)}\u00A0— ${tenge(CARE_MRP[n - 1] * BENEFIT_MRP)}`).join(', ')}</div>
            <div>• {tr('normMin')}</div>
            <div>• {tr('normCap', { n: SO_CAP_MZP, from: tenge(SO_CAP_MZP * MZP_PREV), to: tenge(SO_CAP_MZP * MZP), prev: PREV_YEAR, year: BUDGET_YEAR })}</div>
            <div>• {tr('normMrp', { mrp: tenge(BENEFIT_MRP) })}</div>
          </div>
        </div>
      </div>

      <NextSteps calculatorId="maternity-benefits" />

      <div className="mt-8">
        <QuickAnswer calculatorId="maternity-benefits" />
      </div>

      <div id="family-level" className="mt-8 scroll-mt-24 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="mb-4 flex items-center text-xl font-semibold text-gray-900">
          <Users className="mr-2 h-5 w-5 flex-shrink-0 text-emerald-700" aria-hidden="true" />
          {tr('levelTitle')}
        </h2>
        <p className="text-sm text-gray-700">{tr('levelIntro')}</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-gray-700">
          {['fund', 'monthly', 'consent', 'where', 'term'].map((key) => <li key={key}>{tr(`levelFacts.${key}`)}</li>)}
        </ul>
        <p className="mt-4 text-sm">
          <LocalizedLink to="/calculator/family-wellbeing/" className="font-medium text-emerald-800 underline">{tr('levelPage')}</LocalizedLink>
        </p>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center space-x-2 mb-6">
          <Calendar className="w-5 h-5 text-pink-600" />
          <h2 className="text-xl font-semibold text-gray-900">{tr('leaveTitle')}</h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-6">
          <div className="bg-pink-50 rounded-lg p-5 border border-pink-100">
            <h3 className="font-semibold text-pink-900 mb-4 flex items-center space-x-2">
              <Clock className="w-4 h-4" />
              <span>{tr('whenToStartLeave')}</span>
            </h3>
            <div className="space-y-3 text-sm text-pink-800">
              {[30, 27].map((week) => (
                <div key={week} className="flex items-start space-x-2">
                  <div className="w-6 h-6 bg-pink-200 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-pink-800">{week}</div>
                  <div>
                    <strong>{tr(`week${week}`)}</strong> — {tr(`week${week}Description`)}
                  </div>
                </div>
              ))}
              <p className="mt-2 border-t border-pink-200 pt-2 text-xs text-pink-800">{tr('leaveStartNote')}</p>
            </div>
          </div>

          <div className="bg-blue-50 rounded-lg p-5 border border-blue-100">
            <h3 className="font-semibold text-blue-900 mb-4 flex items-center space-x-2">
              <Calendar className="w-4 h-4" />
              <span>{tr('leaveDuration')}</span>
            </h3>
            <div className="space-y-3 text-sm text-blue-800">
              {([['normalPregnancy', 126], ['complicatedMultiple', 140], ['nuclearZone', 170]] as const).map(([key, days]) => (
                <div key={key} className="p-3 bg-white rounded-lg border border-blue-200">
                  <div className="font-semibold text-blue-900">{tr(key)}</div>
                  <div className="text-lg font-bold text-blue-700 mt-1">{tr(`days${days}`)}</div>
                  <div className="text-xs">{tr(`days${days}Breakdown`)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-gray-50 to-slate-50 rounded-lg p-5 border border-gray-200 mb-6">
          <h3 className="font-semibold text-gray-900 mb-4">{tr('leaveStructure')}</h3>
          <div className="grid gap-3 md:grid-cols-3">
            {([['stage1', 'maternityLeave', 'border-pink-400'], ['stage2', 'childcareLeave', 'border-blue-400'], ['stage3', 'returnToWork', 'border-green-400']] as const).map(([stage, title, border]) => (
              <div key={stage} className={`p-4 bg-white rounded-lg border-l-4 ${border}`}>
                <div className="text-xs text-gray-600 uppercase tracking-wide">{tr(stage)}</div>
                <div className="font-semibold text-gray-900 mt-1">{tr(title)}</div>
                <div className="text-sm text-gray-600 mt-2">{tr(`${stage}Description`)}</div>
                <div className="text-xs text-gray-700 mt-2">{tr(`${stage}Payment`)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="border border-gray-200 rounded-lg p-5">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center space-x-2">
              <FileText className="w-4 h-4 text-gray-600" />
              <span>{tr('documentsRequired')}</span>
            </h3>
            <div className="space-y-2 text-sm text-gray-700">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                  <span>{tr(`document${n}`)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-5">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center space-x-2">
              <Building2 className="w-4 h-4 text-gray-600" />
              <span>{tr('whereToApply')}</span>
            </h3>
            <div className="space-y-3 text-sm">
              <div className="p-3 bg-blue-50 rounded-lg">
                <div className="font-medium text-blue-900">{tr('forEmployed')}</div>
                <div className="text-blue-800 mt-1">{tr('employedApplyText')}</div>
              </div>
              <div className="p-3 bg-teal-50 rounded-lg">
                <div className="font-medium text-teal-900">{tr('forUnemployed')}</div>
                <div className="text-teal-800 mt-1">{tr('unemployedApplyText')}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center space-x-2 mb-6">
          <Briefcase className="w-5 h-5 text-amber-600" />
          <h2 className="text-xl font-semibold text-gray-900">{tr('workingWomenRights')}</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {([['jobSecurity', 'bg-green-50 border-green-100', 'text-green-900', 'text-green-800'],
            ['dismissalProhibition', 'bg-blue-50 border-blue-100', 'text-blue-900', 'text-blue-800'],
            ['earlyReturn', 'bg-amber-50 border-amber-100', 'text-amber-900', 'text-amber-800']] as const).map(([key, box, head, body]) => (
            <div key={key} className={`rounded-lg p-4 border ${box}`}>
              <h3 className={`font-semibold mb-2 ${head}`}>{tr(key)}</h3>
              <p className={`text-sm ${body}`}>{tr(`${key}Text`)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 bg-gradient-to-r from-pink-50 to-rose-50 rounded-xl shadow-sm border border-pink-200 p-6">
        <h2 className="text-lg font-semibold text-pink-900 mb-4">{tr('stepByStepGuide')}</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="p-4 bg-white rounded-lg border border-pink-100">
              <h3 className="font-semibold text-gray-900 mb-1 text-sm">{tr(`step${n}Title`)}</h3>
              <p className="text-sm text-gray-600">{tr(`step${n}Description`)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ */}
      <PageGuide guide={maternityBenefitsGuide} />
      <CalculatorExamples calculatorId="maternity-benefits" />
      <MethodologySection calculatorId="maternity-benefits" />
      <FAQSection
        title={tr('faqTitle')}
        items={['1', '7', '8', '9', '2', '6', '3', '10', '4', '5', '11'].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('maternity-benefits', lang)}
      />

      {result && result.total > 0 && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: tr('maternityPart'), value: maternity?.net ?? 0 },
              { name: tr('careSum', { n: CARE_MONTHS }), value: result.care.net * CARE_MONTHS },
              { name: tr('birthBenefit'), value: result.birth.amount },
            ].filter((item) => item.value > 0)}
            title={tr('chartTitle')}
          />
        </div>
      )}

      {result && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('shareTitle'),
              subtitle: `${main.label}: ${tenge(main.value)}`,
              sections: [
                { title: tr('inputData'), data: inputLines.map(({ label, value }) => ({ label, value })) },
                ...(maternity ? [{ title: tr('maternityPart'), data: maternityLines.map(({ label, value }) => ({ label, value })) }] : []),
                { title: tr(result.care.fund ? 'carePart' : 'careBudgetPart'), data: careLines.map(({ label, value }) => ({ label, value })) },
                { title: tr('birthPart'), data: totalLines.map(({ label, value }) => ({ label, value })) },
              ],
              footer: tr('exportFooter'),
            }}
            filename="maternity-benefits-calculation"
          />
        </div>
      )}

      {/* Виджет для встраивания */}
      <LegalDisclaimer type="social" />
      <ExpertBlock />
      <EmbedWidget
        calculatorId="maternity-benefits"
        calculatorTitle={tr('embedTitle')}
      />
      <LastUpdated calculatorId="maternity-benefits" />
    </div>
  );
}
