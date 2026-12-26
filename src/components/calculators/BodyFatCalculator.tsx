import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { MedicalDisclaimer } from '../ui/MedicalDisclaimer';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { RangeSlider } from '../ui/RangeSlider';
import { QuickAnswer } from '../ui/QuickAnswer';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { bodyFatGuide } from '../../data/guides/body-fat';
import { formatFixed } from '../../utils/localeFormat';

// Морские формулы U.S. Navy
function navyBodyFat(gender: 'male' | 'female', height: number, neck: number, waist: number, hip: number): number {
  if (gender === 'male') {
    // BF% = 495 / (1.0324 - 0.19077 × log10(waist - neck) + 0.15456 × log10(height)) - 450
    return 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450;
  } else {
    // Female: 495 / (1.29579 - 0.35004 × log10(waist + hip - neck) + 0.22100 × log10(height)) - 450
    return 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.22100 * Math.log10(height)) - 450;
  }
}

function getCategory(bf: number, gender: 'male' | 'female'): { key: string; color: string } {
  if (gender === 'male') {
    if (bf < 6) return { key: 'essential', color: 'blue' };
    if (bf < 14) return { key: 'athletes', color: 'green' };
    if (bf < 18) return { key: 'fitness', color: 'teal' };
    if (bf < 25) return { key: 'average', color: 'amber' };
    return { key: 'obese', color: 'red' };
  } else {
    if (bf < 14) return { key: 'essential', color: 'blue' };
    if (bf < 21) return { key: 'athletes', color: 'green' };
    if (bf < 25) return { key: 'fitness', color: 'teal' };
    if (bf < 32) return { key: 'average', color: 'amber' };
    return { key: 'obese', color: 'red' };
  }
}

const COLOR_MAP: Record<string, { bg: string; border: string; text: string }> = {
  blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
  green: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700' },
  teal: { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-700' },
  amber: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700' },
  red: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700' },
};

// Порог «талия ÷ рост» — клинический протокол МЗ РК «Ожирение у взрослых», табл. 2
const WAIST_TO_HEIGHT = 0.5;

type Gender = 'male' | 'female';
interface Measures { height: string; weight: string; neck: string; waist: string; hip: string; target: string }

// Стартовые значения: при смене пола меняются, только если человек ещё ничего не ввёл сам
const DEFAULTS: Record<Gender, Measures> = {
  male: { height: '175', weight: '70', neck: '37', waist: '85', hip: '95', target: '15' },
  female: { height: '165', weight: '62', neck: '32', waist: '75', hip: '98', target: '24' },
};

export default function BodyFatCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [gender, setGender] = useState<Gender>('male');
  const [values, setValues] = useState<Measures>(DEFAULTS.male);
  const { height, weight, neck, waist, hip, target } = values;
  const setValue = (key: keyof Measures) => (v: number) => setValues(prev => ({ ...prev, [key]: String(v) }));

  const changeGender = (next: Gender) => {
    if (next === gender) return;
    const untouched = (Object.keys(values) as (keyof Measures)[]).every(key => values[key] === DEFAULTS[gender][key]);
    setGender(next);
    setValues(prev => (untouched ? DEFAULTS[next] : { ...prev, target: DEFAULTS[next].target }));
  };

  const results = useMemo(() => {
    const h = parseFloat(height) || 0;
    const w = parseFloat(weight) || 0;
    const n = parseFloat(neck) || 0;
    const wa = parseFloat(waist) || 0;
    const hp = parseFloat(hip) || 0;

    if (h <= 0 || w <= 0 || n <= 0 || wa <= 0 || (gender === 'female' && hp <= 0)) return null;

    const bf = navyBodyFat(gender, h, n, wa, hp);
    if (!isFinite(bf) || bf < 0 || bf > 60) return null;

    const fatMass = (bf / 100) * w;
    const leanMass = w - fatMass;
    // Категория — по тому же округлённому до 0,1 значению, что видит пользователь: 13,96% показывались как «14,0%» со «спортсменами».
    const category = getCategory(Math.round(bf * 10) / 10, gender);

    // Вес при целевом проценте: безжировая масса не меняется
    const goal = parseFloat(target) || 0;
    const targetWeight = leanMass / (1 - goal / 100);
    const whtr = Math.round((wa / h) * 100) / 100;

    return {
      bf: formatFixed(bf, 1),
      bfNumber: bf,
      fatMass: formatFixed(fatMass, 1),
      leanMass: formatFixed(leanMass, 1),
      category: category.key,
      color: category.color,
      goal,
      targetWeight: formatFixed(targetWeight, 1),
      toLose: formatFixed(w - targetWeight, 1),
      goalReached: Math.round(bf * 10) / 10 <= goal,
      whtr: formatFixed(whtr, 2),
      whtrHigh: whtr > WAIST_TO_HEIGHT,
    };
  }, [gender, height, weight, neck, waist, hip, target]);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-pink-500 to-rose-600 rounded-lg flex items-center justify-center">
          <Activity className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('body-fat.h1')}</h1>
          <p className="text-gray-600">{t('body-fat.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="body-fat" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold">{t('body-fat.parameters')}</h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{t('body-fat.gender')}</label>
            <div className="flex gap-2">
              <button onClick={() => changeGender('male')} aria-pressed={gender === 'male'}
                className={`flex-1 p-3 rounded-lg border ${gender === 'male' ? 'bg-pink-600 text-white border-pink-600' : 'bg-white border-gray-300'}`}>
                👨 {t('body-fat.male')}
              </button>
              <button onClick={() => changeGender('female')} aria-pressed={gender === 'female'}
                className={`flex-1 p-3 rounded-lg border ${gender === 'female' ? 'bg-pink-600 text-white border-pink-600' : 'bg-white border-gray-300'}`}>
                👩 {t('body-fat.female')}
              </button>
            </div>
          </div>

          <RangeSlider label={t('body-fat.height')} value={parseFloat(height) || 0} onChange={setValue('height')}
            min={120} max={230} step={1} formatValue={v => `${v} см`} />
          <RangeSlider label={t('body-fat.weight')} value={parseFloat(weight) || 0} onChange={setValue('weight')}
            min={30} max={200} step={1} formatValue={v => `${v} кг`} />
          <RangeSlider label={t('body-fat.neck')} value={parseFloat(neck) || 0} onChange={setValue('neck')}
            min={20} max={60} step={0.5} formatValue={v => `${v} см`} />
          <RangeSlider label={t('body-fat.waist')} value={parseFloat(waist) || 0} onChange={setValue('waist')}
            min={50} max={150} step={0.5} formatValue={v => `${v} см`} />
          {gender === 'female' && (
            <RangeSlider label={t('body-fat.hip')} value={parseFloat(hip) || 0} onChange={setValue('hip')}
              min={60} max={150} step={0.5} formatValue={v => `${v} см`} />
          )}
          <RangeSlider label={t('body-fat.target')} value={parseFloat(target) || 0} onChange={setValue('target')}
            min={gender === 'male' ? 6 : 14} max={35} step={1} formatValue={v => `${v}%`} />

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-900">
            {t('body-fat.measurementTip')}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold">{t('body-fat.resultsTitle')}</h2>

          {results ? (
            <>
              <div className={`rounded-lg p-6 border ${COLOR_MAP[results.color].bg} ${COLOR_MAP[results.color].border}`}>
                <div className="text-sm text-gray-600">{t('body-fat.bodyFatPercent')}</div>
                <div className={`text-5xl font-bold ${COLOR_MAP[results.color].text}`}>{results.bf}%</div>
                <div className={`text-sm font-medium mt-2 ${COLOR_MAP[results.color].text}`}>
                  {t(`body-fat.categories.${results.category}`)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-xs text-gray-600">{t('body-fat.fatMass')}</div>
                  <div className="text-xl font-bold">{results.fatMass} кг</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-xs text-gray-600">{t('body-fat.leanMass')}</div>
                  <div className="text-xl font-bold">{results.leanMass} кг</div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-xs text-gray-600">{t('body-fat.targetWeight', { target: results.goal })}</div>
                {results.goalReached ? (
                  <div className="text-sm font-medium mt-1">{t('body-fat.targetReached')}</div>
                ) : (
                  <>
                    <div className="text-xl font-bold">{results.targetWeight} кг</div>
                    <div className="text-xs text-gray-600 mt-1">{t('body-fat.targetLose', { kg: results.toLose })}</div>
                  </>
                )}
              </div>

              <div className={`rounded-lg p-4 border ${results.whtrHigh ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200'}`}>
                <div className="text-xs text-gray-600">{t('body-fat.whtr')}</div>
                <div className={`text-xl font-bold ${results.whtrHigh ? 'text-amber-700' : 'text-green-700'}`}>{results.whtr}</div>
                <div className="text-xs text-gray-600 mt-1">{t(results.whtrHigh ? 'body-fat.whtrHigh' : 'body-fat.whtrOk')}</div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 text-sm">
                <div className="font-medium mb-2">{t('body-fat.ranges')} ({gender === 'male' ? '♂' : '♀'})</div>
                <div className="space-y-1 text-xs">
                  {gender === 'male' ? (
                    <>
                      <div>• 2-5%: {t('body-fat.categories.essential')}</div>
                      <div>• 6-13%: {t('body-fat.categories.athletes')}</div>
                      <div>• 14-17%: {t('body-fat.categories.fitness')}</div>
                      <div>• 18-24%: {t('body-fat.categories.average')}</div>
                      <div>• 25%+: {t('body-fat.categories.obese')}</div>
                    </>
                  ) : (
                    <>
                      <div>• 10-13%: {t('body-fat.categories.essential')}</div>
                      <div>• 14-20%: {t('body-fat.categories.athletes')}</div>
                      <div>• 21-24%: {t('body-fat.categories.fitness')}</div>
                      <div>• 25-31%: {t('body-fat.categories.average')}</div>
                      <div>• 32%+: {t('body-fat.categories.obese')}</div>
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="text-gray-500 text-center py-8">{t('body-fat.enterData')}</div>
          )}
        </div>
      </div>

      {results && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('body-fat.title'),
              sections: [{ title: t('body-fat.resultsTitle'), data: [
                { label: t('body-fat.bodyFatPercent'), value: `${results.bf}%` },
                { label: t('body-fat.fatMass'), value: `${results.fatMass} кг` },
                { label: t('body-fat.leanMass'), value: `${results.leanMass} кг` },
                { label: t('body-fat.whtr'), value: results.whtr },
                ...(results.goalReached ? [] : [{ label: t('body-fat.targetWeight', { target: results.goal }), value: `${results.targetWeight} кг` }]),
              ]}],
              footer: 'Calk.kz'
            }}
            filename="body-fat"
          />
        </div>
      )}

      <ExpertBlock />

      {/* Medical sources (Apple App Store Guideline 1.4.1 compliance) */}
      <MedicalDisclaimer
        sources={[
          {
            title: 'Hodgdon JA, Beckett MB. "Prediction of percent body fat for U.S. Navy men and women from body circumferences and height" (1984)',
            url: 'https://apps.dtic.mil/sti/citations/ADA143890',
            description: i18n.language === 'kk'
              ? 'Naval Health Research Center Reports 84-29 және 84-11. Антропометриялық өлшемдер бойынша май пайызын бағалауға арналған U.S. Navy формуласының түпнұсқа жарияланымы — калькулятор осы формуламен есептейді.'
              : 'Naval Health Research Center Reports 84-29 и 84-11. Оригинальная публикация формулы U.S. Navy для оценки процента жира по антропометрическим измерениям, используемой в этом калькуляторе.',
          },
          {
            title: 'ACE — Body Fat Percentage: Averages in Men and Women',
            url: 'https://www.acefitness.org/about-ace/press-room/in-the-news/8602/body-fat-percentage-charting-averages-in-men-and-women-very-well-health/',
            description: i18n.language === 'kk'
              ? 'American Council on Exercise. Орташа деңгей — ерлерде 18–24%, әйелдерде 25–31%; ерлерде 6%-дан, әйелдерде 14%-дан төмен болуы денсаулыққа қауіпті.'
              : 'American Council on Exercise. Средний уровень — 18–24% у мужчин и 25–31% у женщин; ниже 6% у мужчин и 14% у женщин — опасно для здоровья.',
          },
          {
            title: 'Circumference-based body fat equations vs DXA (International Journal of Obesity, 2025)',
            url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11999870/',
            description: i18n.language === 'kk'
              ? '1 904 әскери қызметші: айналымдар бойынша формула мен биоимпеданс DXA-мен (рентгендік денситометрия) салыстырылды, соның ішінде азиат текті адамдар бөлек.'
              : '1 904 военнослужащих: формулу по обхватам и биоимпеданс сравнили с DXA (рентгеновской денситометрией), отдельно — для людей азиатского происхождения.',
          },
        ]}
      />

      <NextSteps calculatorId="body-fat" />

      <PageGuide guide={bodyFatGuide} />

      <CalculatorExamples calculatorId="body-fat" />

      <MethodologySection calculatorId="body-fat" />

      <FAQSection items={[
        { question: t('body-fat.faq.q1'), answer: t('body-fat.faq.a1') },
        { question: t('body-fat.faq.q2'), answer: t('body-fat.faq.a2') },
        { question: t('body-fat.faq.q3'), answer: t('body-fat.faq.a3') },
        { question: t('body-fat.faq.q4'), answer: t('body-fat.faq.a4') },
        { question: t('body-fat.faq.q5'), answer: t('body-fat.faq.a5') },
        { question: t('body-fat.faq.q6'), answer: t('body-fat.faq.a6') },
        { question: t('body-fat.faq.q7'), answer: t('body-fat.faq.a7') },
      ]}
      sources={[
        { title: 'Hodgdon & Beckett (1984)', url: 'https://apps.dtic.mil/sti/citations/ADA143890' },
        { title: 'ACE Body Fat Averages', url: 'https://www.acefitness.org/about-ace/press-room/in-the-news/8602/body-fat-percentage-charting-averages-in-men-and-women-very-well-health/' },
        { title: 'Body Fat Equations vs DXA (2025)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11999870/' },
      ]} />
      <EmbedWidget calculatorId="body-fat" calculatorTitle={t('body-fat.title')} />
      <LastUpdated calculatorId="body-fat" />
    </div>
  );
}
