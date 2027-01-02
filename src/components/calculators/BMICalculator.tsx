import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Activity, Users, AlertTriangle, Target, Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { unitWord } from '../../utils/pluralize';
import InputField from '../InputField';
import SharePrintButtons from '../SharePrintButtons';
import { TaxPieChart } from '../ui/ChartComponents';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { PageGuide } from '../ui/PageGuide';
import { bmiGuide } from '../../data/guides/bmi';
import { ASIAN_SCALE, BMI_CATEGORY_KEYS, WHO_SCALE, bmiCategoryKey, type BmiCategoryKey, type BmiScale } from '../../data/bmiScales';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { MedicalDisclaimer } from '../ui/MedicalDisclaimer';
import { EmbedWidget } from '../ui/EmbedWidget';
import { formatFixed } from '../../utils/localeFormat';

/** Ответ по одной шкале: категория, норма веса для роста и сколько килограммов до неё. */
interface ScaleResult {
  key: BmiCategoryKey;
  min: number;
  max: number;
  /** > 0 — выше верхней границы нормы, < 0 — ниже нижней, 0 — норма. */
  diff: number;
}

const CATEGORY_TEXT: Record<BmiCategoryKey, string> = {
  underweight: 'text-blue-700',
  normal: 'text-green-700',
  overweight: 'text-yellow-700',
  obese1: 'text-orange-700',
  obese2: 'text-red-700',
  obese3: 'text-red-700',
};

const CATEGORY_BG: Record<BmiCategoryKey, string> = {
  underweight: 'from-blue-50 to-cyan-50',
  normal: 'from-green-50 to-emerald-50',
  overweight: 'from-yellow-50 to-amber-50',
  obese1: 'from-orange-50 to-red-50',
  obese2: 'from-red-50 to-pink-50',
  obese3: 'from-red-50 to-pink-50',
};

const NBSP = '\u00a0';
const round1 = (n: number) => Number(n.toFixed(1));

export default function BMICalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [height, setHeight] = useState<string>('175');
  const [weight, setWeight] = useState<string>('75');
  const [age, setAge] = useState<string>('30');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'm'>('cm');
  
  // Результаты и ошибки считаются СИНХРОННО (useMemo ниже), а не через
  // useState(нули) + useEffect: пререндер сохраняет страницу уже с числами, и
  // если первый клиентский рендер отдаёт нули/пустые блоки — структура не
  // совпадает и React валит гидратацию целиком (#418/#423).
  const EMPTY_SCALE: ScaleResult = { key: 'normal', min: 0, max: 0, diff: 0 };
  const EMPTY_RESULTS = {
    bmi: 0,
    who: EMPTY_SCALE,
    asian: EMPTY_SCALE,
    recommendations: [] as string[]
  };

  const validateHeight = (value: string): string | null => {
    const num = parseFloat(value);
    if (!value) return null;
    if (isNaN(num)) return t('bmi.errors.invalidNumber');
    if (heightUnit === 'cm') {
      if (num < 100) return t('bmi.errors.heightMinCm');
      if (num > 250) return t('bmi.errors.heightMaxCm');
    } else {
      if (num < 1.0) return t('bmi.errors.heightMinM');
      if (num > 2.5) return t('bmi.errors.heightMaxM');
    }
    return null;
  };

  const validateWeight = (value: string): string | null => {
    const num = parseFloat(value);
    if (!value) return null;
    if (isNaN(num)) return t('bmi.errors.invalidNumber');
    if (num < 20) return t('bmi.errors.weightMin');
    if (num > 300) return t('bmi.errors.weightMax');
    return null;
  };

  const validateAge = (value: string): string | null => {
    const num = parseInt(value);
    if (!value) return null;
    if (isNaN(num)) return t('bmi.errors.invalidNumber');
    if (num < 1) return t('bmi.errors.ageMin');
    if (num > 120) return t('bmi.errors.ageMax');
    return null;
  };

  const formatWeight = (kg: number) => `${formatFixed(kg, 1)}${NBSP}${t('bmi.weightUnit')}`;
  const formatRange = (scale: ScaleResult) => `${formatFixed(scale.min, 1)}–${formatWeight(scale.max)}`;
  const categoryName = (scale: ScaleResult) => t(`bmi.categories.${scale.key}`);

  const generateExportData = () => {
    if (results.bmi === 0) return null;

    const scaleLine = (label: string, scale: ScaleResult) =>
      `- ${label}: ${categoryName(scale)}. ${t('bmi.normFor')} ${formatRange(scale)}`;

    return `${t('bmi.yourData')}:
- ${t('bmi.height')}: ${height} ${heightUnit === 'cm' ? t('bmi.heightUnitCm') : t('bmi.heightUnitM')}
- ${t('bmi.weight')}: ${weight} ${t('bmi.weightUnit')}${parseInt(age) > 0 ? `
- ${t('bmi.ageLabel')}: ${age} ${unitWord(i18n.language, age, 'year', t('bmi.ageUnit'))}` : ''}
- ${t('bmi.gender')}: ${gender === 'male' ? t('bmi.male') : t('bmi.female')}

${t('bmi.results')}:
- ${t('bmi.yourBMI')}: ${formatFixed(results.bmi, 1)}
${isChild ? t('bmi.childNote') : `${scaleLine(t('bmi.whoScale'), results.who)}
${scaleLine(t('bmi.asianScale'), results.asian)}

${t('bmi.recommendations')}
${results.recommendations.map(rec => `• ${rec}`).join('\n')}`}`;
  };

  const computeBMI = () => {
    const weightKg = parseFloat(weight) || 0;
    let heightM = 0;
    
    if (heightUnit === 'cm') {
      heightM = (parseFloat(height) || 0) / 100;
    } else {
      heightM = parseFloat(height) || 0;
    }
    
    // Возраст на ИМТ не влияет: ошибка в нём видна под полем, но ответа не стирает
    if (weightKg <= 0 || heightM <= 0 || validateHeight(height) || validateWeight(weight)) return EMPTY_RESULTS;

    // ИМТ с точностью до 0,1 — то же число, что на экране: по нему и категория, и подсветка в таблице
    const bmi = round1(weightKg / (heightM * heightM));

    const byScale = (scale: BmiScale): ScaleResult => {
      const key = bmiCategoryKey(bmi, scale);
      const min = scale.from[0] * heightM * heightM;
      const max = scale.normalMax * heightM * heightM;
      const diff = key === 'underweight' ? weightKg - min : key === 'normal' ? 0 : weightKg - max;
      return { key, min: round1(min), max: round1(max), diff: round1(diff) };
    };

    // Отдельной «возрастной нормы» ИМТ после 65 лет нет ни у ВОЗ, ни в протоколе МЗ РК — категория одна
    const recommendations = [];

    if (bmi < 18.5) {
      recommendations.push(t('bmi.recommendationsList.consultDoctor'));
      recommendations.push(t('bmi.recommendationsList.highCalorieDiet'));
      recommendations.push(t('bmi.recommendationsList.strengthTraining'));
    } else if (bmi >= 18.5 && bmi < 25) {
      recommendations.push(t('bmi.recommendationsList.maintainWeight'));
      recommendations.push(t('bmi.recommendationsList.regularExercise'));
      recommendations.push(t('bmi.recommendationsList.balancedNutrition'));
      recommendations.push(t('bmi.recommendationsList.medicalCheckups'));
    } else if (bmi >= 25 && bmi < 30) {
      recommendations.push(t('bmi.recommendationsList.gradualWeightLoss'));
      recommendations.push(t('bmi.recommendationsList.increaseActivity'));
      recommendations.push(t('bmi.recommendationsList.portionControl'));
      recommendations.push(t('bmi.recommendationsList.dietitianConsultation'));
    } else if (bmi >= 30) {
      recommendations.push(t('bmi.recommendationsList.mandatoryConsultation'));
      recommendations.push(t('bmi.recommendationsList.weightLossProgram'));
      recommendations.push(t('bmi.recommendationsList.regularPhysicalExercise'));
      recommendations.push(t('bmi.recommendationsList.dietaryHabits'));
      if (bmi >= 35) {
        recommendations.push(t('bmi.recommendationsList.medicalTreatment'));
      }
    }

    if (gender === 'female') {
      recommendations.push(t('bmi.recommendationsList.hormonalConsideration'));
    } else {
      recommendations.push(t('bmi.recommendationsList.abdominalControl'));
    }

    return { bmi, who: byScale(WHO_SCALE), asian: byScale(ASIAN_SCALE), recommendations };
  };

  // Синхронный расчёт: значения готовы уже на ПЕРВОМ рендере, поэтому
  // клиентская разметка совпадает с пререндеренной и гидратация проходит.
  const isChild = parseInt(age) < 18;

  const results = useMemo(
    computeBMI,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [height, weight, gender, heightUnit, i18n.language]
  );

  // Возраст и пол на телефоне стоят ПОД ответом, а ответ от них меняет высоту (до 18 лет он короче) —
  // поле уезжало бы из-под пальца. Возвращаем карточку туда, где её трогали. Удержание самого браузера
  // (scroll anchoring) здесь цепляется за другой блок, а в Safari его может не быть — на этот миг выключаем.
  const extraRef = useRef<HTMLDivElement>(null);
  const extraTop = useRef<number | null>(null);
  const keepPlace = (update: () => void) => {
    extraTop.current = extraRef.current?.getBoundingClientRect().top ?? null;
    update();
  };
  useLayoutEffect(() => {
    const before = extraTop.current;
    extraTop.current = null;
    if (before === null || !extraRef.current) return;
    const root = document.documentElement;
    root.style.setProperty('overflow-anchor', 'none');
    const shift = extraRef.current.getBoundingClientRect().top - before;
    if (shift !== 0) window.scrollBy(0, shift);
    const timer = setTimeout(() => root.style.removeProperty('overflow-anchor'), 150);
    return () => { clearTimeout(timer); root.style.removeProperty('overflow-anchor'); };
  }, [age, gender]);

  /** «Менее 18,5», «18,5–24,9», …, «≥ 40,0»: верх категории на 0,1 меньше начала следующей. */
  const whoBounds = (index: number) => {
    const from = WHO_SCALE.from[index - 1];
    const next = WHO_SCALE.from[index];
    if (from === undefined) return `${t('common:lessThan')} ${formatFixed(next, 1)}`;
    if (next === undefined) return `≥${NBSP}${formatFixed(from, 1)}`;
    return `${formatFixed(from, 1)}–${formatFixed(next - 0.1, 1)}`;
  };

  const scaleRow = (label: string, scale: ScaleResult) => (
    <div>
      <div className="text-sm text-gray-600">{label}</div>
      <div className={`text-lg font-bold ${CATEGORY_TEXT[scale.key]}`}>{categoryName(scale)}</div>
      <div className="text-sm text-gray-700">{t(`bmi.categories.${scale.key}Risk`)}</div>
      <div className="text-sm text-gray-700 mt-1">{t('bmi.normFor')} <span className="whitespace-nowrap">{formatRange(scale)}</span></div>
      {scale.diff !== 0 && (
        <div className="text-sm font-semibold text-gray-900">
          {t(scale.diff > 0 ? 'bmi.aboveNorm' : 'bmi.belowNorm', { kg: formatWeight(Math.abs(scale.diff)) })}
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('bmi.heading')}</h1>
            <p className="text-gray-600">{t('bmi.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="bmi" />

      {/* На телефоне карточки идут подряд: рост и вес → результат → возраст, пол, формула.
          На компьютере первая и третья стоят друг под другом слева, результат — справа на обе строки. */}
      <div className="grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] gap-6 lg:gap-x-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('bmi.yourData')}</h2>

          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="height" className="block text-sm font-medium text-gray-700">
                  {t('bmi.height')}
                </label>
                <div className="flex border border-gray-300 rounded-lg ml-2">
                  <button
                    onClick={() => {
                      // Переводим введённое значение: раньше 175 в режиме «м» давало ошибку и пустой результат.
                      if (heightUnit === 'm') { const h = parseFloat(height); if (h > 0) setHeight(String(Math.round(h * 100))); }
                      setHeightUnit('cm');
                    }}
                    className={`px-3 py-2 text-sm font-medium transition-colors ${
                      heightUnit === 'cm'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                    } rounded-l-lg`}
                  >
                    {t('bmi.heightUnitCm')}
                  </button>
                  <button
                    onClick={() => {
                      if (heightUnit === 'cm') { const h = parseFloat(height); if (h > 0) setHeight(String(Math.round(h) / 100)); }
                      setHeightUnit('m');
                    }}
                    className={`px-3 py-2 text-sm font-medium transition-colors ${
                      heightUnit === 'm'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                    } rounded-r-lg`}
                  >
                    {t('bmi.heightUnitM')}
                  </button>
                </div>
              </div>

              <RangeSlider
                ariaLabel={t('bmi.height')}
                value={parseFloat(height) || (heightUnit === 'cm' ? 170 : 1.7)}
                onChange={(val) => setHeight(String(val))}
                min={heightUnit === 'cm' ? 100 : 1.0}
                max={heightUnit === 'cm' ? 220 : 2.2}
                step={heightUnit === 'cm' ? 1 : 0.01}
                formatValue={(v) => `${v} ${heightUnit === 'cm' ? t('bmi.heightUnitCm') : t('bmi.heightUnitM')}`}
                color="#3b82f6"
              />
              <InputField
                label=""
                value={height}
                onChange={setHeight}
                type="number"
                placeholder={heightUnit === 'cm' ? t('bmi.heightPlaceholderCm') : t('bmi.heightPlaceholderM')}
                step={heightUnit === 'cm' ? '1' : '0.01'}
                suffix={heightUnit === 'cm' ? t('bmi.heightUnitCm') : t('bmi.heightUnitM')}
                validation={validateHeight}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('bmi.weight')}
              </label>
              <RangeSlider
                ariaLabel={t('bmi.weight')}
                value={parseFloat(weight) || 70}
                onChange={(val) => setWeight(String(val))}
                min={30}
                max={200}
                step={1}
                formatValue={(v) => `${v} кг`}
                color="#22c55e"
              />
              <InputField
                label=""
                value={weight}
                onChange={setWeight}
                type="number"
                placeholder={t('bmi.weightPlaceholder')}
                step="0.1"
                suffix={t('bmi.weightUnit')}
                validation={validateWeight}
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <h2 className="text-xl font-semibold text-gray-900 mb-4 sm:mb-6">{t('bmi.results')}</h2>

          {results.bmi > 0 ? (
            <div className="space-y-6">
              <div className={`bg-gradient-to-r ${CATEGORY_BG[isChild ? 'underweight' : results.who.key]} rounded-lg p-4 sm:p-6`}>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-base sm:text-lg font-semibold text-gray-900">{t('bmi.yourBMI')}</span>
                  <div className="flex items-center space-x-2">
                    <Target className="w-6 h-6 text-gray-600" />
                    <span className={`text-2xl sm:text-3xl font-bold ${CATEGORY_TEXT[isChild ? 'underweight' : results.who.key]}`}>
                      {formatFixed(results.bmi, 1)}
                    </span>
                  </div>
                </div>
                <div className="text-xs sm:text-sm text-gray-600">
                  {weight} {t('bmi.weightUnit')} ÷ ({heightUnit === 'cm' ? formatFixed(parseFloat(height) / 100, 2) : height} {t('bmi.heightUnitM')})² = {formatFixed(results.bmi, 1)}
                </div>
              </div>

              {/* До 18 лет взрослые шкалы не применяются: ни категорий, ни нормы веса, ни советов «сбросить N кг». */}
              {isChild ? (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                  {t('bmi.childNote')}
                </div>
              ) : (
                <div className="border border-gray-200 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-900 mb-3">{t('bmi.scalesTitle')}</h3>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {scaleRow(t('bmi.whoScale'), results.who)}
                    {scaleRow(t('bmi.asianScale'), results.asian)}
                  </div>
                  <p className="text-xs text-gray-600 mt-3">{t('bmi.asianNote')}</p>
                </div>
              )}

              <SharePrintButtons
                title={t('bmi.exportTitle')}
                description={t('bmi.exportDescription')}
                results={generateExportData() || ''}
                disabled={!generateExportData()}
              />

              {!isChild && (
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-4">{t('bmi.recommendations')}</h3>
                <div className="space-y-2">
                  {results.recommendations.map((recommendation, index) => (
                    <div key={index} className="flex items-start space-x-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                      <span className="text-sm text-gray-700">{recommendation}</span>
                    </div>
                  ))}
                </div>
              </div>
              )}
            </div>
          ) : (
            <div className="text-center py-6 sm:py-8 text-gray-500">
              {t('bmi.enterDataPrompt')}
            </div>
          )}
        </div>

        <div ref={extraRef} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('bmi.extraTitle')}</h2>
          <p className="text-sm text-gray-600 mb-4">{t('bmi.extraHint')}</p>

          <div className="space-y-6">
            <InputField
              label={t('bmi.age')}
              value={age}
              onChange={(value) => keepPlace(() => setAge(value))}
              type="number"
              placeholder={t('bmi.agePlaceholder')}
              step="1"
              suffix={t('bmi.ageUnit')}
              validation={validateAge}
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                {t('bmi.gender')}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => keepPlace(() => setGender('male'))}
                  className={`p-3 sm:p-4 rounded-lg border-2 transition-all ${
                    gender === 'male'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-600'
                  }`}
                >
                  <Users className="w-5 h-5 mx-auto mb-1 sm:mb-2" />
                  <div className="text-sm font-medium">{t('bmi.male')}</div>
                </button>
                <button
                  onClick={() => keepPlace(() => setGender('female'))}
                  className={`p-3 sm:p-4 rounded-lg border-2 transition-all ${
                    gender === 'female'
                      ? 'border-pink-500 bg-pink-50 text-pink-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-600'
                  }`}
                >
                  <Heart className="w-5 h-5 mx-auto mb-1 sm:mb-2" />
                  <div className="text-sm font-medium">{t('bmi.female')}</div>
                </button>
              </div>
            </div>

            <div className="bg-blue-50 rounded-lg p-3 sm:p-4">
              <h3 className="text-sm font-medium text-blue-900 mb-2">{t('bmi.formulaTitle')}</h3>
              <p className="text-sm text-blue-800">
                <strong>{t('bmi.formulaText')}</strong>
                <br />
                {t('bmi.formulaDescription')}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 sm:mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('bmi.classificationsTable')}</h2>

        <div className="table-scroll -mx-4 sm:mx-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm font-medium text-gray-700">{t('bmi.bmiRange')}</th>
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm font-medium text-gray-700">{t('bmi.category')}</th>
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm font-medium text-gray-700 hidden sm:table-cell">{t('bmi.categoryDescription')}</th>
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm font-medium text-gray-700 hidden md:table-cell">{t('bmi.healthRisk')}</th>
              </tr>
            </thead>
            <tbody>
              {BMI_CATEGORY_KEYS.map((key, index) => (
                <tr key={key} className={`border-b border-gray-100 ${
                  results.bmi > 0 && !isChild && results.who.key === key ? 'bg-blue-50' : ''
                }`}>
                  <td className="py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm font-medium whitespace-nowrap">
                    {whoBounds(index)}
                  </td>
                  <td className="py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm font-semibold text-gray-900">
                    {t(`bmi.categories.${key}`)}
                  </td>
                  <td className="py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-gray-700 hidden sm:table-cell">
                    {t(`bmi.categories.${key}Desc`)}
                  </td>
                  <td className="py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-gray-600 hidden md:table-cell">
                    {t(`bmi.categories.${key}Risk`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 sm:mt-6 p-3 sm:p-4 bg-amber-50 rounded-lg">
          <div className="flex items-start space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-amber-900 mb-1">
                {t('bmi.limitations')}
              </h3>
              <div className="text-amber-800 text-xs sm:text-sm space-y-1">
                <p>• {t('bmi.limitationsList.muscleVsFat')}</p>
                <p>• {t('bmi.limitationsList.athletes')}</p>
                <p>• {t('bmi.limitationsList.elderly')}</p>
                <p>• {t('bmi.limitationsList.pregnancy')}</p>
                <p>• {t('bmi.limitationsList.consultation')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 sm:mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('bmi.healthTips')}</h2>

       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="text-center p-4 sm:p-6 bg-green-50 rounded-lg">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <span className="text-2xl">🥗</span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-2 text-sm sm:text-base">{t('bmi.balancedDiet')}</h3>
            <p className="text-gray-600 text-xs sm:text-sm">
              {t('bmi.balancedDietText')}
            </p>
          </div>

          <div className="text-center p-4 sm:p-6 bg-blue-50 rounded-lg">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <Activity className="w-8 h-8 text-blue-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2 text-sm sm:text-base">{t('bmi.regularActivity')}</h3>
            <p className="text-gray-600 text-xs sm:text-sm">
              {t('bmi.regularActivityText')}
            </p>
          </div>

          <div className="text-center p-4 sm:p-6 bg-teal-50 rounded-lg sm:col-span-2 lg:col-span-1">
            <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <span className="text-2xl">😴</span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-2 text-sm sm:text-base">{t('bmi.healthyLifestyle')}</h3>
            <p className="text-gray-600 text-xs sm:text-sm">
              {t('bmi.healthyLifestyleText')}
            </p>
          </div>
        </div>
      </div>

      {/* Medical sources (Apple App Store Guideline 1.4.1 compliance) */}
      <MedicalDisclaimer
        sources={[
          {
            title: 'WHO — Obesity and overweight (fact sheet)',
            url: 'https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight',
            description: i18n.language === 'kk'
              ? 'Дүниежүзілік денсаулық сақтау ұйымы. Ересектердегі салмақ тапшылығын, қалыпты салмақты, артық салмақты және семіздікті жіктеуге арналған ресми ДСИ ауқымдары.'
              : 'World Health Organization. Официальные диапазоны ИМТ для классификации недостатка веса, нормы, избыточного веса и ожирения у взрослых.',
          },
          {
            title: 'CDC — About Adult BMI',
            url: 'https://www.cdc.gov/bmi/adult-calculator/index.html',
            description: i18n.language === 'kk'
              ? 'Centers for Disease Control and Prevention. 20 жастан асқан ересектер үшін ДСИ есептеу әдістемесі және нәтижелерді түсіндіру.'
              : 'Centers for Disease Control and Prevention. Методология расчёта ИМТ и интерпретация результатов для взрослых старше 20 лет.',
          },
          {
            title: 'NIH/NHLBI — Clinical Guidelines on the Identification, Evaluation, and Treatment of Overweight and Obesity in Adults',
            url: 'https://www.nhlbi.nih.gov/health-topics/managing-overweight-obesity-in-adults',
            description: i18n.language === 'kk'
              ? 'National Heart, Lung, and Blood Institute. Қауіп санаттары мен 1–3 дәрежелі семіздік шектері негізделген клиникалық ұсынымдар.'
              : 'National Heart, Lung, and Blood Institute. Клинические рекомендации, на которых основаны категории риска и пороги ожирения 1–3 степени.',
          },
          {
            title: 'NIH NLM — Body mass index: Considerations for practitioners',
            url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10484485/',
            description: i18n.language === 'kk'
              ? 'Дене салмағының индексінің (ДСИ) көрсеткіш ретінде қолданылуы мен шектеулері туралы рецензияланған мақала (бұлшықет пен май, спортшылар, егде адамдар, жүкті әйелдер).'
              : 'Рецензируемая статья о применимости и ограничениях ИМТ как метрики (мышцы vs жир, спортсмены, пожилые, беременные).',
          },
        ]}
      />

      {/* FAQ */}
      <PageGuide guide={bmiGuide} />
      <CalculatorExamples calculatorId="bmi" />
      <MethodologySection calculatorId="bmi" />
      <FAQSection
        items={[
          { question: t('bmi.faq.q1'), answer: t('bmi.faq.a1') },
          { question: t('bmi.faq.q2'), answer: t('bmi.faq.a2') },
          { question: t('bmi.faq.q3'), answer: t('bmi.faq.a3') },
          { question: t('bmi.faq.q4'), answer: t('bmi.faq.a4') },
          { question: t('bmi.faq.q5'), answer: t('bmi.faq.a5') }
        ]}
        sources={[
          { title: 'WHO — BMI Classification', url: 'https://www.who.int/europe/news-room/fact-sheets/item/a-healthy-lifestyle---who-recommendations' },
          { title: 'CDC — About Adult BMI', url: 'https://www.cdc.gov/bmi/adult-calculator/index.html' },
          { title: 'NIH/NHLBI — Obesity Guidelines', url: 'https://www.nhlbi.nih.gov/health-topics/managing-overweight-obesity-in-adults' },
        ]}
      />

      {/* Диаграмма */}
      {results.bmi > 0 && !isChild && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: i18n.language === 'kk' ? 'Ағымдағы салмақ' : 'Текущий вес', value: parseFloat(weight) || 0 },
              { name: i18n.language === 'kk' ? 'Қалыпты салмақ (ең көбі)' : 'Норма (макс.)', value: results.who.max },
            ]}
            title={i18n.language === 'kk' ? 'Салмақты салыстыру' : 'Сравнение веса'}
          />
        </div>
      )}

      {/* Экспорт результатов */}
      {results.bmi > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('bmi.title'),
              subtitle: isChild ? undefined : categoryName(results.who),
              sections: [
                {
                  title: t('common:exportDoc.parameters'),
                  data: [
                    { label: t('common:exportDoc.weight'), value: `${weight} ${t('common:exportDoc.kg')}` },
                    { label: t('common:exportDoc.height'), value: `${height} ${heightUnit === 'cm' ? t('common:exportDoc.cm') : t('common:exportDoc.m')}` },
                  ]
                },
                {
                  title: t('common:exportDoc.results'),
                  data: [
                    { label: t('bmi.exportDoc.bmi'), value: formatFixed(results.bmi, 1) },
                    ...(isChild ? [] : [
                      { label: t('bmi.whoScale'), value: categoryName(results.who) },
                      { label: t('bmi.asianScale'), value: categoryName(results.asian) },
                      { label: t('bmi.exportDoc.normalWeightWho'), value: formatRange(results.who) },
                      { label: t('bmi.exportDoc.normalWeightAsian'), value: formatRange(results.asian) },
                    ]),
                  ]
                }
              ],
              footer: t('common:buttons.calculatedOn')
            }}
            filename="bmi-calculation"
          />
        </div>
      )}

      {/* Виджет для встраивания */}
      <ExpertBlock />
      <EmbedWidget
        calculatorId="bmi"
        calculatorTitle={t('bmi.heading')}
      />
      <LastUpdated calculatorId="bmi" />
    </div>
  );
}