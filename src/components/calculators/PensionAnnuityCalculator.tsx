import React, { useState, useMemo } from 'react';
import { Shield, Calculator, Users, DollarSign, TrendingUp, Info, AlertTriangle, Clock, Target, Heart, CheckCircle, XCircle, BarChart3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TopNote } from '../ui/TopNote';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { PageGuide } from '../ui/PageGuide';
import { pensionAnnuityGuide } from '../../data/guides/pension-annuity';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { TaxPieChart, TrendLineChart, ComparisonBarChart } from '../ui/ChartComponents';
import { ScenarioComparison } from '../ui/ScenarioComparison';
import { pluralize, unitWord, unitWordGenitive } from '../../utils/pluralize';
import { decimalComma, NUMBER_LOCALE } from '../../utils/localeFormat';
import { PM, BUDGET_YEAR, MIN_PENSION } from '../../data/budgetConstants';
import { NextSteps } from '../ui/NextSteps';

export default function PensionAnnuityCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState<string>('55');
  const [currentAccumulations, setCurrentAccumulations] = useState<string>('5000000');
  const [insuranceCompany, setInsuranceCompany] = useState<string>('halyk-life');

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через
  // useState(нули) + useEffect: пререндер сохраняет страницу уже с числами, и
  // если первый клиентский рендер отдаёт нули — гидратация падает (#418/#425).
  const EMPTY_RESULTS = {
    // Базовые показатели
    sufficientAmount: 0,
    isSufficientForAnnuity: false,
    shortfall: 0,

    // Аннуитетные расчеты
    monthlyAnnuityPayment: 0,
    lifeExpectancy: 0,
    totalPayoutsLifetime: 0,

    // Сравнение с ЕНПФ
    enpfMonthlyPayment: 0,
    enpfPayoutPeriod: 19,
    enpfTotalPayouts: 0,

    // Анализ эффективности
    annuityAdvantage: 0,
    isAnnuityBetter: false,
    breakEvenAge: 0,

    // Дополнительная информация
    breakEvenWithinLife: false,
    retirementAge: 0,
    startAge: 0,
    isAgeEligible: false,
    annuityFactor: 0
  };

  // ПМ, минимальная пенсия и год — из закона о бюджете текущего года (data/budgetConstants)
  // Условие аннуитета — СК РК ст. 220 п. 1 пп. 4 (с 45 лет) и ст. 225 п. 2: накоплений
  // должно хватить на пожизненную выплату не ниже 70 % прожиточного минимума на 1 января.
  // Точную сумму считает страховщик по своим тарифам; здесь — оценка тем же аннуитетным
  // фактором, что и сама выплата. Раньше тут стояла таблица ПМД ЕНПФ (ПП № 422), но ПМД
  // по ст. 220 п. 3 — порог для единовременных выплат на жильё и лечение, а не для
  // аннуитета: женщине 55 лет калькулятор требовал 19,95 млн вместо ~7,5 млн.
  const MIN_ANNUITY_PAYMENT_SHARE_OF_PM = 0.7;
  const CURRENT_YEAR = BUDGET_YEAR;
  // График выплат ЕНПФ (ПП РК от 30.06.2023 № 521, Методика п. 4–6, приложение): первый год —
  // 6,5 % накоплений, далее +5 % ежегодно, до исчерпания счёта (не менее 70 % ПМ). Срок выплат
  // не задан правилами — он зависит от доходности счёта; для ориентира считаем при 6 % годовых
  // (то же допущение, что в PensionCalculator). Прежняя модель «накопления / 19 лет» в правилах отсутствует.
  const ENPF_PAYOUT_RATE_FIRST_YEAR = 0.065;
  const ENPF_INDEXATION = 0.05;
  const ENPF_ASSUMED_RETURN = 0.06;

  /** Симуляция графика ЕНПФ: годы до исчерпания и сумма выплат. */
  const simulateEnpf = (accumulations: number) => {
    if (accumulations <= 12 * MIN_PENSION) {
      return { monthlyFirstYear: accumulations / 12, years: 1, total: accumulations };
    }
    const monthlyFirstYear = Math.max(accumulations * ENPF_PAYOUT_RATE_FIRST_YEAR / 12, 0.7 * PM);
    let balance = accumulations;
    let total = 0;
    let years = 0;
    let monthly = monthlyFirstYear;
    while (balance > 0 && years < 60) {
      const yearly = Math.min(monthly * 12, balance);
      total += yearly;
      balance = (balance - yearly) * (1 + ENPF_ASSUMED_RETURN);
      years += 1;
      monthly *= 1 + ENPF_INDEXATION;
      if (balance < 0.7 * PM) { total += balance; balance = 0; }
    }
    return { monthlyFirstYear, years, total };
  };

  // Возраст, который действует в году, когда человек его достигает. Месяц рождения неизвестен —
  // считаем по первому полугодию (как в PensionCalculator).
  const ageBySchedule = (birthYear: number, steps: number[], requiredInYear: (y: number) => number) =>
    steps.find(a => requiredInYear(birthYear + Math.floor(a)) <= a) ?? steps[steps.length - 1];

  // Пенсионный возраст — с него ЕНПФ начинает выплаты (СК ст. 220 п. 1 пп. 1, ст. 207 п. 1): мужчины 63;
  // женщины 61 до 2027 г., затем по полгода в год до 63 в 2031. Раньше для женщин было 61 при любом годе рождения.
  const getRetirementAge = (birthYear: number, gender: 'male' | 'female') => (gender === 'male'
    ? 63
    : ageBySchedule(birthYear, [61, 61.5, 62, 62.5, 63], y => (y <= 2027 ? 61 : y >= 2031 ? 63 : 61 + (y - 2027) * 0.5)));

  // Первая выплата по аннуитету — не ранее 55 лет у мужчин, у женщин 53 до 2027 г., затем по полгода
  // в год до 55 в 2031 (СК ст. 226 п. 12). Раньше выплата считалась сразу с текущего возраста.
  const getAnnuityStartAge = (birthYear: number, gender: 'male' | 'female') => (gender === 'male'
    ? 55
    : ageBySchedule(birthYear, [53, 53.5, 54, 54.5, 55], y => (y <= 2027 ? 53 : y >= 2031 ? 55 : 53 + (y - 2027) * 0.5)));
  // Договор пенсионного аннуитета — с 45 лет (СК ст. 220 п. 1 пп. 4)
  const ANNUITY_MIN_CONTRACT_AGE = 45;
  const DISCOUNT_RATE_YEAR = 0.03;

  // Ориентировочный возраст дожития. ЭТО ПРИБЛИЖЕНИЕ, а не актуарная таблица:
  // отталкивается от средней продолжительности жизни в РК и слегка растёт с
  // возрастом (чем дольше человек уже прожил, тем выше ожидаемый возраст
  // дожития — обычное свойство таблиц смертности).
  // Прежняя версия давала разрыв: мужчина 54 лет → 69,5, а 55 лет → 75, то
  // есть +5,5 года за один день рождения, и дальше плато ровно на 75. Это
  // скачком меняло аннуитетный фактор и, значит, размер выплаты.
  const LIFE_EXPECTANCY = { male: 71.33, female: 79.42 } as const;
  const getLifeExpectancy = (currentAge: number, gender: 'male' | 'female') => {
    // Ожидаемая продолжительность жизни при рождении, БНС за 2024 год: мужчины 71,33, женщины 79,42
    // (stat.gov.kz, 2025). Раньше стояли 69,5 / 77,2 — данные прошлых лет.
    const baseLifeExpectancy = gender === 'male' ? LIFE_EXPECTANCY.male : LIFE_EXPECTANCY.female;
    const slope = gender === 'male' ? 0.35 : 0.25;
    const expected = baseLifeExpectancy + Math.max(0, currentAge - 45) * slope;
    // Функция непрерывна и монотонна: ступенек на границах возрастов нет.
    return Number(Math.max(baseLifeExpectancy, expected).toFixed(1));
  };

  // Аннуитетный фактор (упрощенный расчет)
  const calculateAnnuityFactor = (currentAge: number, gender: 'male' | 'female') => {
    const lifeExpectancy = getLifeExpectancy(currentAge, gender);
    const remainingYears = Math.max(1, lifeExpectancy - currentAge);
    const monthsRemaining = remainingYears * 12;

    // Учитываем дисконтирование (примерно 3% годовых)
    const discountRate = 0.03 / 12; // Месячная ставка

    // Формула приведенной стоимости аннуитета
    return (1 - Math.pow(1 + discountRate, -monthsRemaining)) / discountRate;
  };

  // Страховые компании, работающие с пенсионным аннуитетом.
  // РАНЬШЕ у каждой стоял свой annuityRate (0.95 / 0.98 / 0.92) и выводился
  // как «Коэффициент: X% — какой процент от расчётной суммы выплачивает
  // страховая». Источника у этих чисел не было ни в реестре констант, ни где
  // либо ещё: выдуманная количественная характеристика названных компаний,
  // которая ещё и меняла результат расчёта. Убрано. Расчёт теперь не зависит
  // от выбора компании; фактические условия аннуитета даёт только сам
  // страховщик по запросу.
  const insuranceCompanies = [
    {
      id: 'halyk-life',
      name: t('pension-annuity.companies.halykLife.name'),
      description: t('pension-annuity.companies.halykLife.description'),
      features: [
        t('pension-annuity.companies.halykLife.features.0'),
        t('pension-annuity.companies.halykLife.features.1'),
        t('pension-annuity.companies.halykLife.features.2')
      ]
    },
    {
      id: 'nomad-life',
      name: t('pension-annuity.companies.nomadLife.name'),
      description: t('pension-annuity.companies.nomadLife.description'),
      features: [
        t('pension-annuity.companies.nomadLife.features.0'),
        t('pension-annuity.companies.nomadLife.features.1'),
        t('pension-annuity.companies.nomadLife.features.2')
      ]
    },
    {
      id: 'kazkommerts-life',
      name: t('pension-annuity.companies.kazkommertsLife.name'),
      description: t('pension-annuity.companies.kazkommertsLife.description'),
      features: [
        t('pension-annuity.companies.kazkommertsLife.features.0'),
        t('pension-annuity.companies.kazkommertsLife.features.1'),
        t('pension-annuity.companies.kazkommertsLife.features.2')
      ]
    }
  ];

  const calculatePensionAnnuity = () => {
    const currentAge = parseInt(age) || 0;
    const accumulations = parseFloat(currentAccumulations) || 0;

    if (currentAge === 0 || accumulations === 0) {
      return EMPTY_RESULTS;
    }

    // Определение пенсионного возраста
    const birthYear = CURRENT_YEAR - currentAge;
    const retirementAge = getRetirementAge(birthYear, gender);

    // Выплаты начинаются с max(текущий возраст, возраст по ст. 226 п. 12); до этого премия «работает» под 3%.
    const startAge = Math.max(currentAge, getAnnuityStartAge(birthYear, gender));
    const deferralYears = startAge - currentAge;
    const deferralDiscount = Math.pow(1 + DISCOUNT_RATE_YEAR, -deferralYears);
    const startLifeExpectancy = getLifeExpectancy(startAge, gender);
    // Приведённая на сегодня стоимость 1 ₸ ежемесячной выплаты, начиная со startAge
    const annuityFactor = calculateAnnuityFactor(startAge, gender) * deferralDiscount;

    // Проверка достаточности: выплата не ниже 70 % ПМ (СК ст. 225 п. 2) и возраст от 45 лет (ст. 220 п. 1 пп. 4)
    const isAgeEligible = currentAge >= ANNUITY_MIN_CONTRACT_AGE;
    const sufficientAmount = Math.round(MIN_ANNUITY_PAYMENT_SHARE_OF_PM * PM * annuityFactor);
    const isSufficientForAnnuity = isAgeEligible && accumulations >= sufficientAmount;
    const shortfall = Math.max(0, sufficientAmount - accumulations);


    // Расчет ежемесячного аннуитетного платежа
    let monthlyAnnuityPayment = 0;
    if (isSufficientForAnnuity && annuityFactor > 0) {
      monthlyAnnuityPayment = accumulations / annuityFactor;
    }

    // Общие выплаты за всю жизнь (теоретические) — с начала выплат до ожидаемого возраста дожития
    const remainingLifeMonths = Math.max(0, (startLifeExpectancy - startAge) * 12);
    const totalPayoutsLifetime = monthlyAnnuityPayment * remainingLifeMonths;

    // Сравнение с ЕНПФ: выплаты по графику ЕНПФ начинаются с пенсионного возраста, до него счёт растёт
    // по той же допущенной доходности 6%. Раньше считалось, что ЕНПФ платит с текущего возраста.
    const enpfYearsToStart = Math.max(0, retirementAge - currentAge);
    const enpf = simulateEnpf(accumulations * Math.pow(1 + ENPF_ASSUMED_RETURN, enpfYearsToStart));
    const enpfPayoutPeriod = enpf.years;           // лет до исчерпания при допущении доходности
    const enpfMonthlyPayment = enpf.monthlyFirstYear; // выплата первого года (далее +5 %/год)
    const enpfTotalPayouts = enpf.total;

    // Анализ эффективности
    const annuityAdvantage = totalPayoutsLifetime - enpfTotalPayouts;
    const isAnnuityBetter = annuityAdvantage > 0;

    // Возраст, к которому аннуитет выплатит столько же, сколько ЕНПФ за всё время. Раньше здесь стоял
    // возраст исчерпания счёта в ЕНПФ (текущий + годы выплат) — это другая величина: «после 72 лет»
    // при фактическом пересечении около 85 лет.
    const breakEvenAge = monthlyAnnuityPayment > 0 ? startAge + enpfTotalPayouts / (monthlyAnnuityPayment * 12) : 0;
    const breakEvenWithinLife = breakEvenAge > 0 && breakEvenAge <= startLifeExpectancy;

    return {
      sufficientAmount,
      isSufficientForAnnuity,
      shortfall: Math.round(shortfall),
      monthlyAnnuityPayment: Math.round(monthlyAnnuityPayment),
      lifeExpectancy: Number(startLifeExpectancy.toFixed(1)),
      totalPayoutsLifetime: Math.round(totalPayoutsLifetime),
      enpfMonthlyPayment: Math.round(enpfMonthlyPayment),
      enpfPayoutPeriod,
      enpfTotalPayouts: Math.round(enpfTotalPayouts),
      annuityAdvantage: Math.round(annuityAdvantage),
      isAnnuityBetter,
      breakEvenAge: Math.round(breakEvenAge),
      breakEvenWithinLife,
      retirementAge,
      startAge,
      isAgeEligible,
      annuityFactor: Number(annuityFactor.toFixed(2))
    };
  };

  // Синхронный расчёт: значения готовы уже на ПЕРВОМ рендере, поэтому
  // клиентская разметка совпадает с пререндеренной и гидратация проходит.
  const results = useMemo(
    calculatePensionAnnuity,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gender, age, currentAccumulations, insuranceCompany]
  );

  const formatNumber = (num: number) => {
    return num.toLocaleString('ru-KZ') + '\u00A0₸';
  };

  const selectedCompany = insuranceCompanies.find(c => c.id === insuranceCompany);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('pension-annuity.title')}</h1>
            <p className="text-gray-600">{t('pension-annuity.description')}</p>
          </div>
        </div>
      </div>

      {/* Important Warning */}
      <TopNote className="mb-8 bg-amber-50 border border-amber-200 rounded-xl p-6">
        <div className="flex items-start space-x-3">
          <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-semibold text-amber-900 mb-2">
              {t('pension-annuity.warning.title')}
            </h2>
            <div className="text-amber-800 space-y-2">
              <p>
                {t('pension-annuity.warning.paragraph1')}
              </p>
              <p>
                {t('pension-annuity.warning.paragraph2')}
              </p>
            </div>
          </div>
        </div>
      </TopNote>

      <QuickAnswer calculatorId="pension-annuity" />
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Input Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension-annuity.inputs.title')}</h2>

          <div className="space-y-6">
            {/* Gender */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                {t('pension-annuity.inputs.gender.label')}
              </label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setGender('male')}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    gender === 'male'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-600'
                  }`}
                >
                  <Users className="w-5 h-5 mx-auto mb-2" />
                  <div className="font-medium">{t('pension-annuity.inputs.gender.male')}</div>
                  <div className="text-xs text-gray-600 mt-1">{t('pension-annuity.inputs.gender.pensionFrom')} 63 {i18n.language === 'kk' ? t('pension-annuity.inputs.gender.years') : 'лет'}</div>
                </button>
                <button
                  onClick={() => setGender('female')}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    gender === 'female'
                      ? 'border-pink-500 bg-pink-50 text-pink-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-600'
                  }`}
                >
                  <Heart className="w-5 h-5 mx-auto mb-2" />
                  <div className="font-medium">{t('pension-annuity.inputs.gender.female')}</div>
                  <div className="text-xs text-gray-600 mt-1">{t('pension-annuity.inputs.gender.pensionFrom')} 61 {i18n.language === 'kk' ? t('pension-annuity.inputs.gender.years') : 'года'}</div>
                </button>
              </div>
            </div>

            {/* Age */}
            <div>
              <label htmlFor="age" className="block text-sm font-medium text-gray-700 mb-2">
                {t('pension-annuity.inputs.age.label')}
              </label>
              <div className="relative">
                <input
                  type="number"
                  id="age"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder={t('pension-annuity.inputs.age.placeholder')}
                  min="45"
                  max="70"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">{t('pension-annuity.inputs.age.years')}</span>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {t('pension-annuity.inputs.age.hint')}
              </p>
            </div>

            {/* Current Accumulations */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('pension-annuity.inputs.accumulations.label')}
              </label>
              <RangeSlider
                ariaLabel={t('pension-annuity.inputs.accumulations.label')}
                value={parseFloat(currentAccumulations) || 0}
                onChange={(val) => setCurrentAccumulations(String(val))}
                min={1000000}
                max={50000000}
                step={500000}
                formatValue={(v) => `${v.toLocaleString(NUMBER_LOCALE)}\u00A0₸`}
                color="#3b82f6"
              />
              <div className="relative mt-3">
                <input
                  type="number"
                  id="currentAccumulations"
                  value={currentAccumulations}
                  onChange={(e) => setCurrentAccumulations(e.target.value)}
                  placeholder={t('pension-annuity.inputs.accumulations.placeholder')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸</span>
                </div>
              </div>
            </div>

            {/* Insurance Company */}
            <div>
              <label htmlFor="insuranceCompany" className="block text-sm font-medium text-gray-700 mb-2">
                {t('pension-annuity.inputs.insuranceCompany.label')}
              </label>
              <select
                id="insuranceCompany"
                value={insuranceCompany}
                onChange={(e) => setInsuranceCompany(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              >
                {insuranceCompanies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
              {selectedCompany && (
                <div className="mt-2 p-3 bg-blue-50 rounded">
                  <p className="text-sm text-blue-800">{selectedCompany.description}</p>
                  <div className="text-xs text-blue-700 mt-1 space-y-1">
                    {selectedCompany.features.map((feature, index) => (
                      <div key={index}>• {feature}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-blue-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-blue-900 mb-2">
                {t('pension-annuity.inputs.sufficientAmount.label')}
              </h3>
              <div className="text-blue-800">
                <strong>{results.sufficientAmount > 0 ? formatNumber(results.sufficientAmount) : '—'}</strong>
              </div>
              <p className="text-xs text-blue-700 mt-1">
                {t('pension-annuity.inputs.sufficientAmount.hint')}
              </p>
              <p className="text-xs text-blue-700 mt-2 border-t border-blue-200 pt-2">
                {t('pension-annuity.inputs.sufficientAmount.disclaimer2026')}
              </p>
            </div>
          </div>
        </div>

        {/* Results Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension-annuity.results.title')}</h2>

          <div className="space-y-6">
            {/* Eligibility Status */}
            <div className={`bg-gradient-to-r rounded-lg p-4 sm:p-6 border-2 min-w-0 ${
              results.isSufficientForAnnuity
                ? 'from-green-50 to-emerald-50 border-green-300'
                : 'from-red-50 to-pink-50 border-red-300'
            }`}>
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-2 sm:space-y-0 mb-2">
                <span className="text-lg font-semibold text-gray-900">
                  {t('pension-annuity.results.eligibility.label')}
                </span>
                <div className="flex items-center space-x-2 flex-shrink-0">
                  {results.isSufficientForAnnuity ? (
                    <CheckCircle className="w-8 h-8 text-green-600" />
                  ) : (
                    <XCircle className="w-8 h-8 text-red-600" />
                  )}
                  <span className={`text-2xl font-bold ${
                    results.isSufficientForAnnuity ? 'text-green-700' : 'text-red-700'
                  }`}>
                    {results.isSufficientForAnnuity ? t('pension-annuity.results.eligibility.available') : t('pension-annuity.results.eligibility.unavailable')}
                  </span>
                </div>
              </div>
              <div className="text-sm text-gray-600 break-words">
                {results.isSufficientForAnnuity
                  ? t('pension-annuity.results.eligibility.sufficientMessage')
                  : !results.isAgeEligible
                    ? t('pension-annuity.results.eligibility.ageMessage')
                    : t('pension-annuity.results.eligibility.insufficientMessage', { amount: formatNumber(results.shortfall) })
                }
              </div>
            </div>

            {/* Current Status */}
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">{t('pension-annuity.results.yourAccumulations')}</span>
                <span className="font-semibold text-gray-900">{formatNumber(parseFloat(currentAccumulations) || 0)}</span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">{t('pension-annuity.results.sufficientAmount')}</span>
                <span className="font-semibold text-gray-900">{formatNumber(results.sufficientAmount)}</span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">{t('pension-annuity.results.payoutStart')}</span>
                <span className="font-semibold text-gray-900 text-right">{t('pension-annuity.results.payoutStartValue', { annuity: decimalComma(String(results.startAge)), annuityUnit: unitWordGenitive(i18n.language, results.startAge, 'year', ''), enpf: decimalComma(String(results.retirementAge)), enpfUnit: unitWordGenitive(i18n.language, results.retirementAge, 'year', '') })}</span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">{t('pension-annuity.results.lifeExpectancy')}</span>
                <span className="font-semibold text-gray-900">{results.lifeExpectancy.toLocaleString(NUMBER_LOCALE)} {i18n.language === 'kk' ? t('pension-annuity.results.years') : Number.isInteger(results.lifeExpectancy) ? pluralize(i18n.language, results.lifeExpectancy, 'год', 'года', 'лет') : 'года'}</span>
              </div>

              <div className="flex justify-between items-center py-2">
                <span className="text-gray-600">{t('pension-annuity.results.insuranceCompany')}</span>
                <span className="font-semibold text-gray-900">{selectedCompany?.name}</span>
              </div>
            </div>

            {/* Annuity Payments */}
            {results.isSufficientForAnnuity && (
              <div className="bg-gradient-to-r from-blue-50 to-cyan-50 rounded-lg p-4 sm:p-6 min-w-0">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-2 sm:space-y-0 mb-2">
                  <span className="text-lg font-semibold text-gray-900">{t('pension-annuity.results.monthlyPayment')}</span>
                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <Target className="w-6 h-6 text-blue-600" />
                    <span className="text-xl sm:text-2xl font-bold text-blue-700 break-all">{formatNumber(results.monthlyAnnuityPayment)}</span>
                  </div>
                </div>
                <div className="text-sm text-gray-600">
                  {t('pension-annuity.results.guaranteedPayment')}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <NextSteps calculatorId="pension-annuity" />

      {/* Comparison Section */}
      {results.isSufficientForAnnuity && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-6 break-words">{t('pension-annuity.comparison.title')}</h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Annuity Option */}
            <div className="border border-blue-200 rounded-lg p-4 sm:p-6 bg-blue-50 min-w-0">
              <h3 className="font-semibold text-blue-900 mb-4 flex items-center space-x-2">
                <Shield className="w-5 h-5" />
                <span>{t('pension-annuity.comparison.annuity.title')}</span>
              </h3>
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:justify-between space-y-1 sm:space-y-0">
                  <span className="text-sm text-blue-700">{t('pension-annuity.comparison.annuity.monthlyPayment')}</span>
                  <span className="font-semibold text-blue-900 break-all">{formatNumber(results.monthlyAnnuityPayment)}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:justify-between space-y-1 sm:space-y-0">
                  <span className="text-sm text-blue-700">{t('pension-annuity.comparison.annuity.payoutPeriod')}</span>
                  <span className="font-semibold text-blue-900">{t('pension-annuity.comparison.annuity.lifetime')}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:justify-between space-y-1 sm:space-y-0">
                  <span className="text-sm text-blue-700">{t('pension-annuity.comparison.annuity.totalPayouts')}</span>
                  <span className="font-semibold text-blue-900 break-all">{formatNumber(results.totalPayoutsLifetime)}</span>
                </div>
                <div className="mt-4 pt-3 border-t border-blue-200">
                  <div className="text-xs text-blue-700 space-y-1">
                    <div>{t('pension-annuity.comparison.annuity.pros.0')}</div>
                    <div>{t('pension-annuity.comparison.annuity.pros.1')}</div>
                    <div>{t('pension-annuity.comparison.annuity.pros.2')}</div>
                    <div>{t('pension-annuity.comparison.annuity.cons.0')}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* ENPF Option */}
            <div className="border border-gray-200 rounded-lg p-4 sm:p-6 bg-gray-50 min-w-0">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center space-x-2">
                <Clock className="w-5 h-5" />
                <span>{t('pension-annuity.comparison.enpf.title')}</span>
              </h3>
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:justify-between space-y-1 sm:space-y-0">
                  <span className="text-sm text-gray-600">{t('pension-annuity.comparison.enpf.monthlyPayment')}</span>
                  <span className="font-semibold text-gray-900 break-all">{formatNumber(results.enpfMonthlyPayment)}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:justify-between space-y-1 sm:space-y-0">
                  <span className="text-sm text-gray-600">{t('pension-annuity.comparison.enpf.payoutPeriod')}</span>
                  <span className="font-semibold text-gray-900">{results.enpfPayoutPeriod} {unitWord(i18n.language, results.enpfPayoutPeriod, 'year', t('pension-annuity.comparison.enpf.years'))}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:justify-between space-y-1 sm:space-y-0">
                  <span className="text-sm text-gray-600">{t('pension-annuity.comparison.enpf.totalPayouts')}</span>
                  <span className="font-semibold text-gray-900 break-all">{formatNumber(results.enpfTotalPayouts)}</span>
                </div>
                <div className="mt-4 pt-3 border-t border-gray-200">
                  <div className="text-xs text-gray-600 space-y-1">
                    <div>{t('pension-annuity.comparison.enpf.pros.0')}</div>
                    <div>{t('pension-annuity.comparison.enpf.pros.1')}</div>
                    <div>{t('pension-annuity.comparison.enpf.pros.2')}</div>
                    <div>{t('pension-annuity.comparison.enpf.cons.0')}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Advantage Analysis */}
          <div className="mt-6">
            <div className={`rounded-lg p-4 ${
              results.isAnnuityBetter
                ? 'bg-green-50 border border-green-200'
                : 'bg-amber-50 border border-amber-200'
            }`}>
              <div className="flex items-start space-x-2">
                <TrendingUp className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                  results.isAnnuityBetter ? 'text-green-600' : 'text-amber-600'
                }`} />
                <div>
                  <h3 className={`font-medium mb-1 ${
                    results.isAnnuityBetter ? 'text-green-900' : 'text-amber-900'
                  }`}>
                    {results.isAnnuityBetter ? t('pension-annuity.comparison.advantage.annuityBetter') : t('pension-annuity.comparison.advantage.enpfBetter')}
                  </h3>
                  <p className={`text-sm ${
                    results.isAnnuityBetter ? 'text-green-800' : 'text-amber-800'
                  }`}>
                    {results.isAnnuityBetter
                      ? t('pension-annuity.comparison.advantage.annuityBetterMessage', { amount: formatNumber(Math.abs(results.annuityAdvantage)) })
                      : results.breakEvenWithinLife
                        ? t('pension-annuity.comparison.advantage.enpfBetterMessage', { amount: formatNumber(Math.abs(results.annuityAdvantage)), age: results.breakEvenAge, ageUnit: unitWordGenitive(i18n.language, results.breakEvenAge, 'year', '') })
                        : t('pension-annuity.comparison.advantage.enpfBetterNoCatchUp', { amount: formatNumber(Math.abs(results.annuityAdvantage)), life: results.lifeExpectancy.toLocaleString(NUMBER_LOCALE), lifeUnit: unitWord(i18n.language, results.lifeExpectancy, 'year', '') })
                    }
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Insurance Companies Comparison */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension-annuity.companiesComparison.title')}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {insuranceCompanies.map((company) => (
            <div key={company.id} className={`border-2 rounded-lg p-4 transition-all ${
              insuranceCompany === company.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300 text-gray-600'
            }`}>
              <h3 className="font-semibold text-gray-900 mb-2">{company.name}</h3>
              <p className="text-sm text-gray-600 mb-3 break-words">{company.description}</p>
              <div className="text-xs text-gray-500 space-y-1">
                {company.features.map((feature, index) => (
                  <div key={index} className="break-words">• {feature}</div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-800">
            {t('pension-annuity.companiesComparison.coefficientExplanation')}
          </p>
        </div>
      </div>

      {/* Key Factors */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension-annuity.keyFactors.title')}</h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <div>
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2">
              <Shield className="w-5 h-5 text-blue-600" />
              <span>{t('pension-annuity.keyFactors.forAnnuity.title')}</span>
            </h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="break-words">{t('pension-annuity.keyFactors.forAnnuity.point1')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="break-words">{t('pension-annuity.keyFactors.forAnnuity.point2')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="break-words">{t('pension-annuity.keyFactors.forAnnuity.point3')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="break-words">{t('pension-annuity.keyFactors.forAnnuity.point4')}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2">
              <Clock className="w-5 h-5 text-gray-600" />
              <span>{t('pension-annuity.keyFactors.forEnpf.title')}</span>
            </h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-gray-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="break-words">{t('pension-annuity.keyFactors.forEnpf.point1')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-gray-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="break-words">{t('pension-annuity.keyFactors.forEnpf.point2')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-gray-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="break-words">{t('pension-annuity.keyFactors.forEnpf.point3')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-gray-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="break-words">{t('pension-annuity.keyFactors.forEnpf.point4')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Risk Analysis */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension-annuity.riskAnalysis.title')}</h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <div className="bg-red-50 rounded-lg p-4">
            <h3 className="font-semibold text-red-900 mb-3">{t('pension-annuity.riskAnalysis.annuityRisks.title')}</h3>
            <div className="space-y-1 text-sm text-red-800">
              <div>• {t('pension-annuity.riskAnalysis.annuityRisks.risk1')}</div>
              <div>• {t('pension-annuity.riskAnalysis.annuityRisks.risk2')}</div>
              <div>• {t('pension-annuity.riskAnalysis.annuityRisks.risk3')}</div>
              <div>• {t('pension-annuity.riskAnalysis.annuityRisks.risk4')}</div>
              <div>• {t('pension-annuity.riskAnalysis.annuityRisks.risk5')}</div>
            </div>
          </div>

          <div className="bg-blue-50 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-3">{t('pension-annuity.riskAnalysis.enpfRisks.title')}</h3>
            <div className="space-y-1 text-sm text-blue-800">
              <div>• {t('pension-annuity.riskAnalysis.enpfRisks.risk1')}</div>
              <div>• {t('pension-annuity.riskAnalysis.enpfRisks.risk2')}</div>
              <div>• {t('pension-annuity.riskAnalysis.enpfRisks.risk3')}</div>
              <div>• {t('pension-annuity.riskAnalysis.enpfRisks.risk4')}</div>
              <div>• {t('pension-annuity.riskAnalysis.enpfRisks.risk5')}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 bg-amber-50 rounded-lg">
          <div className="flex items-start space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-amber-900 mb-1">
                {t('pension-annuity.riskAnalysis.recommendations.title')}
              </h3>
              <div className="text-amber-800 text-sm space-y-1">
                <p>{t('pension-annuity.riskAnalysis.recommendations.point1')}</p>
                <p>{t('pension-annuity.riskAnalysis.recommendations.point2')}</p>
                <p>{t('pension-annuity.riskAnalysis.recommendations.point3')}</p>
                <p>{t('pension-annuity.riskAnalysis.recommendations.point4')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Health and Longevity Context */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension-annuity.longevityContext.title')}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="text-center p-6 bg-blue-50 rounded-lg">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <Users className="w-8 h-8 text-blue-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('pension-annuity.longevityContext.men.title')}</h3>
            <div className="text-gray-600 text-sm space-y-1">
              <div>{t('pension-annuity.longevityContext.men.avgLife')}: <strong>{(LIFE_EXPECTANCY.male).toLocaleString(NUMBER_LOCALE)} {pluralize(i18n.language, LIFE_EXPECTANCY.male, 'год', 'года', 'лет')}</strong></div>
              <div className="break-words">{t('pension-annuity.longevityContext.men.retirementAge')}: <strong>63 {pluralize(i18n.language, 63, 'год', 'года', 'лет')}</strong></div>
              <div className="break-words">{t('pension-annuity.longevityContext.men.avgPeriod')}: <strong>≈{Math.round(getLifeExpectancy(63, 'male') - 63)} {unitWord(i18n.language, Math.round(getLifeExpectancy(63, 'male') - 63), 'year', t('pension-annuity.longevityContext.years'))}</strong></div>
            </div>
          </div>

          <div className="text-center p-6 bg-pink-50 rounded-lg">
            <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <Heart className="w-8 h-8 text-pink-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('pension-annuity.longevityContext.women.title')}</h3>
            <div className="text-gray-600 text-sm space-y-1">
              <div>{t('pension-annuity.longevityContext.women.avgLife')}: <strong>{(LIFE_EXPECTANCY.female).toLocaleString(NUMBER_LOCALE)} {pluralize(i18n.language, LIFE_EXPECTANCY.female, 'год', 'года', 'лет')}</strong></div>
              <div className="break-words">{t('pension-annuity.longevityContext.women.retirementAge')}: <strong>61 {pluralize(i18n.language, 61, 'год', 'года', 'лет')}</strong></div>
              <div className="break-words">{t('pension-annuity.longevityContext.women.avgPeriod')}: <strong>≈{Math.round(getLifeExpectancy(61, 'female') - 61)} {unitWord(i18n.language, Math.round(getLifeExpectancy(61, 'female') - 61), 'year', t('pension-annuity.longevityContext.years'))}</strong></div>
            </div>
          </div>

          <div className="text-center p-6 bg-green-50 rounded-lg">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <TrendingUp className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('pension-annuity.longevityContext.trends.title')}</h3>
            <div className="text-gray-600 text-sm space-y-1">
              <div>{t('pension-annuity.longevityContext.trends.growth')}: <strong>+{(0.3).toLocaleString(NUMBER_LOCALE)} {t('pension-annuity.longevityContext.trends.yearPerYear')}</strong></div>
              <div className="break-words">{t('pension-annuity.longevityContext.trends.medicineImprovement')}</div>
              <div className="break-words">{t('pension-annuity.longevityContext.trends.healthyLifestyle')}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <div className="flex items-start space-x-2">
            <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-blue-900 mb-1">
                {t('pension-annuity.longevityContext.personalApproach.title')}
              </h3>
              <p className="text-blue-800 text-sm break-words">
                {t('pension-annuity.longevityContext.personalApproach.description')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Decision Framework */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension-annuity.decisionFramework.title')}</h2>

        <div className="space-y-4">
          <div className="border border-blue-200 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-3">{t('pension-annuity.decisionFramework.step1.title')}</h3>
            <div className="grid md:grid-cols-2 gap-4 text-sm text-blue-800">
              <div>
                <h4 className="font-medium mb-1">{t('pension-annuity.decisionFramework.step1.chooseAnnuity.title')}</h4>
                <ul className="space-y-1 list-disc list-inside break-words">
                  <li>{t('pension-annuity.decisionFramework.step1.chooseAnnuity.point1')}</li>
                  <li>{t('pension-annuity.decisionFramework.step1.chooseAnnuity.point2')}</li>
                  <li>{t('pension-annuity.decisionFramework.step1.chooseAnnuity.point3')}</li>
                  <li>{t('pension-annuity.decisionFramework.step1.chooseAnnuity.point4')}</li>
                  <li>{t('pension-annuity.decisionFramework.step1.chooseAnnuity.point5')}</li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium mb-1">{t('pension-annuity.decisionFramework.step1.stayInEnpf.title')}</h4>
                <ul className="space-y-1 list-disc list-inside break-words">
                  <li>{t('pension-annuity.decisionFramework.step1.stayInEnpf.point1')}</li>
                  <li>{t('pension-annuity.decisionFramework.step1.stayInEnpf.point2')}</li>
                  <li>{t('pension-annuity.decisionFramework.step1.stayInEnpf.point3')}</li>
                  <li>{t('pension-annuity.decisionFramework.step1.stayInEnpf.point4')}</li>
                  <li>{t('pension-annuity.decisionFramework.step1.stayInEnpf.point5')}</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="border border-teal-200 rounded-lg p-4 bg-teal-50">
            <h3 className="font-semibold text-teal-900 mb-2">{t('pension-annuity.decisionFramework.step2.title')}</h3>
            <p className="text-sm text-teal-800 break-words">
              {t('pension-annuity.decisionFramework.step2.description')}
            </p>
          </div>

          <div className="border border-green-200 rounded-lg p-4 bg-green-50">
            <h3 className="font-semibold text-green-900 mb-2">{t('pension-annuity.decisionFramework.step3.title')}</h3>
            <p className="text-sm text-green-800 break-words">
              {t('pension-annuity.decisionFramework.step3.description')}
            </p>
          </div>
        </div>
      </div>

      {/* Диаграмма */}
      {results.monthlyAnnuityPayment > 0 && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: i18n.language === 'kk' ? 'Ай сайынғы төлем' : 'Ежемесячная выплата', value: results.monthlyAnnuityPayment },
              { name: i18n.language === 'kk' ? 'Жылдық төлем' : 'Годовая выплата', value: results.monthlyAnnuityPayment * 12 },
            ]}
            title={i18n.language === 'kk' ? 'Зейнетақы аннуитеті' : 'Пенсионный аннуитет'}
          />
        </div>
      )}

      {/* Экспорт результатов */}
      {results.monthlyAnnuityPayment > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('pension-annuity.exportDoc.title'),
              subtitle: `${gender === 'male' ? t('common:exportDoc.man') : t('common:exportDoc.woman')}, ${age} ${pluralize(i18n.language, Number(age) || 0, 'год', 'года', 'лет')}`,
              sections: [
                {
                  title: t('common:exportDoc.parameters'),
                  data: [
                    { label: t('common:exportDoc.age'), value: `${age} ${pluralize(i18n.language, Number(age) || 0, 'год', 'года', 'лет')}` },
                    { label: t('pension-annuity.exportDoc.accumulations'), value: `${parseFloat(currentAccumulations || '0').toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('pension-annuity.exportDoc.insurer'), value: selectedCompany?.name ?? '' },
                  ]
                },
                {
                  title: t('common:exportDoc.results'),
                  data: [
                    { label: t('pension-annuity.exportDoc.monthly'), value: `${results.monthlyAnnuityPayment.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('pension-annuity.exportDoc.yearly'), value: `${(results.monthlyAnnuityPayment * 12).toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                  ]
                }
              ],
              footer: t('common:buttons.calculatedOn')
            }}
            filename="pension-annuity-calculation"
          />
        </div>
      )}

      {/* FAQ */}
      <PageGuide guide={pensionAnnuityGuide} />
      <CalculatorExamples calculatorId="pension-annuity" />
      <MethodologySection calculatorId="pension-annuity" />
      <FAQSection
        items={[
          { question: t('pension-annuity.faq.q1'), answer: t('pension-annuity.faq.a1') },
          { question: t('pension-annuity.faq.q2'), answer: t('pension-annuity.faq.a2') },
          { question: t('pension-annuity.faq.q3'), answer: t('pension-annuity.faq.a3') },
          { question: t('pension-annuity.faq.q4'), answer: t('pension-annuity.faq.a4') },
          { question: t('pension-annuity.faq.q5'), answer: t('pension-annuity.faq.a5') }
        ]}
        sources={[
          { title: i18n.language === 'kk' ? 'БЖЗҚ — Зейнетақы аннуитеті' : 'ЕНПФ — Пенсионный аннуитет', url: 'https://enpf.kz/' },
          { title: i18n.language === 'kk' ? 'ҚНРДА — Сақтандыру компаниялары' : 'АРРФР — Страховые компании', url: 'https://finreg.kz/' },
        ]}
      />

      <LegalDisclaimer type="social" />
      <ExpertBlock />

      {/* Виджет для встраивания */}
      <EmbedWidget
        calculatorId="pension-annuity"
        calculatorTitle={t('pension-annuity.title')}
      />
      <LastUpdated calculatorId="pension-annuity" />
    </div>
  );
}
