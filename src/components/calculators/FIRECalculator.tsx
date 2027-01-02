import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Flame, Target } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { getSources } from '../../data/calculatorSources';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { LastUpdated } from '../ui/LastUpdated';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { ExportButtons } from '../ui/ExportButtons';
import { RangeSlider } from '../ui/RangeSlider';
import { QuickAnswer } from '../ui/QuickAnswer';
import { pluralize } from '../../utils/pluralize';
import { formatFixed } from '../../utils/localeFormat';

type FIREType = 'lean' | 'regular' | 'fat';
const WITHDRAWAL_RATE: Record<FIREType, number> = {
  lean: 0.04,     // Lean FIRE — 4% (стандарт)
  regular: 0.04,  // Regular FIRE — 4%
  fat: 0.035,     // Fat FIRE — 3.5% (консервативнее)
};

export default function FIRECalculator() {
  const { t, i18n } = useTranslation('calculators');
  // kk не склоняет: «жыл» (лет/год) и «жас» (возраст) — без плюрализации
  const yWord = (n: number) => i18n.language === 'kk' ? 'жыл' : pluralize(i18n.language, n, 'год', 'года', 'лет');
  // Числа с десятыми («5,0 года») — слово как после дроби
  const yWord1 = yWord(0.5);
  const ageWord = (n: number) => i18n.language === 'kk' ? 'жас' : pluralize(i18n.language, n, 'год', 'года', 'лет');
  const [currentAge, setCurrentAge] = useState<string>('30');
  const [monthlyExpenses, setMonthlyExpenses] = useState<string>('300000');
  const [currentSavings, setCurrentSavings] = useState<string>('2000000');
  const [monthlySaving, setMonthlySaving] = useState<string>('150000');
  const [annualReturn, setAnnualReturn] = useState<string>('14');
  // Инфляция: расходы и цель — в сегодняшних тенге, поэтому капитал растёт по РЕАЛЬНОЙ доходности.
  // До 27.10.2026 номинальные 8% при инфляции 9,3% давали «FIRE через 19 лет», а в реальных
  // ценах цель не достигалась вовсе.
  const [inflation, setInflation] = useState<string>('9');
  const [fireType, setFireType] = useState<FIREType>('regular');

  const results = useMemo(() => {
    const age = parseFloat(currentAge) || 0;
    const expenses = parseFloat(monthlyExpenses) || 0;
    const savings = parseFloat(currentSavings) || 0;
    const save = parseFloat(monthlySaving) || 0;
    const nominal = (parseFloat(annualReturn) || 0) / 100;
    const infl = (parseFloat(inflation) || 0) / 100;
    const ret = (1 + nominal) / (1 + infl) - 1;
    if (expenses <= 0 || age <= 0) return null;

    // FIRE число = 25× годовые расходы (правило 4%) или 28.57× (3.5%)
    const wr = WITHDRAWAL_RATE[fireType];
    const fireNumber = (expenses * 12) / wr;

    // Симуляция: сколько лет до FIRE с учётом сложного процента
    const monthlyReturn = Math.pow(1 + ret, 1 / 12) - 1;
    let balance = savings;
    let months = 0;
    const maxMonths = 12 * 80; // максимум 80 лет
    while (balance < fireNumber && months < maxMonths) {
      balance = balance * (1 + monthlyReturn) + save;
      months++;
    }

    const years = months / 12;
    const ageAtFIRE = age + years;
    const achieved = balance >= fireNumber;

    // Сколько уже накоплено по отношению к цели
    const progress = Math.min(100, (savings / fireNumber) * 100);

    // Альтернативные сценарии (больше/меньше сбережений)
    const scenarios = [0.5, 0.75, 1, 1.25, 1.5].map(mult => {
      let b = savings;
      let m = 0;
      const s = save * mult;
      while (b < fireNumber && m < maxMonths) {
        b = b * (1 + monthlyReturn) + s;
        m++;
      }
      return {
        achieved: b >= fireNumber,
        monthlySaving: Math.round(save * mult),
        years: Number((m / 12).toFixed(1)),
        ageAtFIRE: Number((age + m / 12).toFixed(1)),
      };
    });

    return {
      fireNumber: Math.round(fireNumber),
      years: Number(years.toFixed(1)),
      ageAtFIRE: Math.round(ageAtFIRE),
      balance: Math.round(balance),
      achieved,
      progress: Number(progress.toFixed(1)),
      scenarios,
      withdrawalMonthly: Math.round(fireNumber * wr / 12),
      realReturn: (ret * 100).toFixed(1).replace('.', ','),
      multiplier: String(Math.round(10 / wr) / 10).replace('.', ','),
    };
  }, [currentAge, monthlyExpenses, currentSavings, monthlySaving, annualReturn, inflation, fireType]);

  const formatNumber = (n: number) => n.toLocaleString('ru-KZ') + '\u00A0₸';

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-red-500 to-orange-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <Flame className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('fire.title')}</h1>
          <p className="text-gray-600">{t('fire.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="fire" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold">{t('fire.parameters')}</h2>

          <RangeSlider label={t('fire.currentAge')} value={parseFloat(currentAge) || 0}
            onChange={v => setCurrentAge(String(v))} min={18} max={70} step={1} formatValue={v => `${v} ${ageWord(v)}`} />
          <RangeSlider label={t('fire.monthlyExpenses')} value={parseFloat(monthlyExpenses) || 0}
            onChange={v => setMonthlyExpenses(String(v))} min={50000} max={3000000} step={10000} formatValue={formatNumber} />
          <RangeSlider label={t('fire.currentSavings')} value={parseFloat(currentSavings) || 0}
            onChange={v => setCurrentSavings(String(v))} min={0} max={500000000} step={100000} formatValue={formatNumber} />
          <RangeSlider label={t('fire.monthlySaving')} value={parseFloat(monthlySaving) || 0}
            onChange={v => setMonthlySaving(String(v))} min={0} max={2000000} step={10000} formatValue={formatNumber} />
          <RangeSlider label={t('fire.annualReturn')} value={parseFloat(annualReturn) || 0}
            onChange={v => setAnnualReturn(String(v))} min={1} max={25} step={0.5} formatValue={v => `${v}%`} />
          <RangeSlider label={t('fire.inflation')} value={parseFloat(inflation) || 0}
            onChange={v => setInflation(String(v))} min={0} max={20} step={0.5} formatValue={v => `${v}%`} />
          {results && <p className="text-xs text-gray-500">{t('fire.realReturnNote', { rate: results.realReturn })}</p>}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{t('fire.type')}</label>
            <div className="space-y-2">
              {/* Lean и Regular считались одинаково (4%) — переключатель ничего не менял; выбор теперь по ставке снятия. */}
              {(['regular', 'fat'] as FIREType[]).map(f => (
                <button key={f} onClick={() => setFireType(f)}
                  className={`w-full p-3 rounded-lg border text-left ${fireType === f ? 'bg-red-50 border-red-500' : 'bg-white border-gray-300'}`}>
                  <div className="text-sm font-medium">{t(`fire.types.${f}`)}</div>
                  <div className="text-xs text-gray-500">{t(`fire.typesHint.${f}`)}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold">{t('fire.resultsTitle')}</h2>

          {results && (
            <>
              <div className="bg-gradient-to-r from-red-50 to-orange-50 rounded-lg p-6 border border-red-200">
                <div className="text-sm text-gray-600">{t('fire.fireNumber', { mult: results.multiplier })}</div>
                <div className="text-3xl font-bold text-red-700">{formatNumber(results.fireNumber)}</div>
                <div className="text-xs text-gray-500 mt-1">
                  = {formatNumber(parseFloat(monthlyExpenses) || 0)}/{i18n.language === 'kk' ? 'ай' : 'мес'} × 12 × {results.multiplier}
                </div>
              </div>

              <div className="bg-gradient-to-r from-orange-50 to-yellow-50 rounded-lg p-6 border border-orange-200">
                <div className="flex items-center gap-2 mb-1">
                  <Target className="w-5 h-5 text-orange-700" />
                  <span className="text-sm text-orange-900 font-medium">{t('fire.timeToFire')}</span>
                </div>
                {results.achieved ? (
                  <>
                    <div className="text-3xl font-bold text-orange-700">{formatFixed(results.years, 1)} {yWord1}</div>
                    <div className="text-sm text-orange-800">{t('fire.atAge')}: {results.ageAtFIRE} {ageWord(results.ageAtFIRE)}</div>
                  </>
                ) : (
                  <div className="text-sm font-medium text-orange-800">{t('fire.notAchieved')}</div>
                )}
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex justify-between mb-2 text-sm">
                  <span>{t('fire.progress')}</span>
                  <span className="font-semibold">{formatFixed(results.progress, 1)}%</span>
                </div>
                <div className="w-full bg-white rounded-full h-3">
                  <div className="bg-orange-500 h-3 rounded-full" style={{ width: `${results.progress}%` }} />
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
                <div className="font-medium text-blue-900 mb-1">{t('fire.whenAchieved')}</div>
                <div className="text-blue-800">{t('fire.monthlyFromCapital')}: <strong>{formatNumber(results.withdrawalMonthly)}</strong></div>
                <div className="text-xs text-blue-700 mt-1">{t('fire.withdrawalNote')}</div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-900 mb-2">{t('fire.scenarios')}</div>
                <div className="space-y-1 text-xs">
                  {results.scenarios.map((s, idx) => (
                    <div key={idx} className="bg-gray-50 rounded p-2 flex justify-between">
                      <span>{t('fire.saving')}: {formatNumber(s.monthlySaving)}</span>
                      <span className="font-semibold">{s.achieved
                        ? <>{formatFixed(s.years, 1)} {yWord1} ({formatFixed(s.ageAtFIRE, 1)} {ageWord(0.5)})</>
                        : t('fire.notAchievedShort')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {results && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('fire.title'),
              subtitle: t(`fire.types.${fireType}`),
              sections: [{ title: t('fire.resultsTitle'), data: [
                { label: t('fire.fireNumber', { mult: results.multiplier }), value: formatNumber(results.fireNumber) },
                { label: t('fire.timeToFire'), value: `${formatFixed(results.years, 1)} ${yWord1}` },
                { label: t('fire.atAge'), value: `${results.ageAtFIRE} ${ageWord(results.ageAtFIRE)}` },
                { label: t('fire.monthlyFromCapital'), value: formatNumber(results.withdrawalMonthly) },
              ]}],
              footer: 'Calk.kz'
            }}
            filename="fire"
          />
        </div>
      )}

      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="fire" />
      <MethodologySection calculatorId="fire" />
      <FAQSection items={[
        { question: t('fire.faq.q1'), answer: t('fire.faq.a1') },
        { question: t('fire.faq.q2'), answer: t('fire.faq.a2') },
        { question: t('fire.faq.q3'), answer: t('fire.faq.a3') },
        { question: t('fire.faq.q4'), answer: t('fire.faq.a4') },
        { question: t('fire.faq.q5'), answer: t('fire.faq.a5') },
      ]} sources={getSources('fire')} />
      <EmbedWidget calculatorId="fire" calculatorTitle={t('fire.title')} />
      <LastUpdated calculatorId="fire" />
    </div>
  );
}
