import React, { useState, useMemo } from 'react';
import { Clock, Calculator, Users, Info, AlertTriangle, Building, PiggyBank } from 'lucide-react';
import SharePrintButtons from '../SharePrintButtons';
import { useTranslation } from 'react-i18next';
import { TopNote } from '../ui/TopNote';
import { TaxPieChart } from '../ui/ChartComponents';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { PageGuide } from '../ui/PageGuide';
import { pensionGuide } from '../../data/guides/pension';
import { NUMBER_LOCALE, decimalComma } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';
import { PM, MRP, BUDGET_YEAR, MIN_PENSION, MIN_BASE_PENSION } from '../../data/budgetConstants';
import { NextSteps } from '../ui/NextSteps';
import LocalizedLink from '../LocalizedLink';
import { RETIREMENT_AGE_MEN, womenRetirement } from '../../data/retirementAge';

export default function PensionCalculator() {
  const { t, i18n } = useTranslation('calculators');
  // «61 год», «2 года», «35 лет»; в казахском форма одна — «жыл»
  const yearsWord = (n: number) => (i18n.language === 'kk' ? t('pension.years') : pluralizeRu(n, 'год', 'года', 'лет'));
  const [birthYear, setBirthYear] = useState<string>('1965');
  // Пол: норма стажа для полной солидарной пенсии 25 лет у мужчин и 20 у женщин (ст. 210 п. 4),
  // пенсионный возраст 63 / 61 (ст. 207).
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [workExperienceBefore1998, setWorkExperienceBefore1998] = useState<string>('15');
  const [workExperienceAfter1998, setWorkExperienceAfter1998] = useState<string>('20');
  const [averageIncomeBefore1998, setAverageIncomeBefore1998] = useState<string>('50000');
  const [currentAccumulations, setCurrentAccumulations] = useState<string>('3000000');

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через
  // useState(нули) + useEffect: пререндер сохраняет страницу уже с числами, и
  // если первый клиентский рендер отдаёт нули — React валит гидратацию (#418/#425).
  const EMPTY_RESULTS = {
    age: 0,
    totalWorkExperience: 0,
    basePension: 0,
    solidarityPension: 0,
    accumulativePension: 0,
    enpfLumpSum: 0,
    totalMonthlyPension: 0,
    retirementAge: { men: RETIREMENT_AGE_MEN, women: [61] },
    retirementYears: [] as number[],
    yearsToRetirement: 0,
    estimatedAccumulationsAtRetirement: 0
  };

  // ПМ, МРП и минимальная пенсия — из закона о бюджете текущего года (data/budgetConstants)
  const SOLIDARITY_INCOME_CAP = 55 * MRP; // 2027: 258 115 ₸ — потолок дохода для солидарной пенсии (ст. 211 п. 2)
  // Потолок базовой пенсии в % ПМ (ст. 206 п. 1): 118 % в 2026, «с 1 января 2027 года» — 120 %.
  const BASE_PENSION_MAX_PCT_OF_PM = 120;
  // График выплат ЕНПФ (ПП РК от 30.06.2023 № 521, Методика п. 4–6, приложение): в первый год —
  // 6,5 % накоплений в год, далее +5 % ежегодно, до исчерпания счёта; не менее 70 % ПМ; при
  // накоплениях ≤ 12 минимальных пенсий — единовременно. Никаких «19 лет» в правилах нет.
  const ENPF_PAYOUT_RATE_FIRST_YEAR = 0.065;
  const CURRENT_YEAR = BUDGET_YEAR;
  const AVERAGE_RETURN_RATE = 0.06; // 6% годовых доходность ЕНПФ
  const MONTHLY_CONTRIBUTION_RATE = 0.10; // 10% ОПВ
  const AVERAGE_MONTHLY_INCOME = 250000; // Средний доход для прогноза

  const calculatePension = () => {
    const year = Math.min(parseInt(birthYear) || 0, 2100);
    const experienceBefore = parseFloat(workExperienceBefore1998) || 0;
    const experienceAfter = parseFloat(workExperienceAfter1998) || 0;
    const incomeBefore = parseFloat(averageIncomeBefore1998) || 0;
    const accumulations = parseFloat(currentAccumulations) || 0;

    if (year === 0) {
      return EMPTY_RESULTS;
    }

    const age = CURRENT_YEAR - year;
    const totalWorkExperience = experienceBefore + experienceAfter;

    // Пенсионный возраст — data/retirementAge.ts (Социальный кодекс, ст. 207 п. 1). Месяц рождения
    // неизвестен: у женщин 1967 и 1968 г. р. возраст зависит от полугодия, поэтому показываем оба
    // варианта, а «до выхода на пенсию» и прогноз считаем по первому полугодию.
    const women = [womenRetirement(year, 1), womenRetirement(year, 2)];
    const retirementAgeWomen = women[0].ageMonths / 12;
    const uniq = (list: number[]) => list.filter((v, i) => list.indexOf(v) === i);

    // 1. Базовая государственная пенсия (ст. 206 п. 1): при стаже 10 лет и меньше или без стажа —
    // 70% ПМ, +2% за каждый полный год сверх 10, максимум 120% ПМ с 2027 (66 208 ₸ при ПМ 55 173 ₸;
    // в 2026 было 118%).
    // Раньше при стаже меньше 10 лет базовая пенсия выходила 0.
    const additionalYears = Math.max(0, Math.floor(totalWorkExperience - 10));
    const baseRate = Math.min(70 + additionalYears * 2, BASE_PENSION_MAX_PCT_OF_PM);
    // Не ниже минимальной базовой пенсии из закона о бюджете (2027: 38 622 ₸ — 70 % ПМ с округлением вверх).
    const basePension = Math.max((PM * baseRate) / 100, MIN_BASE_PENSION);

    // 2. Солидарная пенсия (Соцкодекс ст. 210–211): доход — среднемесячный за любые 3 года подряд
    // с 1998 года, не выше 55 МРП; полная = 60% дохода + 1% за каждый год стажа до 1998 сверх нормы
    // (25 лет мужчинам, 20 женщинам), не более 75%, и не ниже минимальной пенсии (п. 5);
    // при меньшем стаже (от 6 месяцев) — доля от полной пропорционально стажу (п. 6–7).
    // Раньше: норма 25 лет для всех, без потолка 55 МРП и без доведения до минимальной пенсии.
    // Пустое поле дохода — тоже минимальная пенсия (п. 5), а не 0.
    let solidarityPension = 0;
    const stakeNorm = gender === 'female' ? 20 : 25;
    if (experienceBefore >= 0.5) {
      const income = Math.min(incomeBefore, SOLIDARITY_INCOME_CAP);
      const fullRate = Math.min(0.6 + 0.01 * Math.max(0, Math.floor(experienceBefore - stakeNorm)), 0.75);
      const fullPension = Math.max(income * fullRate, MIN_PENSION);
      solidarityPension = experienceBefore >= stakeNorm ? fullPension : fullPension * (experienceBefore / stakeNorm);
    }

    // 3. Накопительная пенсия
    const yearsToRetirement = Math.max((gender === 'female' ? retirementAgeWomen : RETIREMENT_AGE_MEN) - age, 0);

    // Прогноз накоплений к пенсии
    let estimatedAccumulationsAtRetirement = accumulations;
    if (yearsToRetirement > 0) {
      // Сложный процент на текущие накопления
      estimatedAccumulationsAtRetirement = accumulations * Math.pow(1 + AVERAGE_RETURN_RATE, yearsToRetirement);

      // Плюс будущие взносы
      const monthlyContribution = AVERAGE_MONTHLY_INCOME * MONTHLY_CONTRIBUTION_RATE;
      const futureContributions = monthlyContribution * 12 * yearsToRetirement;
      const futureContributionsWithReturn = futureContributions * Math.pow(1 + AVERAGE_RETURN_RATE, yearsToRetirement / 2);

      estimatedAccumulationsAtRetirement += futureContributionsWithReturn;
    }

    // Ежемесячная выплата из ЕНПФ по графику первого года (Методика к ПП № 521). Накопления не больше
    // 12 минимальных пенсий (2027: 899 028 ₸) выплачиваются единовременно — в месячную пенсию они не входят.
    // Раньше сумма ÷ 12 шла в пенсию: 800 000 ₸ давали 66 667 ₸ в месяц, а 900 000 ₸ — 35 596 ₸.
    const enpfLumpSum = estimatedAccumulationsAtRetirement > 0 && estimatedAccumulationsAtRetirement <= 12 * MIN_PENSION
      ? estimatedAccumulationsAtRetirement
      : 0;
    const accumulativePension = enpfLumpSum > 0 || estimatedAccumulationsAtRetirement <= 0
      ? 0
      : Math.max(estimatedAccumulationsAtRetirement * ENPF_PAYOUT_RATE_FIRST_YEAR / 12, 0.7 * PM);

    const totalMonthlyPension = basePension + solidarityPension + accumulativePension;

    return {
      age,
      totalWorkExperience,
      basePension: Math.round(basePension),
      solidarityPension: Math.round(solidarityPension),
      accumulativePension: Math.round(accumulativePension),
      enpfLumpSum: Math.round(enpfLumpSum),
      totalMonthlyPension: Math.round(totalMonthlyPension),
      retirementAge: { men: RETIREMENT_AGE_MEN, women: uniq(women.map(w => w.ageMonths / 12)) },
      retirementYears: gender === 'female' ? uniq(women.map(w => w.year)) : [year + RETIREMENT_AGE_MEN],
      yearsToRetirement: Math.max(yearsToRetirement, 0),
      estimatedAccumulationsAtRetirement: Math.round(estimatedAccumulationsAtRetirement)
    };
  };

  // Синхронный расчёт: значения готовы уже на ПЕРВОМ рендере, поэтому
  // клиентская разметка совпадает с пререндеренной и гидратация проходит.
  const results = useMemo(
    calculatePension,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [birthYear, gender, workExperienceBefore1998, workExperienceAfter1998, averageIncomeBefore1998, currentAccumulations]
  );

  const formatNumber = (num: number) => {
    return num.toLocaleString('ru-KZ') + '\u00A0₸';
  };

  const or = ` ${t('pension.or')} `;
  const womenAges = results.retirementAge.women;
  const womenAgeText = `${decimalComma(womenAges.join(or))} ${yearsWord(womenAges[womenAges.length - 1])}`;

  const generateExportData = () => {
    if (results.age === 0) return '';

    return `${t('pension.sourceData')}:
- ${t('pension.birthYear')}: ${birthYear}
- ${t('pension.age')}: ${results.age} ${yearsWord(results.age)}
- ${t('pension.workExperienceBefore1998')}: ${workExperienceBefore1998} ${yearsWord(Number(workExperienceBefore1998))}
- ${t('pension.workExperienceAfter1998')}: ${workExperienceAfter1998} ${yearsWord(Number(workExperienceAfter1998))}
- ${t('pension.totalWorkExperience')}: ${results.totalWorkExperience} ${yearsWord(results.totalWorkExperience)}
- ${t('pension.averageIncomeBefore1998')}: ${averageIncomeBefore1998 ? formatNumber(parseFloat(averageIncomeBefore1998)) : t('pension.notSpecified')}
- ${t('pension.currentAccumulations')}: ${currentAccumulations ? formatNumber(parseFloat(currentAccumulations)) : t('pension.notSpecified')}

${t('pension.pensionComponents')}:
- ${t('pension.basePension')}: ${formatNumber(results.basePension)}
- ${t('pension.solidarityPension')}: ${formatNumber(results.solidarityPension)}
- ${t('pension.accumulativePension')}: ${formatNumber(results.accumulativePension)}
${results.enpfLumpSum > 0 ? `- ${t('pension.enpfLumpSum', { amount: formatNumber(results.enpfLumpSum) })}\n` : ''}
${t('pension.result')}:
- ${t('pension.totalPensionSize')}: ${formatNumber(results.totalMonthlyPension)} ${t('pension.perMonth')}
- ${t('pension.retirementAge')}: ${results.retirementAge.men} ${yearsWord(results.retirementAge.men)} (${t('pension.men')}) / ${womenAgeText} (${t('pension.women')})
- ${t('pension.retirementYear')}: ${results.retirementYears.join(or)}
- ${t('pension.untilRetirement')}: ${decimalComma(String(results.yearsToRetirement))} ${yearsWord(results.yearsToRetirement)}
${results.estimatedAccumulationsAtRetirement > 0 ? `- ${t('pension.estimatedAccumulationsAtRetirement')}: ${formatNumber(results.estimatedAccumulationsAtRetirement)}` : ''}`;
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Clock className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('pension.title')}</h1>
            <p className="text-gray-600">{t('pension.description')}</p>
          </div>
        </div>
      </div>

      {/* Warning */}
      <TopNote className="mb-8 bg-amber-50 border border-amber-200 rounded-xl p-6">
        <div className="flex items-start space-x-3">
          <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-semibold text-amber-900 mb-2">
              {t('pension.warningTitle')}
            </h2>
            <p className="text-amber-800">
              {t('pension.warningText')}
            </p>
          </div>
        </div>
      </TopNote>

      <QuickAnswer calculatorId="pension" />

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Input Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension.yourData')}</h2>

          <div className="space-y-6">
            <div>
              <label htmlFor="birthYear" className="block text-sm font-medium text-gray-700 mb-2">
                {t('pension.birthYear')}
              </label>
              <input
                type="number"
                id="birthYear"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder={t('pension.birthYearPlaceholder')}
                min="1930"
                max="2007"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              />
            </div>

            <div>
              <span className="block text-sm font-medium text-gray-700 mb-2">{t('pension.genderLabel')}</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('pension.genderLabel')}>
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={gender === g}
                    onClick={() => setGender(g)}
                    className={`px-4 py-2 rounded-lg border text-sm font-medium ${gender === g ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-700'}`}
                  >
                    {t(g === 'male' ? 'pension.men' : 'pension.women')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('pension.workExperienceBefore1998')}
              </label>
              <RangeSlider
                ariaLabel={t('pension.workExperienceBefore1998')}
                value={parseFloat(workExperienceBefore1998) || 0}
                onChange={(val) => setWorkExperienceBefore1998(String(val))}
                min={0}
                max={40}
                step={0.5}
                formatValue={(v) => `${v} ${yearsWord(v)}`}
                color="#3b82f6"
              />
              <div className="relative mt-3">
                <input
                  type="number"
                  id="workExperienceBefore1998"
                  value={workExperienceBefore1998}
                  onChange={(e) => setWorkExperienceBefore1998(e.target.value)}
                  placeholder={t('pension.experienceInYears')}
                  step="0.5"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">{t('pension.years')}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('pension.workExperienceAfter1998')}
              </label>
              <RangeSlider
                ariaLabel={t('pension.workExperienceAfter1998')}
                value={parseFloat(workExperienceAfter1998) || 0}
                onChange={(val) => setWorkExperienceAfter1998(String(val))}
                min={0}
                max={30}
                step={0.5}
                formatValue={(v) => `${v} ${yearsWord(v)}`}
                color="#10b981"
              />
              <div className="relative mt-3">
                <input
                  type="number"
                  id="workExperienceAfter1998"
                  value={workExperienceAfter1998}
                  onChange={(e) => setWorkExperienceAfter1998(e.target.value)}
                  placeholder={t('pension.experienceInYears')}
                  step="0.5"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">{t('pension.years')}</span>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="averageIncomeBefore1998" className="block text-sm font-medium text-gray-700 mb-2">
                {t('pension.averageIncomeBefore1998')}
              </label>
              <div className="relative">
                <input
                  type="number"
                  id="averageIncomeBefore1998"
                  value={averageIncomeBefore1998}
                  onChange={(e) => setAverageIncomeBefore1998(e.target.value)}
                  placeholder={t('pension.averageMonthlyIncome')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸</span>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="currentAccumulations" className="block text-sm font-medium text-gray-700 mb-2">
                {t('pension.currentAccumulations')}
              </label>
              <div className="relative">
                <input
                  type="number"
                  id="currentAccumulations"
                  value={currentAccumulations}
                  onChange={(e) => setCurrentAccumulations(e.target.value)}
                  placeholder={t('pension.currentAccumulationsPlaceholder')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Results Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('pension.pensionEstimate')}</h2>

          {results.age > 0 && (
            <div className="space-y-6">
              {/* Current Status */}
              <div className="bg-blue-50 rounded-lg p-4">
                <h3 className="font-semibold text-blue-900 mb-2">{t('pension.yourStatus')}</h3>
                <div className="text-sm text-blue-800 space-y-1">
                  <div>{t('pension.age')}: {results.age} {yearsWord(results.age)}</div>
                  <div>{t('pension.totalWorkExperience')}: {results.totalWorkExperience} {yearsWord(results.totalWorkExperience)}</div>
                  <div>{t('pension.untilRetirement')}: {decimalComma(String(results.yearsToRetirement))} {yearsWord(results.yearsToRetirement)}</div>
                  <div>{t('pension.retirementAge')}: {results.retirementAge.men} {yearsWord(results.retirementAge.men)} ({t('pension.men')}) / {womenAgeText} ({t('pension.women')})</div>
                  <div>
                    {t('pension.retirementYear')}: <strong>{results.retirementYears.join(or)}</strong>
                    {/* span, а не голый текст: Ad intents вставляет в текст ссылки, и React падает, удаляя заменённый узел */}
                    {results.retirementYears.length > 1 && <span> — {t('pension.retirementYearDepends')}</span>}
                  </div>
                  <LocalizedLink to="/calculator/age/" className="inline-flex items-center min-h-[44px] font-medium text-blue-800 underline">
                    {t('pension.exactDateLink')}
                  </LocalizedLink>
                </div>
              </div>

              {/* Pension Components */}
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-900">{t('pension.pensionComponents')}</h3>

                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <div className="flex items-center space-x-2">
                    <Building className="w-4 h-4 text-blue-600" />
                    <span className="text-gray-600">{t('pension.basePension')}</span>
                  </div>
                  <span className="font-semibold text-gray-900">{formatNumber(results.basePension)}</span>
                </div>

                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <div className="flex items-center space-x-2">
                    <Users className="w-4 h-4 text-green-600" />
                    <span className="text-gray-600">{t('pension.solidarityPension')}</span>
                  </div>
                  <span className="font-semibold text-gray-900">{formatNumber(results.solidarityPension)}</span>
                </div>

                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <div className="flex items-center space-x-2">
                    <PiggyBank className="w-4 h-4 text-teal-600" />
                    <span className="text-gray-600">{t('pension.accumulativePension')}</span>
                  </div>
                  <span className="font-semibold text-gray-900">{formatNumber(results.accumulativePension)}</span>
                </div>
                {results.enpfLumpSum > 0 && (
                  <p className="text-sm text-teal-800">{t('pension.enpfLumpSum', { amount: formatNumber(results.enpfLumpSum) })}</p>
                )}
              </div>

              {/* Total */}
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-semibold text-gray-900">{t('pension.totalPensionSize')}</span>
                  <div className="flex items-center space-x-2">
                    <Calculator className="w-5 h-5 text-green-600" />
                    <span className="text-xl font-bold text-green-700">{formatNumber(results.totalMonthlyPension)}</span>
                  </div>
                </div>
                <div className="text-sm text-gray-600 mt-1">{t('pension.monthly')}</div>
              </div>

              {/* Future Accumulations */}
              {results.yearsToRetirement > 0 && (
                <div className="bg-teal-50 rounded-lg p-4">
                  <h3 className="font-semibold text-teal-900 mb-2">{t('pension.accumulationsForecast')}</h3>
                  <div className="text-sm text-teal-800 space-y-1">
                    <div>{t('pension.estimatedAccumulationsAtRetirement')}:</div>
                    <div className="font-semibold text-lg">{formatNumber(results.estimatedAccumulationsAtRetirement)}</div>
                    <div className="text-xs">{t('pension.withAverageReturn')}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <NextSteps calculatorId="pension" />

      {/* Information Section */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-start space-x-3 mb-4">
          <Info className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-3">{t('pension.pensionSystemComponents')}</h3>
            <div className="grid md:grid-cols-3 gap-6 text-sm text-gray-700">
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">{t('pension.basePension')}</h4>
                <p>
                  {t('pension.basePensionDescription')}
                </p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">{t('pension.solidarityPension')}</h4>
                <p>
                  {t('pension.solidarityPensionDescription')}
                </p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">{t('pension.accumulativePension')}</h4>
                <p>
                  {t('pension.accumulativePensionDescription')}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-green-50 rounded-lg p-4 mt-4">
          <p className="text-sm text-green-800">
            <strong>{t('pension.important')}:</strong> {t('pension.importantNote', { pm: formatNumber(PM) })}
          </p>
        </div>
      </div>

      <SharePrintButtons
        title={t('pension.title')}
        description={t('pension.description')}
        results={generateExportData()}
      />

      {/* FAQ */}
      <PageGuide guide={pensionGuide} />
      <CalculatorExamples calculatorId="pension" />
      <MethodologySection calculatorId="pension" />
      <FAQSection
        items={[
          { question: t('pension.faq.q1'), answer: t('pension.faq.a1') },
          { question: t('pension.faq.q6'), answer: t('pension.faq.a6') },
          { question: t('pension.faq.q7'), answer: t('pension.faq.a7') },
          { question: t('pension.faq.q8'), answer: t('pension.faq.a8') },
          { question: t('pension.faq.q2'), answer: t('pension.faq.a2') },
          { question: t('pension.faq.q3'), answer: t('pension.faq.a3') },
          { question: t('pension.faq.q4'), answer: t('pension.faq.a4') },
          { question: t('pension.faq.q5'), answer: t('pension.faq.a5') }
        ]}
        sources={[
          { title: i18n.language === 'kk' ? 'БЖЗҚ — Зейнетақы калькуляторы' : 'ЕНПФ — Пенсионный калькулятор', url: 'https://enpf.kz/' },
          // Закон «О пенсионном обеспечении» утратил силу с 01.07.2023 — нормы перенесены в Социальный кодекс
          { title: i18n.language === 'kk' ? 'ҚР Әлеуметтік кодексі (206-бап — базалық зейнетақы, 207-бап — зейнеткерлік жас)' : 'Социальный кодекс РК (ст. 206 — базовая пенсия, ст. 207 — пенсионный возраст)', url: 'https://adilet.zan.kz/rus/docs/K2300000224' },
        ]}
      />

      {/* Диаграмма структуры пенсии */}
      {results && results.totalMonthlyPension > 0 && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: i18n.language === 'kk' ? 'Базалық зейнетақы' : 'Базовая пенсия', value: results.basePension },
              { name: i18n.language === 'kk' ? 'Ынтымақты' : 'Солидарная', value: results.solidarityPension },
              { name: i18n.language === 'kk' ? 'Жинақтаушы' : 'Накопительная', value: results.accumulativePension },
            ].filter(item => item.value > 0)}
            title={i18n.language === 'kk' ? 'Зейнетақы құрылымы' : 'Структура пенсии'}
          />
        </div>
      )}

      {/* Экспорт результатов */}
      {results && results.totalMonthlyPension > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('pension.exportDoc.title'),
              subtitle: `${t('pension.exportDoc.birthYear')}: ${birthYear}`,
              sections: [
                {
                  title: t('common:exportDoc.results'),
                  data: [
                    { label: t('pension.exportDoc.base'), value: `${results.basePension.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('pension.exportDoc.solidarity'), value: `${results.solidarityPension.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('pension.exportDoc.accumulative'), value: `${results.accumulativePension.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('common:exportDoc.total'), value: `${results.totalMonthlyPension.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                  ]
                }
              ],
              footer: t('common:buttons.calculatedOn')
            }}
            filename="pension-calculation"
          />
        </div>
      )}

      <LegalDisclaimer type="social" />
      <ExpertBlock />

      {/* Виджет для встраивания */}
      <EmbedWidget
        calculatorId="pension"
        calculatorTitle={t('pension.title')}
      />
      <LastUpdated calculatorId="pension" />
    </div>
  );
}
