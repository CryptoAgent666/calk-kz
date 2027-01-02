import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Apple, Users, Heart, Info } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { MedicalDisclaimer } from '../ui/MedicalDisclaimer';
import { EmbedWidget } from '../ui/EmbedWidget';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { TaxPieChart } from '../ui/ChartComponents';
import { QuickAnswer } from '../ui/QuickAnswer';
import { pluralize } from '../../utils/pluralize';
import { NUMBER_LOCALE, formatFixed } from '../../utils/localeFormat';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { caloriesGuide } from '../../data/guides/calories';
import { ADULT_AGE, childNorm } from '../../data/calorieNorms';
import { WHO_SCALE } from '../../data/bmiScales';

type Goal = 'maintain' | 'lose' | 'gain';

const ACTIVITY_LEVELS = [
  { id: 'sedentary', coefficient: 1.2 },
  { id: 'light', coefficient: 1.375 },
  { id: 'moderate', coefficient: 1.55 },
  { id: 'high', coefficient: 1.725 },
  { id: 'extreme', coefficient: 1.9 }
];

const MACRO_SPLITS = [
  { id: 'balanced', protein: 25, fats: 25, carbs: 50 },
  { id: 'athletic', protein: 35, fats: 20, carbs: 45 },
  { id: 'keto', protein: 25, fats: 70, carbs: 5 },
  { id: 'lowfat', protein: 25, fats: 15, carbs: 60 }
];

// Похудение: −18% от нормы, но дефицит не больше 500 ккал — так, как советует сама страница
const LOSE_SHARE = 0.18;
const LOSE_MAX = 500;
const GAIN_SHARE = 0.12;
/** Ниже 1 200 ккал (женщины) и 1 500 ккал (мужчины) без врача не советуют (NHLBI). */
const MIN_SAFE = { male: 1500, female: 1200 };

const NBSP = '\u00a0';
const INPUT = 'w-full px-3 sm:px-4 py-3 border rounded-lg focus:ring-2 focus:border-transparent transition-colors';
const INPUT_OK = 'border-gray-300 focus:ring-blue-500';
const INPUT_BAD = 'border-red-300 bg-red-50 focus:ring-red-500';

export default function CaloriesCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [age, setAge] = useState<string>('30');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [height, setHeight] = useState<string>('175');
  const [weight, setWeight] = useState<string>('75');
  const [activityLevel, setActivityLevel] = useState<string>('moderate');
  const [goal, setGoal] = useState<Goal>('maintain');
  const [macroSplit, setMacroSplit] = useState<string>('balanced');

  const ageYears = parseInt(age) || 0;
  const weightKg = parseFloat(weight) || 0;
  const heightCm = parseFloat(height) || 0;

  // До 18 лет вместо взрослой формулы — норма возрастной группы: вес и рост в ней не участвуют
  const isChild = ageYears >= 1 && ageYears < ADULT_AGE;
  const childGroup = childNorm(ageYears);

  // Опечатки: рост 17 или вес 750 раньше давали «норму» 1 102 и 13 096 ккал
  const ageError = age === '' ? null : ageYears < 1 ? t('bmi.errors.ageMin') : ageYears > 120 ? t('bmi.errors.ageMax') : null;
  const weightError = weight === '' || isChild ? null : weightKg < 20 ? t('bmi.errors.weightMin') : weightKg > 300 ? t('bmi.errors.weightMax') : null;
  const heightError = height === '' || isChild ? null : heightCm < 100 ? t('bmi.errors.heightMinCm') : heightCm > 250 ? t('bmi.errors.heightMaxCm') : null;
  const fieldErrors = [ageError, weightError, heightError].filter((error): error is string => Boolean(error));

  const calculateCalories = () => {
    if (isChild || fieldErrors.length > 0 || ageYears <= 0 || weightKg <= 0 || heightCm <= 0) return null;

    const bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * ageYears) + (gender === 'male' ? 5 : -161);
    const maintenance = bmr * (ACTIVITY_LEVELS.find(level => level.id === activityLevel)?.coefficient || 1.55);
    const exact: Record<Goal, number> = {
      maintain: maintenance,
      lose: maintenance - Math.min(maintenance * LOSE_SHARE, LOSE_MAX),
      gain: maintenance * (1 + GAIN_SHARE)
    };
    const calories: Record<Goal, number> = {
      maintain: Math.round(exact.maintain),
      lose: Math.round(exact.lose),
      gain: Math.round(exact.gain)
    };

    const split = MACRO_SPLITS.find(item => item.id === macroSplit) || MACRO_SPLITS[0];
    const macro = (share: number, kcalPerGram: number) => {
      const kcal = exact[goal] * (share / 100);
      return { grams: Math.round(kcal / kcalPerGram), calories: Math.round(kcal), percentage: share };
    };
    const macros = { protein: macro(split.protein, 4), fats: macro(split.fats, 9), carbs: macro(split.carbs, 4) };

    // «Похудеть» теперь видно всем сразу, поэтому предостережение стоит рядом с этим числом:
    // вес уже ниже нормы либо результат меньше безопасного минимума.
    const bmi = Number((weightKg / (heightCm / 100) ** 2).toFixed(1));
    const loseWarning = bmi < WHO_SCALE.from[0]
      ? t('calories.underweightWarning', { bmi: formatFixed(bmi, 1) })
      : exact.lose < MIN_SAFE[gender]
        ? t('calories.lowCalorieWarning', { min: MIN_SAFE[gender].toLocaleString(NUMBER_LOCALE) })
        : null;

    const recommendations: string[] = [];

    if (goal === 'lose') {
      recommendations.push(t('calories.recommendations.loseCalorieDeficit'));
      recommendations.push(t('calories.recommendations.loseProtein'));
      recommendations.push(t('calories.recommendations.loseWater'));
      recommendations.push(t('calories.recommendations.loseGradual'));
    } else if (goal === 'gain') {
      recommendations.push(t('calories.recommendations.gainMeals'));
      recommendations.push(t('calories.recommendations.gainStrength'));
      recommendations.push(t('calories.recommendations.gainCaloric'));
      recommendations.push(t('calories.recommendations.gainProtein'));
    } else {
      recommendations.push(t('calories.recommendations.maintainBalance'));
      recommendations.push(t('calories.recommendations.maintainQuality'));
      recommendations.push(t('calories.recommendations.maintainVariety'));
    }

    if (activityLevel === 'sedentary') {
      recommendations.push(t('calories.recommendations.sedentaryWalk'));
    } else if (activityLevel === 'extreme') {
      recommendations.push(t('calories.recommendations.extremeRecovery'));
    }

    if (gender === 'female') {
      recommendations.push(t('calories.recommendations.femaleHormones'));
      recommendations.push(t('calories.recommendations.femaleNutrients'));
    } else {
      recommendations.push(t('calories.recommendations.maleProtein'));
    }

    return { bmr: Math.round(bmr), calories, macros, loseWarning, recommendations };
  };

  // Синхронный расчёт (не useState+useEffect): пререндер сохраняет страницу с
  // числами, и первый клиентский рендер обязан выдать те же числа — иначе
  // гидратация падает (#418/#425). См. эталонный рефакторинг BMICalculator.
  const results = useMemo(
    calculateCalories,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [age, gender, height, weight, activityLevel, goal, macroSplit, i18n.language]
  );

  const kcal = (value: number) => `${value.toLocaleString(NUMBER_LOCALE)}${NBSP}${t('calories.kcal')}`;

  /** Число для одной цели; нажатие выбирает цель, под которую ниже считаются белки, жиры и углеводы. */
  const goalButton = (id: Goal, calories: Record<Goal, number>) => {
    const diff = calories[id] - calories.maintain;
    return (
      <button
        key={id}
        onClick={() => setGoal(id)}
        aria-pressed={goal === id}
        className={`p-3 sm:p-4 rounded-lg border-2 transition-all text-left ${id === 'maintain' ? 'col-span-2 lg:col-span-1 xl:col-span-2' : ''} ${
          goal === id ? 'border-green-600 bg-green-50' : 'border-gray-200 hover:border-gray-300'
        }`}
      >
        <div className="text-sm font-medium text-gray-700">{t(`calculators:calories.goals.${id}.name`)}</div>
        <div className={`font-bold text-green-700 ${id === 'maintain' ? 'text-3xl' : 'text-xl'}`}>
          {calories[id].toLocaleString(NUMBER_LOCALE)}{NBSP}<span className="text-sm font-medium">{t('calories.kcal')}</span>
        </div>
        {id !== 'maintain' && (
          <div className="text-xs text-gray-600">{t(diff < 0 ? 'calories.kcalLess' : 'calories.kcalMore', { kcal: Math.abs(diff).toLocaleString(NUMBER_LOCALE) })}</div>
        )}
      </button>
    );
  };

  const macroTile = (name: string, macro: { grams: number; percentage: number }, color: string) => (
    <div className={`rounded-lg px-1 py-3 text-center ${color}`}>
      <div className="text-xs sm:text-sm font-medium">{name}</div>
      <div className="text-lg sm:text-xl font-bold">{macro.grams.toLocaleString(NUMBER_LOCALE)}{NBSP}{t('common:exportDoc.g')}</div>
      <div className="text-xs">{macro.percentage}%</div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-lime-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Apple className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('calories.heading')}</h1>
            <p className="text-gray-600">{t('calories.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="calories" />

      {/* На телефоне карточки идут подряд: данные и активность → три числа → белки, жиры, углеводы.
          На компьютере первая и третья стоят друг под другом слева, результат — справа на обе строки. */}
      <div className="grid lg:grid-cols-3 lg:grid-rows-[auto_1fr] gap-6 lg:gap-x-8">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">{t('calories.basicData')}</h2>

          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setGender('male')}
                aria-pressed={gender === 'male'}
                className={`flex items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all ${
                  gender === 'male'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-gray-300 text-gray-600'
                }`}
              >
                <Users className="w-5 h-5 flex-shrink-0" />
                <span className="text-sm font-medium">{t('calories.male')}</span>
              </button>
              <button
                onClick={() => setGender('female')}
                aria-pressed={gender === 'female'}
                className={`flex items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all ${
                  gender === 'female'
                    ? 'border-pink-500 bg-pink-50 text-pink-700'
                    : 'border-gray-200 hover:border-gray-300 text-gray-600'
                }`}
              >
                <Heart className="w-5 h-5 flex-shrink-0" />
                <span className="text-sm font-medium">{t('calories.female')}</span>
              </button>
            </div>

            <div>
              {/* Ползунки только с планшета: на телефоне они отодвигали ответ на экран ниже */}
              <div className="grid grid-cols-3 gap-2 sm:gap-6">
                <div>
                  <label htmlFor="age" className="block text-sm font-medium text-gray-700 mb-2">{t('calories.age')}</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    id="age"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="30"
                    min="1"
                    max="120"
                    aria-invalid={ageError ? true : undefined}
                    className={`${INPUT} ${ageError ? INPUT_BAD : INPUT_OK}`}
                  />
                </div>

                <div>
                  <label htmlFor="weight" className="block text-sm font-medium text-gray-700 mb-2">{t('calories.weight')}, {t('bmi.weightUnit')}</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    id="weight"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="70"
                    step="0.1"
                    aria-invalid={weightError ? true : undefined}
                    className={`${INPUT} ${weightError ? INPUT_BAD : INPUT_OK}`}
                  />
                  <div className="hidden sm:block mt-5">
                    <RangeSlider
                      ariaLabel={t('calories.weight')}
                      value={weightKg || 70}
                      onChange={(val) => setWeight(String(val))}
                      min={30}
                      max={200}
                      step={1}
                      showValue={false}
                      formatValue={(v) => `${v} ${t('bmi.weightUnit')}`}
                      color="#10b981"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="height" className="block text-sm font-medium text-gray-700 mb-2">{t('calories.height')}, {t('bmi.heightUnitCm')}</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    id="height"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    placeholder="170"
                    aria-invalid={heightError ? true : undefined}
                    className={`${INPUT} ${heightError ? INPUT_BAD : INPUT_OK}`}
                  />
                  <div className="hidden sm:block mt-5">
                    <RangeSlider
                      ariaLabel={t('calories.height')}
                      value={heightCm || 170}
                      onChange={(val) => setHeight(String(val))}
                      min={120}
                      max={220}
                      step={1}
                      showValue={false}
                      formatValue={(v) => `${v} ${t('bmi.heightUnitCm')}`}
                      color="#3b82f6"
                    />
                  </div>
                </div>
              </div>

              {fieldErrors.map((error) => (
                <p key={error} role="alert" className="mt-2 flex items-start gap-2 text-sm text-red-600">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </p>
              ))}
            </div>

            <fieldset>
              <legend className="block text-sm font-medium text-gray-700 mb-1">{t('calories.activityLevel')}</legend>
              <div className="grid sm:grid-cols-2 sm:gap-x-6">
                {ACTIVITY_LEVELS.map((level) => (
                  <label key={level.id} className="flex items-center min-h-[44px] py-1 cursor-pointer">
                    <input
                      type="radio"
                      name="activityLevel"
                      value={level.id}
                      checked={activityLevel === level.id}
                      onChange={(e) => setActivityLevel(e.target.value)}
                      className="h-4 w-4 flex-shrink-0 text-blue-600 focus:ring-blue-500 border-gray-300"
                    />
                    <span className="ml-3">
                      <span className="block text-sm font-medium text-gray-900">{t(`calculators:calories.activityLevels.${level.id}.name`)}</span>
                      <span className="block text-xs text-gray-600">{t(`calculators:calories.activityLevels.${level.id}.description`)}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 lg:col-start-3 lg:row-start-1 lg:row-span-2 lg:self-start">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">{t('calories.yourCalorieNorm')}</h2>

          {results ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
                {goalButton('maintain', results.calories)}
                {goalButton('lose', results.calories)}
                {goalButton('gain', results.calories)}
              </div>

              {results.loseWarning && (
                <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span><strong>{t('calculators:calories.goals.lose.name')}.</strong> {results.loseWarning}</span>
                </div>
              )}

              <p className="text-sm text-gray-600">{t('calories.goalHint')}</p>

              <div className="border-t border-gray-200 pt-3 text-sm text-gray-700">
                {t('calories.bmr')}: <strong className="whitespace-nowrap">{kcal(results.bmr)}</strong>
                <div className="text-xs text-gray-600">{t('calories.bmrDescription')}</div>
              </div>
            </div>
          ) : childGroup ? (
            <div className="space-y-4">
              <div className="rounded-lg border-2 border-green-600 bg-green-50 p-3 sm:p-4">
                <div className="text-sm font-medium text-gray-700">
                  {t(gender === 'male' ? 'calories.childBoys' : 'calories.childGirls', { age: i18n.language === 'kk' ? childGroup.kk : childGroup.ru })}
                </div>
                <div className="text-3xl font-bold text-green-700">{kcal(gender === 'male' ? childGroup.m : childGroup.f)}</div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">{t('calories.childNote')}</div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              {t('calories.enterDataPrompt')}
            </div>
          )}
        </div>

        {results && (
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">{t('calories.macronutrients')}</h2>
            <p className="text-sm text-gray-600 mb-4">
              {t(`calculators:calories.goals.${goal}.name`)}: <span className="whitespace-nowrap">{kcal(results.calories[goal])}</span> {t('calories.perDay')}
            </p>

            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {macroTile(t('calories.protein'), results.macros.protein, 'bg-red-50 text-red-700')}
              {macroTile(t('calories.fats'), results.macros.fats, 'bg-yellow-50 text-yellow-800')}
              {macroTile(t('calories.carbs'), results.macros.carbs, 'bg-green-50 text-green-700')}
            </div>

            <h3 className="text-sm font-medium text-gray-700 mt-5 mb-3">{t('calories.macroDistribution')}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {MACRO_SPLITS.map((split) => (
                <button
                  key={split.id}
                  onClick={() => setMacroSplit(split.id)}
                  aria-pressed={macroSplit === split.id}
                  className={`p-3 rounded-lg border-2 transition-all text-left ${
                    macroSplit === split.id
                      ? 'border-teal-500 bg-teal-50 text-teal-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700'
                  }`}
                >
                  <div className="font-medium">{t(`calculators:calories.macroSplits.${split.id}.name`)}</div>
                  <div className="text-xs text-gray-600">{t(`calculators:calories.macroSplits.${split.id}.description`)}</div>
                  <div className="text-xs mt-1">{t('calories.macroShares', { protein: split.protein, fats: split.fats, carbs: split.carbs })}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {results && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('calories.personalRecommendations')}</h2>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-semibold text-gray-900 mb-4">{t('calories.nutritionAndRoutine')}</h3>
              <div className="space-y-2">
                {results.recommendations.slice(0, Math.ceil(results.recommendations.length / 2)).map((recommendation, index) => (
                  <div key={index} className="flex items-start space-x-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                    <span className="text-sm text-gray-700">{recommendation}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-gray-900 mb-4">{t('calories.additionalTips')}</h3>
              <div className="space-y-2">
                {results.recommendations.slice(Math.ceil(results.recommendations.length / 2)).map((recommendation, index) => (
                  <div key={index} className="flex items-start space-x-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                    <span className="text-sm text-gray-700">{recommendation}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <NextSteps calculatorId="calories" />

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('calories.formulaTitle')}</h2>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-blue-50 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-3">{t('calories.formulaMale')}</h3>
            <div className="font-mono text-sm text-blue-800 bg-white p-3 rounded">
              {t('calories.formulaMaleText')}
            </div>
          </div>

          <div className="bg-pink-50 rounded-lg p-4">
            <h3 className="font-semibold text-pink-900 mb-3">{t('calories.formulaFemale')}</h3>
            <div className="font-mono text-sm text-pink-800 bg-white p-3 rounded">
              {t('calories.formulaFemaleText')}
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 bg-green-50 rounded-lg">
          <div className="flex items-start space-x-2">
            <Info className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-green-900 mb-1">
                {t('calories.formulaAdvantagesTitle')}
              </h3>
              <div className="text-green-800 text-sm space-y-1">
                <p>• {t('calories.formulaAdvantages.modern')}</p>
                <p>• {t('calories.formulaAdvantages.comprehensive')}</p>
                <p>• {t('calories.formulaAdvantages.suitable')}</p>
                <p>• {t('calories.formulaAdvantages.professional')}</p>
                <p>• {t('calories.formulaAdvantages.accurate')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('calories.macroGuideTitle')}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          <div className="text-center p-6 bg-red-50 rounded-lg">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <span className="text-2xl">🥩</span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('calories.proteinTitle')}</h3>
            <div className="text-sm text-gray-600 space-y-1">
              <div><strong>{t('calories.proteinCalories')}</strong></div>
              <div>{t('calories.proteinSources')}</div>
              <div>{t('calories.proteinFunction')}</div>
            </div>
          </div>

          <div className="text-center p-6 bg-yellow-50 rounded-lg">
            <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <span className="text-2xl">🥑</span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('calories.fatsTitle')}</h3>
            <div className="text-sm text-gray-600 space-y-1">
              <div><strong>{t('calories.fatsCalories')}</strong></div>
              <div>{t('calories.fatsSources')}</div>
              <div>{t('calories.fatsFunction')}</div>
            </div>
          </div>

          <div className="text-center p-6 bg-green-50 rounded-lg">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <span className="text-2xl">🍞</span>
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('calories.carbsTitle')}</h3>
            <div className="text-sm text-gray-600 space-y-1">
              <div><strong>{t('calories.carbsCalories')}</strong></div>
              <div>{t('calories.carbsSources')}</div>
              <div>{t('calories.carbsFunction')}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Диаграмма макронутриентов */}
      {results && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: t('calories.protein'), value: results.macros.protein.grams },
              { name: t('calories.fats'), value: results.macros.fats.grams },
              { name: t('calories.carbs'), value: results.macros.carbs.grams },
            ]}
            title={t('calories.macroDistributionChartTitle')}
            formatValue={(value) => `${value} ${t('common:exportDoc.g')}`}
          />
        </div>
      )}

      {/* Экспорт результатов */}
      {results && (
        <div className="mt-6">
          <ExportButtons
            data={{
              title: t('calories.exportDoc.title'),
              subtitle: `${t('calories.exportDoc.goal')}: ${t(`calories.exportDoc.${goal}`)}`,
              sections: [
                {
                  title: t('common:exportDoc.parameters'),
                  data: [
                    { label: t('common:exportDoc.age'), value: `${age} ${pluralize(i18n.language, parseInt(age) || 0, 'год', 'года', 'лет')}` },
                    { label: t('common:exportDoc.weight'), value: `${weight} ${t('common:exportDoc.kg')}` },
                    { label: t('common:exportDoc.height'), value: `${height} ${t('common:exportDoc.cm')}` },
                    { label: t('common:exportDoc.sex'), value: gender === 'male' ? t('common:exportDoc.male') : t('common:exportDoc.female') },
                  ]
                },
                {
                  title: t('common:exportDoc.results'),
                  data: [
                    { label: t('calories.exportDoc.bmr'), value: kcal(results.bmr) },
                    { label: t('calories.exportDoc.maintain'), value: kcal(results.calories.maintain) },
                    { label: t('calories.exportDoc.lose'), value: `${kcal(results.calories.lose)}${results.loseWarning ? ` (${results.loseWarning})` : ''}` },
                    { label: t('calories.exportDoc.gain'), value: kcal(results.calories.gain) },
                    { label: t('calories.exportDoc.protein'), value: `${results.macros.protein.grams} ${t('common:exportDoc.g')}` },
                    { label: t('calories.exportDoc.fats'), value: `${results.macros.fats.grams} ${t('common:exportDoc.g')}` },
                    { label: t('calories.exportDoc.carbs'), value: `${results.macros.carbs.grams} ${t('common:exportDoc.g')}` },
                  ]
                }
              ],
              footer: t('common:buttons.calculatedOn')
            }}
            filename="calories-calculation"
          />
        </div>
      )}

      {/* Medical sources (Apple App Store Guideline 1.4.1 compliance) */}
      <MedicalDisclaimer
        sources={[
          {
            title: 'Mifflin MD, St Jeor ST, et al. "A new predictive equation for resting energy expenditure in healthy individuals" (1990)',
            url: 'https://pubmed.ncbi.nlm.nih.gov/2305711/',
            description: i18n.language === 'kk'
              ? 'Am J Clin Nutr. 51(2):241-7. Миффлин-Сан Жеор формуласының түпнұсқа рецензияланған жарияланымы — калькулятор негізгі алмасуды (BMR) осы формуламен есептейді.'
              : 'Am J Clin Nutr. 51(2):241-7. Оригинальная рецензируемая публикация формулы Миффлина-Сан Жеора, которая используется в этом калькуляторе для расчёта базального метаболизма (BMR).',
          },
          {
            title: 'Academy of Nutrition and Dietetics — Position Paper on Energy Estimation',
            url: 'https://www.jandonline.org/article/S2212-2672(14)01200-6/fulltext',
            description: i18n.language === 'kk'
              ? 'J Acad Nutr Diet. Миффлин-Сан Жеор теңдеуінің қалыпты және артық салмақты сау ересектер үшін дәлдігін растайтын рецензияланған жұмыс.'
              : 'J Acad Nutr Diet. Рецензируемое подтверждение точности уравнения Миффлина-Сан Жеора для здоровых взрослых нормального и избыточного веса.',
          },
          {
            title: 'USDA / HHS — Dietary Guidelines for Americans 2025–2030',
            url: 'https://www.dietaryguidelines.gov/',
            description: i18n.language === 'kk'
              ? 'АҚШ Ауыл шаруашылығы және Денсаулық сақтау министрліктері. 2025–2030 жылдарға арналған қолданыстағы тамақтану ұсынымдары (2026 жылғы қаңтарда шыққан).'
              : 'Министерства сельского хозяйства и здравоохранения США. Действующие рекомендации по питанию на 2025–2030 годы (выпущены в январе 2026).',
          },
          {
            title: 'WHO — Healthy diet fact sheet',
            url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet',
            description: i18n.language === 'kk'
              ? 'Дүниежүзілік денсаулық сақтау ұйымы. Дұрыс тамақтану бойынша жаһандық ұсынымдар: жалпы тұтыну, қант, тұз және қаныққан майларды шектеу.'
              : 'World Health Organization. Глобальные рекомендации по здоровому питанию: общее потребление, ограничения сахаров, соли, насыщенных жиров.',
          },
          {
            title: 'Institute of Medicine — Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids (Macronutrients)',
            url: 'https://nap.nationalacademies.org/catalog/10490/dietary-reference-intakes-for-energy-carbohydrate-fiber-fat-fatty-acids-cholesterol-protein-and-amino-acids',
            description: i18n.language === 'kk'
              ? 'National Academies Press. Макронутриенттерді бөлуге арналған AMDR ауқымдарының дереккөзі.'
              : 'National Academies Press. Источник диапазонов AMDR для распределения макронутриентов.',
          },
        ]}
      />

      <PageGuide guide={caloriesGuide} />

      {/* FAQ */}
      <CalculatorExamples calculatorId="calories" />
      <MethodologySection calculatorId="calories" />
      <FAQSection
        items={[
          { question: t('calories.faq.q1'), answer: t('calories.faq.a1') },
          { question: t('calories.faq.q2'), answer: t('calories.faq.a2') },
          { question: t('calories.faq.q3'), answer: t('calories.faq.a3') },
          { question: t('calories.faq.q4'), answer: t('calories.faq.a4') },
          { question: t('calories.faq.q5'), answer: t('calories.faq.a6') }
        ]}
        sources={[
          { title: 'Mifflin-St Jeor (1990) PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/2305711/' },
          { title: 'WHO — Healthy diet', url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet' },
          { title: 'USDA Dietary Guidelines 2025–2030', url: 'https://www.dietaryguidelines.gov/' },
        ]}
      />

      {/* Виджет для встраивания */}
      <ExpertBlock />
      <EmbedWidget
        calculatorId="calories"
        calculatorTitle={t('calories.heading')}
      />
      <LastUpdated calculatorId="calories" />
    </div>
  );
}
