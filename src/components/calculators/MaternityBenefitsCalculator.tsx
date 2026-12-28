import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Baby, Calculator, Users, Wallet, Heart, Info, AlertTriangle, CheckCircle, Calendar, FileText, Building2, Clock, Briefcase } from 'lucide-react';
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
import { NUMBER_LOCALE, formatFixed, formatMonthYear, toUiLang } from '../../utils/localeFormat';
import { SO_CAP_MZP, mzpOf, monthOf, yearOf } from '../../data/averageEarnings';
import { DEFAULT_START, START_MONTHS, averageBase, capsOf, leaveBeforeBirth } from '../../data/maternityIncome';
// BENEFIT_MRP — МРП для государственных пособий семьям с детьми (на рождение, по уходу для
// неработающих и минимум выплаты по уходу работающим, равный пособию ст. 82): закон о бюджете
// на 2027–2029 годы, ст. 11 пп. 1, — не общий МРП (ст. 8). Выплаты из ГФСС считаются от МЗП
// года, за месяц которого платили отчисления (data/maternityIncome).
import { MZP, BENEFIT_MRP } from '../../data/budgetConstants';
import { NextSteps } from '../ui/NextSteps';

// Продолжительность отпуска по беременности и родам, ст. 99 ТК РК (дни / 30 = коэффициент):
//   обычные — 126 (70+56); осложнённые или 2+ детей — 140 (+14). Кесарево (O82.0–O82.9) входит в перечень
//   осложнённых родов: приложение 4 к правилам выдачи листов, приказ № ҚР ДСМ-198/2020;
//   зона ядерных испытаний (Семипалатинск) — 170; зона ЯИ + осложнённые/многоплодные — 184.
type BirthType = 'normal' | 'complicated' | 'zone' | 'zoneComplicated';
const BIRTH_DAYS: Record<BirthType, number> = { normal: 126, complicated: 140, zone: 170, zoneComplicated: 184 };
const BIRTH_TYPE_ORDER: BirthType[] = ['normal', 'complicated', 'zone', 'zoneComplicated'];

export default function MaternityBenefitsCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [isEmployed, setIsEmployed] = useState<boolean>(true);
  const [averageIncomeForMaternity, setAverageIncomeForMaternity] = useState<string>('300000');
  const [averageIncomeForChildcare, setAverageIncomeForChildcare] = useState<string>('300000');
  // Сколько месяцев периода были соцотчисления. Минимум 1 МЗП и потолок 7 МЗП действуют на доход
  // КАЖДОГО месяца (ст. 245 п. 1), а месяцы без отчислений — нулевые; сумма делится на 12 / 24
  // (ст. 78 п. 2, ст. 85 п. 1). По умолчанию из 24 месяцев 22: 2 месяца декрета до родов без СО.
  const [monthsWithSO12, setMonthsWithSO12] = useState<string>('12');
  const [monthsWithSO24, setMonthsWithSO24] = useState<string>('22');
  // Месяц начала отпуска: от него зависит, сколько месяцев расчёта считаются с МЗП 2027 года
  const [startMonth, setStartMonth] = useState<number>(DEFAULT_START);
  const [childNumber, setChildNumber] = useState<number>(1);
  const [birthType, setBirthType] = useState<BirthType>('normal');
  // Сколько детей родилось одновременно. При двойне и тройне пособие на рождение и выплата по уходу
  // назначаются на каждого ребёнка (Соцкодекс ст. 79 п. 2, ст. 84 п. 1, ст. 81 п. 5), отпуск — как
  // при осложнённых родах (ТК ст. 99). Раньше «2+ детей» меняло только число дней.
  const [babies, setBabies] = useState<number>(1);

  // МЗП — из закона о бюджете текущего года (data/budgetConstants); МРП пособий — BENEFIT_MRP выше
  const OPV_RATE = 0.10;
  const effectiveBirthType: BirthType = babies > 1
    ? (birthType === 'normal' ? 'complicated' : birthType === 'zone' ? 'zoneComplicated' : birthType)
    : birthType;
  const maternityDays = BIRTH_DAYS[effectiveBirthType];
  // Коэффициент дней округляется до одного знака (Правила № 248, п. 47): 126/30 = 4,2; 140/30 = 4,7;
  // 170/30 = 5,7; 184/30 = 6,1. Раньше брали 4,667 — при двойне и осложнённых родах выплата
  // была меньше положенной (270 000 ₸ дохода: 1 260 000 вместо 1 269 000).
  const MATERNITY_COEFFICIENT = Math.round((maternityDays / 30) * 10) / 10;
  // Доплата за 14 дней сверх обычных родов: новая сумма минус назначенная (Правила № 248, п. 49 и 64)
  const isExtended = effectiveBirthType === 'complicated' || effectiveBirthType === 'zoneComplicated';
  const BASE_COEFFICIENT = Math.round((BIRTH_DAYS[effectiveBirthType === 'zoneComplicated' ? 'zone' : 'normal'] / 30) * 10) / 10;
  const CHILDCARE_RATE = 0.4;
  const birthMonth = startMonth + leaveBeforeBirth(birthType === 'zone' || birthType === 'zoneComplicated');
  const caps12 = capsOf(startMonth, 12);
  const caps24 = capsOf(birthMonth, 24);

  // Пособия для неработающих (в МРП)
  const monthlyChildcareBenefitMRP = {
    1: 5.76,
    2: 6.81,
    3: 7.85,
    4: 8.90
  };
  // Номера детей по счёту: при двойне третьим и четвёртым — 3 и 4
  const childOrders = Array.from({ length: babies }, (_, k) => childNumber + k);
  const birthBenefitMRP = childOrders.reduce((sum, n) => sum + (n <= 3 ? 38 : 63), 0);
  const childcareMRP = childOrders.reduce(
    (sum, n) => sum + monthlyChildcareBenefitMRP[Math.min(n, 4) as 1 | 2 | 3 | 4], 0);

  const calculateBenefits = () => {
    if (isEmployed) {
      // Расчет для работающих. В поля вводят зарплату; выплаты считаются от дохода, с которого
      // платились СО (Соцкодекс ст. 78 п. 2, ст. 85 п. 1): зарплата минус ОПВ, в каждом месяце не менее
      // 1 и не более 7 МЗП года этого месяца (ст. 245 п. 1) — см. data/maternityIncome.
      const clampMonths = (v: string, max: number) => Math.min(Math.max(Math.floor(parseFloat(v) || 0), 0), max);
      const salary12 = parseFloat(averageIncomeForMaternity) || 0;
      const salary24 = parseFloat(averageIncomeForChildcare) || 0;
      const maternityIncome = averageBase(salary12, startMonth, 12, clampMonths(monthsWithSO12, 12));
      const childcareIncome = averageBase(salary24, birthMonth, 24, clampMonths(monthsWithSO24, 24), birthMonth - startMonth);
      // Пособие на рождение из бюджета получают все, независимо от занятости (ст. 79–80).
      const birthBenefitEmployed = birthBenefitMRP * BENEFIT_MRP;

      // Единовременная выплата по беременности и родам
      const grossMaternityBenefit = maternityIncome * MATERNITY_COEFFICIENT;
      const maternityOPV = grossMaternityBenefit * OPV_RATE;
      const netMaternityBenefit = grossMaternityBenefit - maternityOPV;

      // Ежемесячная выплата по уходу за ребенком — Социальный кодекс ст. 85 п. 1: доход × 0,40;
      // п. 2: не менее пособия по уходу для неработающих (ст. 82) с ОПВ сверху, не более 40 % от 7 МЗП
      // на дату рождения (потолок выполняется сам: доход каждого месяца уже обрезан по 7 МЗП).
      // На каждого ребёнка — своя выплата со своим минимумом по номеру ребёнка (ст. 84 п. 1).
      const grossChildcareBenefit = childOrders.reduce((sum, n) => sum + Math.max(
        childcareIncome * CHILDCARE_RATE,
        (monthlyChildcareBenefitMRP[Math.min(n, 4) as 1 | 2 | 3 | 4] * BENEFIT_MRP) / (1 - OPV_RATE)), 0);
      const childcareOPV = grossChildcareBenefit * OPV_RATE;
      const netChildcareBenefit = grossChildcareBenefit - childcareOPV;

      // Общая сумма за первые 1,5 года: по беременности и родам + 18 месяцев по уходу + на рождение
      const totalFirstYearBenefits = netMaternityBenefit + (netChildcareBenefit * 18) + birthBenefitEmployed;

      // Предел первого месяца периода — самый низкий: превышен он — часть месяцев уже считают по пределу
      const isIncomeExceedsLimit = salary12 * (1 - OPV_RATE) > caps12[0] || salary24 * (1 - OPV_RATE) > caps24[0];

      return {
        maternityBenefit: Math.round(grossMaternityBenefit),
        childcareBenefit: Math.round(grossChildcareBenefit),
        maternityOPV: Math.round(maternityOPV),
        childcareOPV: Math.round(childcareOPV),
        netMaternityBenefit: Math.round(netMaternityBenefit),
        extraDaysNet: Math.round(maternityIncome * (MATERNITY_COEFFICIENT - BASE_COEFFICIENT) * (1 - OPV_RATE)),
        netChildcareBenefit: Math.round(netChildcareBenefit),
        averageIncome: Math.round(maternityIncome),
        birthBenefit: Math.round(birthBenefitEmployed),
        monthlyChildcareBenefit: 0,
        totalFirstYearBenefits: Math.round(totalFirstYearBenefits),
        isIncomeExceedsLimit
      };
    } else {
      // Расчет для неработающих
      const birthBenefit = birthBenefitMRP * BENEFIT_MRP;
      const monthlyChildcareBenefit = childcareMRP * BENEFIT_MRP;

      // Общая сумма за первый год (единовременная + 18 месяцев ежемесячной)
      const totalFirstYearBenefits = birthBenefit + (monthlyChildcareBenefit * 18);

      return {
        maternityBenefit: 0,
        childcareBenefit: 0,
        maternityOPV: 0,
        childcareOPV: 0,
        netMaternityBenefit: 0,
        extraDaysNet: 0,
        netChildcareBenefit: 0,
        averageIncome: 0,
        birthBenefit: Math.round(birthBenefit),
        monthlyChildcareBenefit: Math.round(monthlyChildcareBenefit),
        totalFirstYearBenefits: Math.round(totalFirstYearBenefits),
        isIncomeExceedsLimit: false
      };
    }
  };

  // Синхронный расчёт: значения готовы уже на ПЕРВОМ рендере, поэтому
  // клиентская разметка совпадает с пререндеренной и гидратация проходит.
  const results = useMemo(
    calculateBenefits,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isEmployed, averageIncomeForMaternity, averageIncomeForChildcare, monthsWithSO12, monthsWithSO24, startMonth, childNumber, birthType, babies]
  );

  const formatNumber = (num: number) => {
    const locale = NUMBER_LOCALE; // не 'kk-KZ': ICU браузера → разный текст, см. utils/localeFormat
    return num.toLocaleString(locale) + '\u00A0₸';
  };

  const monthName = (index: number) =>
    formatMonthYear(`${yearOf(index)}-${String(monthOf(index) + 1).padStart(2, '0')}-01`, toUiLang(i18n.language));
  // «595 000 ₸» или «595 000 ₸ в месяцах 2026 года, 770 000 ₸ — 2027 года»
  const capText = ([from, to]: [number, number]) => (from === to
    ? formatNumber(to)
    : t('maternity-benefits.capTwoYears', { from: formatNumber(from), to: formatNumber(to) }));

  const formatMRP = (mrpAmount: number) => {
    return `${mrpAmount.toLocaleString(NUMBER_LOCALE)} ${t('maternity-benefits.mrp')} (${formatNumber(mrpAmount * BENEFIT_MRP)})`;
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-pink-500 to-rose-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Baby className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('maternity-benefits.title')}</h1>
            <p className="text-gray-600">{t('maternity-benefits.description')}</p>
          </div>
        </div>
      </div>

      {/* Employment Status Selection */}
      <div className="mb-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('maternity-benefits.employmentStatus')}</h2>

        <div className="grid md:grid-cols-2 gap-4">
          <button
            onClick={() => setIsEmployed(true)}
            className={`p-6 rounded-lg border-2 transition-all text-left ${
              isEmployed
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            }`}
          >
            <div className="flex items-center space-x-3 mb-3">
              <Wallet className="w-6 h-6" />
              <h3 className="font-semibold text-lg">{t('maternity-benefits.employed.title')}</h3>
            </div>
            <p className="text-sm mb-3">
              {t('maternity-benefits.employed.description')}
            </p>
            <div className="space-y-1 text-xs">
              <div>{t('maternity-benefits.employed.benefit1')}</div>
              <div>{t('maternity-benefits.employed.benefit2')}</div>
              <div>{t('maternity-benefits.employed.benefit3')}</div>
            </div>
          </button>

          <button
            onClick={() => setIsEmployed(false)}
            className={`p-6 rounded-lg border-2 transition-all text-left ${
              !isEmployed
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            }`}
          >
            <div className="flex items-center space-x-3 mb-3">
              <Users className="w-6 h-6" />
              <h3 className="font-semibold text-lg">{t('maternity-benefits.unemployed.title')}</h3>
            </div>
            <p className="text-sm mb-3">
              {t('maternity-benefits.unemployed.description')}
            </p>
            <div className="space-y-1 text-xs">
              <div>{t('maternity-benefits.unemployed.benefit1')}</div>
              <div>{t('maternity-benefits.unemployed.benefit2')}</div>
              <div>{t('maternity-benefits.unemployed.benefit3')}</div>
            </div>
          </button>
        </div>
      </div>

      <QuickAnswer calculatorId="maternity-benefits" />
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Input Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            {isEmployed ? t('maternity-benefits.calculationParameters') : t('maternity-benefits.childInfo')}
          </h2>

          {isEmployed ? (
            <div className="space-y-6">
              <div>
                <label htmlFor="maternityStart" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('maternity-benefits.startMonth')}
                </label>
                <select
                  id="maternityStart"
                  value={startMonth}
                  onChange={(e) => setStartMonth(Number(e.target.value))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                >
                  {START_MONTHS.map((m, i) => (
                    <option key={m} value={m}>{monthName(m)}{i === 0 ? ` ${t('maternity-benefits.startEarlier')}` : ''}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-600 mt-1">
                  {t('maternity-benefits.startMonthHint', { cap2026: formatNumber(SO_CAP_MZP * mzpOf(START_MONTHS[0])), cap2027: formatNumber(SO_CAP_MZP * mzpOf(DEFAULT_START)) })}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('maternity-benefits.birthTypeLabel')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {BIRTH_TYPE_ORDER.map((bt) => (
                    <button
                      key={bt}
                      onClick={() => setBirthType(bt)}
                      className={`p-3 rounded-lg border-2 text-left transition-all ${
                        birthType === bt
                          ? 'border-pink-500 bg-pink-50 text-pink-700'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600'
                      }`}
                    >
                      <div className="text-sm font-medium">{t(`maternity-benefits.birthType.${bt}`)}</div>
                      <div className="text-xs text-gray-500">
                        {BIRTH_DAYS[bt]} {t('maternity-benefits.daysShort')} · ×{formatFixed(Math.round((BIRTH_DAYS[bt] / 30) * 10) / 10, 1)}
                      </div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">{t('maternity-benefits.birthTypeHint')}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('maternity-benefits.averageIncome12Months')}
                </label>
                <RangeSlider
                ariaLabel={t('maternity-benefits.averageIncome12Months')}
                  value={parseFloat(averageIncomeForMaternity) || 0}
                  onChange={(val) => setAverageIncomeForMaternity(String(val))}
                  min={100000}
                  max={2000000}
                  step={50000}
                  formatValue={(v) => `${v.toLocaleString(NUMBER_LOCALE)}\u00A0₸`}
                  color="#ec4899"
                />
                <div className="relative mt-3">
                  <input
                    type="number"
                    id="averageIncomeForMaternity"
                    value={averageIncomeForMaternity}
                    onChange={(e) => setAverageIncomeForMaternity(e.target.value)}
                    placeholder={t('maternity-benefits.forLumpSumPayment')}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">₸</span>
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t('maternity-benefits.maxForCalculation')}: {capText(caps12)} (7 {t('maternity-benefits.mzp')})
                </p>
                <label htmlFor="monthsWithSO12" className="block text-sm font-medium text-gray-700 mt-3 mb-1">
                  {t('maternity-benefits.monthsWithSO12')}
                </label>
                <input
                  type="number"
                  id="monthsWithSO12"
                  inputMode="numeric"
                  min={0}
                  max={12}
                  value={monthsWithSO12}
                  onChange={(e) => setMonthsWithSO12(e.target.value)}
                  className="w-28 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
              </div>

              <div>
                <label htmlFor="averageIncomeForChildcare" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('maternity-benefits.averageIncome24Months')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="averageIncomeForChildcare"
                    value={averageIncomeForChildcare}
                    onChange={(e) => setAverageIncomeForChildcare(e.target.value)}
                    placeholder={t('maternity-benefits.forMonthlyPayment')}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">₸</span>
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t('maternity-benefits.incomeWithContributions')}
                </p>
                <label htmlFor="monthsWithSO24" className="block text-sm font-medium text-gray-700 mt-3 mb-1">
                  {t('maternity-benefits.monthsWithSO24')}
                </label>
                <input
                  type="number"
                  id="monthsWithSO24"
                  inputMode="numeric"
                  min={0}
                  max={24}
                  value={monthsWithSO24}
                  onChange={(e) => setMonthsWithSO24(e.target.value)}
                  className="w-28 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">{t('maternity-benefits.income24Hint')}</p>
              </div>

              <div>
                <label htmlFor="childNumberEmployed" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('maternity-benefits.childNumberQuestion')}
                </label>
                <select
                  id="childNumberEmployed"
                  value={childNumber}
                  onChange={(e) => setChildNumber(parseInt(e.target.value))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                >
                  {[1, 2, 3, 4].map((num) => (
                    <option key={num} value={num}>
                      {num <= 3 ? t(`maternity-benefits.childOrdinal${num}Child`) : t('maternity-benefits.fourthPlusChild')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-sm font-medium text-gray-700 mb-2">{t('maternity-benefits.babiesLabel')}</span>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('maternity-benefits.babiesLabel')}>
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={babies === n}
                      onClick={() => setBabies(n)}
                      className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
                        babies === n
                          ? 'border-pink-500 bg-pink-50 text-pink-700'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600'
                      }`}
                    >
                      {t(`maternity-benefits.babies${n}`)}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">{t('maternity-benefits.babiesHint')}</p>
              </div>

              <div className="bg-blue-50 rounded-lg p-4">
                <h3 className="text-sm font-medium text-blue-900 mb-2">{t('maternity-benefits.calculationFormulas')}</h3>
                <div className="space-y-1 text-xs text-blue-800">
                  <div>{t('maternity-benefits.lumpSumFormula')}</div>
                  <div>{t('maternity-benefits.monthlyFormula')}</div>
                  <div>{t('maternity-benefits.coefficientExplanation')}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  {t('maternity-benefits.childNumberQuestion')}
                </label>
               <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      onClick={() => setChildNumber(num)}
                      className={`p-3 rounded-lg border-2 transition-all ${
                        childNumber === num
                          ? 'border-pink-500 bg-pink-50 text-pink-700'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600'
                      }`}
                    >
                      <div className="text-lg font-semibold">
                        {num === 4 ? '4+' : num}
                      </div>
                      <div className="text-xs text-gray-600">
                        {num === 4 ? t('maternity-benefits.fourthPlus') : t(`maternity-benefits.childOrdinal${num}`)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-gray-700 mb-2">{t('maternity-benefits.babiesLabel')}</span>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('maternity-benefits.babiesLabel')}>
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={babies === n}
                      onClick={() => setBabies(n)}
                      className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
                        babies === n
                          ? 'border-pink-500 bg-pink-50 text-pink-700'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600'
                      }`}
                    >
                      {t(`maternity-benefits.babies${n}`)}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">{t('maternity-benefits.babiesHint')}</p>
              </div>

              <div className="bg-teal-50 rounded-lg p-4">
                <h3 className="text-sm font-medium text-teal-900 mb-2">{t('maternity-benefits.stateBenefits')}</h3>
                <div className="space-y-1 text-xs text-teal-800">
                  <div><strong>{t('maternity-benefits.lumpSumBenefit')}:</strong></div>
                  <div>{t('maternity-benefits.children1to3')}: 38 {t('maternity-benefits.mrp')} ({formatNumber(38 * BENEFIT_MRP)})</div>
                  <div>{t('maternity-benefits.child4Plus')}: 63 {t('maternity-benefits.mrp')} ({formatNumber(63 * BENEFIT_MRP)})</div>
                  <div className="mt-2"><strong>{t('maternity-benefits.monthlyBenefitUpTo15')}:</strong></div>
                  <div>{t('maternity-benefits.childBenefitRates')}</div>
                  <div>{t('maternity-benefits.childBenefitRatesExtra')}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Results Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('maternity-benefits.results')}</h2>

          {isEmployed ? (
            <div className="space-y-6">
              {/* Maternity Benefit */}
              <div className="border border-gray-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-1 flex items-center space-x-2">
                  <Heart className="w-5 h-5 text-pink-500" />
                  <span>{t('maternity-benefits.maternityLumpSum')}</span>
                </h3>
                <p className="text-xs text-gray-500 mb-3">
                  {t(`maternity-benefits.birthType.${effectiveBirthType}`)}: {maternityDays} {t('maternity-benefits.daysShort')} (×{formatFixed(MATERNITY_COEFFICIENT, 1)})
                </p>

                <div className="space-y-2">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-gray-600">{t('maternity-benefits.averageBase')}</span>
                    <span className="font-medium whitespace-nowrap">{formatNumber(results.averageIncome)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('maternity-benefits.calculatedAmount')}</span>
                    <span className="font-medium">{formatNumber(results.maternityBenefit)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('maternity-benefits.opv10')}</span>
                    <span className="font-medium text-red-600">-{formatNumber(results.maternityOPV)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-t">
                    <span className="font-semibold">{t('maternity-benefits.toReceive')}</span>
                    <span className="font-bold text-green-600">{formatNumber(results.netMaternityBenefit)}</span>
                  </div>
                  {isExtended && results.extraDaysNet > 0 && (
                    <div id="maternity-extra" className="rounded-lg bg-pink-50 p-3 text-sm">
                      <div className="grid grid-cols-[1fr_auto] gap-3">
                        <span className="text-gray-800">{t('maternity-benefits.extraDays')}</span>
                        <span className="font-semibold text-gray-900 whitespace-nowrap">{formatNumber(results.extraDaysNet)}</span>
                      </div>
                      <p className="text-xs text-gray-600 mt-1">{t('maternity-benefits.extraDaysHint')}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Childcare Benefit */}
              <div className="border border-gray-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2">
                  <Baby className="w-5 h-5 text-blue-500" />
                  <span>{t('maternity-benefits.monthlyChildcarePayment')}</span>
                </h3>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('maternity-benefits.calculatedAmount')}</span>
                    <span className="font-medium">{formatNumber(results.childcareBenefit)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('maternity-benefits.opv10')}</span>
                    <span className="font-medium text-red-600">-{formatNumber(results.childcareOPV)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-t">
                    <span className="font-semibold">{t('maternity-benefits.monthlyToReceive')}</span>
                    <span className="font-bold text-green-600">{formatNumber(results.netChildcareBenefit)}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center bg-green-50 rounded-lg p-4">
                <span className="text-sm font-medium text-gray-800">{t('maternity-benefits.birthLumpSumBenefit')}</span>
                <span className="font-bold text-green-600">{formatNumber(results.birthBenefit)}</span>
              </div>

              {results.isIncomeExceedsLimit && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <div className="flex items-start space-x-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-medium text-amber-900">{t('maternity-benefits.incomeLimit')}</h3>
                      <p className="text-amber-800 text-sm">
                        {t('maternity-benefits.incomeLimitWarning')} ({capText(caps12)}). {t('maternity-benefits.calculatedWithLimit')}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Birth Benefit */}
              <div className="border border-gray-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2">
                  <Heart className="w-5 h-5 text-pink-500" />
                  <span>{t('maternity-benefits.birthLumpSumBenefit')}</span>
                </h3>

                <div className="flex justify-between py-2">
                  <span className="text-gray-600">
                    {childNumber <= 3 ? t(`maternity-benefits.childOrdinal${childNumber}Child`) : t('maternity-benefits.fourthPlusChild')}
                  </span>
                  <span className="font-bold text-green-600">{formatNumber(results.birthBenefit)}</span>
                </div>
                <div className="text-xs text-gray-500">
                  {formatMRP(birthBenefitMRP)}
                </div>
              </div>

              {/* Monthly Childcare Benefit */}
              <div className="border border-gray-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2">
                  <Baby className="w-5 h-5 text-blue-500" />
                  <span>{t('maternity-benefits.monthlyChildcareBenefitUpTo15')}</span>
                </h3>

                <div className="flex justify-between py-2">
                  <span className="text-gray-600">{t('maternity-benefits.monthly')}</span>
                  <span className="font-bold text-green-600">{formatNumber(results.monthlyChildcareBenefit)}</span>
                </div>
                <div className="text-xs text-gray-500">
                  {formatMRP(Math.round(childcareMRP * 100) / 100)}
                </div>
              </div>
            </div>
          )}

          {/* Total Summary */}
          <div className="mt-6 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4">
            <div className="flex justify-between items-center">
              <span className="text-lg font-semibold text-gray-900">
                {t('maternity-benefits.totalFirst15Years')}
              </span>
              <div className="flex items-center space-x-2">
                <Calculator className="w-5 h-5 text-green-600" />
                <span className="text-xl font-bold text-green-700">{formatNumber(results.totalFirstYearBenefits)}</span>
              </div>
            </div>
            <p className="text-sm text-gray-600 mt-1">
              {isEmployed
                ? t('maternity-benefits.includesLumpSumPlus18Months')
                : t('maternity-benefits.includesBirthBenefitPlus18Months')
              }
            </p>
          </div>
        </div>
      </div>

      <NextSteps calculatorId="maternity-benefits" />

      {/* Important Information */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-start space-x-3 mb-4">
          <Info className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-3">{t('maternity-benefits.importantInfo')}</h3>
            <div className="grid md:grid-cols-2 gap-6 text-sm text-gray-700">
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">{t('maternity-benefits.forEmployed')}</h4>
                <ul className="space-y-1 list-disc list-inside">
                  <li>{t('maternity-benefits.employedInfo1')}</li>
                  <li>{t('maternity-benefits.employedInfo2')}</li>
                  <li>{t('maternity-benefits.employedInfo3')}</li>
                  <li>{t('maternity-benefits.employedInfo4')}</li>
                  <li>{t('maternity-benefits.employedInfo5')}</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">{t('maternity-benefits.forUnemployed')}</h4>
                <ul className="space-y-1 list-disc list-inside">
                  <li>{t('maternity-benefits.unemployedInfo1')}</li>
                  <li>{t('maternity-benefits.unemployedInfo2')}</li>
                  <li>{t('maternity-benefits.unemployedInfo3')}</li>
                  <li>{t('maternity-benefits.unemployedInfo4')}</li>
                  <li>{t('maternity-benefits.unemployedInfo5')}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-green-50 rounded-lg p-4 mt-4">
          <div className="flex items-start space-x-2">
            <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-medium text-green-900 mb-1">
                {t('maternity-benefits.keyDifference')}
              </h4>
              <p className="text-green-800 text-sm">
                {t('maternity-benefits.keyDifferenceText')}
                <br />
                <strong>{t('maternity-benefits.mzp2025')}:</strong> {formatNumber(MZP)} • <strong>{t('maternity-benefits.mrp2025')}:</strong> {formatNumber(BENEFIT_MRP)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center space-x-2 mb-6">
          <Calendar className="w-5 h-5 text-pink-600" />
          <h2 className="text-xl font-semibold text-gray-900">{t('maternity-benefits.maternityLeaveKz2025')}</h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-6">
          <div className="bg-pink-50 rounded-lg p-5 border border-pink-100">
            <h3 className="font-semibold text-pink-900 mb-4 flex items-center space-x-2">
              <Clock className="w-4 h-4" />
              <span>{t('maternity-benefits.whenToStartLeave')}</span>
            </h3>
            <div className="space-y-3 text-sm text-pink-800">
              <div className="flex items-start space-x-2">
                <div className="w-6 h-6 bg-pink-200 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-pink-800">30</div>
                <div>
                  <strong>{t('maternity-benefits.week30')}</strong> - {t('maternity-benefits.week30Description')}
                </div>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-6 h-6 bg-pink-200 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-pink-800">27</div>
                <div>
                  <strong>{t('maternity-benefits.week28')}</strong> - {t('maternity-benefits.week28Description')}
                </div>
              </div>
              <p className="text-xs text-pink-600 mt-2 pt-2 border-t border-pink-200">
                {t('maternity-benefits.leaveStartNote')}
              </p>
            </div>
          </div>

          <div className="bg-blue-50 rounded-lg p-5 border border-blue-100">
            <h3 className="font-semibold text-blue-900 mb-4 flex items-center space-x-2">
              <Calendar className="w-4 h-4" />
              <span>{t('maternity-benefits.leaveDuration')}</span>
            </h3>
            <div className="space-y-3 text-sm text-blue-800">
              <div className="p-3 bg-white rounded-lg border border-blue-200">
                <div className="font-semibold text-blue-900">{t('maternity-benefits.normalPregnancy')}</div>
                <div className="text-lg font-bold text-blue-600 mt-1">{t('maternity-benefits.days126')}</div>
                <div className="text-xs">{t('maternity-benefits.days126Breakdown')}</div>
              </div>
              <div className="p-3 bg-white rounded-lg border border-blue-200">
                <div className="font-semibold text-blue-900">{t('maternity-benefits.complicatedMultiple')}</div>
                <div className="text-lg font-bold text-blue-600 mt-1">{t('maternity-benefits.days140')}</div>
                <div className="text-xs">{t('maternity-benefits.days140Breakdown')}</div>
              </div>
              <div className="p-3 bg-white rounded-lg border border-blue-200">
                <div className="font-semibold text-blue-900">{t('maternity-benefits.nuclearZone')}</div>
                <div className="text-lg font-bold text-blue-600 mt-1">{t('maternity-benefits.days170')}</div>
                <div className="text-xs">{t('maternity-benefits.days170Breakdown')}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-gray-50 to-slate-50 rounded-lg p-5 border border-gray-200 mb-6">
          <h3 className="font-semibold text-gray-900 mb-4">{t('maternity-benefits.leaveStructure')}</h3>
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 p-4 bg-white rounded-lg border-l-4 border-pink-400">
              <div className="text-xs text-gray-500 uppercase tracking-wide">{t('maternity-benefits.stage1')}</div>
              <div className="font-semibold text-gray-900 mt-1">{t('maternity-benefits.maternityLeave')}</div>
              <div className="text-sm text-gray-600 mt-2">{t('maternity-benefits.stage1Description')}</div>
              <div className="text-xs text-pink-600 mt-2">{t('maternity-benefits.stage1Payment')}</div>
            </div>
            <div className="flex items-center justify-center text-gray-400">
              <span className="hidden md:block">→</span>
              <span className="md:hidden">↓</span>
            </div>
            <div className="flex-1 p-4 bg-white rounded-lg border-l-4 border-blue-400">
              <div className="text-xs text-gray-500 uppercase tracking-wide">{t('maternity-benefits.stage2')}</div>
              <div className="font-semibold text-gray-900 mt-1">{t('maternity-benefits.childcareLeave')}</div>
              <div className="text-sm text-gray-600 mt-2">{t('maternity-benefits.stage2Description')}</div>
              <div className="text-xs text-blue-600 mt-2">{t('maternity-benefits.stage2Payment')}</div>
            </div>
            <div className="flex items-center justify-center text-gray-400">
              <span className="hidden md:block">→</span>
              <span className="md:hidden">↓</span>
            </div>
            <div className="flex-1 p-4 bg-white rounded-lg border-l-4 border-green-400">
              <div className="text-xs text-gray-500 uppercase tracking-wide">{t('maternity-benefits.stage3')}</div>
              <div className="font-semibold text-gray-900 mt-1">{t('maternity-benefits.returnToWork')}</div>
              <div className="text-sm text-gray-600 mt-2">{t('maternity-benefits.stage3Description')}</div>
              <div className="text-xs text-green-600 mt-2">{t('maternity-benefits.stage3Note')}</div>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="border border-gray-200 rounded-lg p-5">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center space-x-2">
              <FileText className="w-4 h-4 text-gray-600" />
              <span>{t('maternity-benefits.documentsRequired')}</span>
            </h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span>{t('maternity-benefits.document1')}</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span>{t('maternity-benefits.document2')}</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span>{t('maternity-benefits.document3')}</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span>{t('maternity-benefits.document4')}</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span>{t('maternity-benefits.document5')}</span>
              </div>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-5">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center space-x-2">
              <Building2 className="w-4 h-4 text-gray-600" />
              <span>{t('maternity-benefits.whereToApply')}</span>
            </h3>
            <div className="space-y-3 text-sm">
              <div className="p-3 bg-blue-50 rounded-lg">
                <div className="font-medium text-blue-900">{t('maternity-benefits.forEmployedApply')}:</div>
                <div className="text-blue-800 mt-1">
                  {t('maternity-benefits.employedApplyText')}
                </div>
              </div>
              <div className="p-3 bg-teal-50 rounded-lg">
                <div className="font-medium text-teal-900">{t('maternity-benefits.forUnemployedApply')}:</div>
                <div className="text-teal-800 mt-1">
                  {t('maternity-benefits.unemployedApplyText')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center space-x-2 mb-6">
          <Briefcase className="w-5 h-5 text-amber-600" />
          <h2 className="text-xl font-semibold text-gray-900">{t('maternity-benefits.workingWomenRights')}</h2>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-6">
          <div className="bg-green-50 rounded-lg p-4 border border-green-100">
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mb-3 flex-shrink-0">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <h3 className="font-semibold text-green-900 mb-2">{t('maternity-benefits.jobSecurity')}</h3>
            <p className="text-sm text-green-800">
              {t('maternity-benefits.jobSecurityText')}
            </p>
          </div>

          <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mb-3 flex-shrink-0">
              <CheckCircle className="w-5 h-5 text-blue-600" />
            </div>
            <h3 className="font-semibold text-blue-900 mb-2">{t('maternity-benefits.dismissalProhibition')}</h3>
            <p className="text-sm text-blue-800">
              {t('maternity-benefits.dismissalProhibitionText')}
            </p>
          </div>

          <div className="bg-amber-50 rounded-lg p-4 border border-amber-100">
            <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center mb-3 flex-shrink-0">
              <CheckCircle className="w-5 h-5 text-amber-600" />
            </div>
            <h3 className="font-semibold text-amber-900 mb-2">{t('maternity-benefits.earlyReturn')}</h3>
            <p className="text-sm text-amber-800">
              {t('maternity-benefits.earlyReturnText')}
            </p>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-5">
          <h3 className="font-semibold text-gray-900 mb-4">{t('maternity-benefits.faqTitle')}</h3>
          <div className="space-y-4">
            <div>
              <h4 className="font-medium text-gray-900 mb-1">{t('maternity-benefits.faq1Question')}</h4>
              <p className="text-sm text-gray-700">
                {t('maternity-benefits.faq1Answer')}
              </p>
            </div>
            <div>
              <h4 className="font-medium text-gray-900 mb-1">{t('maternity-benefits.faq2Question')}</h4>
              <p className="text-sm text-gray-700">
                {t('maternity-benefits.faq2Answer')}
              </p>
            </div>
            <div>
              <h4 className="font-medium text-gray-900 mb-1">{t('maternity-benefits.faq3Question')}</h4>
              <p className="text-sm text-gray-700">
                {t('maternity-benefits.faq3Answer')}
              </p>
            </div>
            <div>
              <h4 className="font-medium text-gray-900 mb-1">{t('maternity-benefits.faq4Question')}</h4>
              <p className="text-sm text-gray-700">
                {t('maternity-benefits.faq4Answer')}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-gradient-to-r from-pink-50 to-rose-50 rounded-xl shadow-sm border border-pink-200 p-6">
        <h3 className="text-lg font-semibold text-pink-900 mb-4">{t('maternity-benefits.stepByStepGuide')}</h3>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-white rounded-lg border border-pink-100">
            <div className="w-10 h-10 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-3 flex-shrink-0">
              <span className="text-pink-600 font-bold">1</span>
            </div>
            <h4 className="font-semibold text-gray-900 mb-1 text-sm">{t('maternity-benefits.step1Title')}</h4>
            <p className="text-xs text-gray-600">
              {t('maternity-benefits.step1Description')}
            </p>
          </div>
          <div className="text-center p-4 bg-white rounded-lg border border-pink-100">
            <div className="w-10 h-10 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-3 flex-shrink-0">
              <span className="text-pink-600 font-bold">2</span>
            </div>
            <h4 className="font-semibold text-gray-900 mb-1 text-sm">{t('maternity-benefits.step2Title')}</h4>
            <p className="text-xs text-gray-600">
              {t('maternity-benefits.step2Description')}
            </p>
          </div>
          <div className="text-center p-4 bg-white rounded-lg border border-pink-100">
            <div className="w-10 h-10 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-3 flex-shrink-0">
              <span className="text-pink-600 font-bold">3</span>
            </div>
            <h4 className="font-semibold text-gray-900 mb-1 text-sm">{t('maternity-benefits.step3Title')}</h4>
            <p className="text-xs text-gray-600">
              {t('maternity-benefits.step3Description')}
            </p>
          </div>
          <div className="text-center p-4 bg-white rounded-lg border border-pink-100">
            <div className="w-10 h-10 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-3 flex-shrink-0">
              <span className="text-pink-600 font-bold">4</span>
            </div>
            <h4 className="font-semibold text-gray-900 mb-1 text-sm">{t('maternity-benefits.step4Title')}</h4>
            <p className="text-xs text-gray-600">
              {t('maternity-benefits.step4Description')}
            </p>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <PageGuide guide={maternityBenefitsGuide} />
      <CalculatorExamples calculatorId="maternity-benefits" />
      <MethodologySection calculatorId="maternity-benefits" />
      <FAQSection
        title={t('maternity-benefits.faqTitle')}
        items={[
          { question: t('maternity-benefits.faq.q1'), answer: t('maternity-benefits.faq.a1') },
          { question: t('maternity-benefits.faq.q7'), answer: t('maternity-benefits.faq.a7') },
          { question: t('maternity-benefits.faq.q8'), answer: t('maternity-benefits.faq.a8') },
          { question: t('maternity-benefits.faq.q2'), answer: t('maternity-benefits.faq.a2') },
          { question: t('maternity-benefits.faq.q6'), answer: t('maternity-benefits.faq.a6') },
          { question: t('maternity-benefits.faq.q3'), answer: t('maternity-benefits.faq.a3') },
          { question: t('maternity-benefits.faq.q4'), answer: t('maternity-benefits.faq.a4') },
          { question: t('maternity-benefits.faq.q5'), answer: t('maternity-benefits.faq.a5') }
        ]}
        sources={[
          { title: t('maternity-benefits.sources.socialCode'), url: `https://adilet.zan.kz/${i18n.language === 'kk' ? 'kaz' : 'rus'}/docs/K2300000224` },
          { title: t('maternity-benefits.sources.gfss'), url: 'https://gfss.kz/' },
        ]}
      />

      {/* Диаграмма структуры */}
      {results && results.totalFirstYearBenefits > 0 && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: t('maternity-benefits.maternityLumpSum'), value: results.maternityBenefit },
              { name: t('maternity-benefits.birthLumpSumBenefit'), value: results.birthBenefit },
            ].filter(item => item.value > 0)}
            title={t('maternity-benefits.chartTitle')}
          />
        </div>
      )}

      {/* Экспорт результатов */}
      {results && results.totalFirstYearBenefits > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('maternity-benefits.title'),
              subtitle: t('maternity-benefits.subtitle'),
              sections: [
                {
                  title: t('maternity-benefits.results'),
                  data: [
                    { label: t('maternity-benefits.maternityLumpSum'), value: `${results.maternityBenefit.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('maternity-benefits.birthLumpSumBenefit'), value: `${results.birthBenefit.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('maternity-benefits.totalFirst15Years'), value: `${results.totalFirstYearBenefits.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                  ]
                }
              ],
              footer: t('maternity-benefits.exportFooter')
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
        calculatorTitle={t('maternity-benefits.embedTitle')}
      />
      <LastUpdated calculatorId="maternity-benefits" />
    </div>
  );
}
