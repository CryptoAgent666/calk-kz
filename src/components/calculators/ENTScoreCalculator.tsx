import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { GraduationCap, Target, CheckCircle2, XCircle } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { RangeSlider } from '../ui/RangeSlider';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { PageGuide } from '../ui/PageGuide';
import { entScoreGuide } from '../../data/guides/ent-score';

// grant — минимальный балл зачисленных на грант по конкурсу 2026 г. (сводки по спискам МНВО:
// notabene.courses, my-test.kz); для КазНУ он не ниже порога вуза на 2026–2027 (решение Учёного
// совета от 29.05.2026 № 13). grant не задан — в 2026 г. грантов по программе в этом вузе не было.
// paid — порог платного приёма: КазНУ — из того же решения; Satbayev и ЕНУ — ориентир, не ниже
// законного минимума 65 для национальных вузов (Типовые правила приёма, приказ № 600, п. 4).
// Nazarbayev University и KIMEP НЕ участвуют в конкурсе по шкале ЕНТ (0–140) —
// вместо числовых порогов показывается пояснение (i18n: ent-score.ownAdmission.<id>).
interface University {
  id: string;
  hasOwnAdmission?: boolean;
  programs: { key: string; grant?: number; paid?: number }[];
}

const UNIVERSITIES: University[] = [
  { id: 'kaznu', programs: [
    { key: 'it', grant: 100, paid: 90 },
    { key: 'law', grant: 126, paid: 75 },
    { key: 'medicine', grant: 124, paid: 110 },
    { key: 'economy', paid: 70 },
    { key: 'philology', grant: 124, paid: 80 },
  ]},
  { id: 'nazarbayev', hasOwnAdmission: true, programs: [] },
  { id: 'satbayev', programs: [
    { key: 'it', grant: 80, paid: 75 },
    { key: 'geology', grant: 81, paid: 65 },
    { key: 'mining', grant: 80, paid: 70 },
  ]},
  { id: 'enu', programs: [
    { key: 'it', grant: 110, paid: 80 },
    { key: 'intRelations', grant: 135, paid: 85 },
    { key: 'law', paid: 80 },
  ]},
  { id: 'kimep', hasOwnAdmission: true, programs: [] },
];

// Допуск к конкурсу и платному приёму: история и оба профильных — не меньше 5 баллов,
// грамотность чтения и математическая грамотность — не меньше 3 (приказ № 600, п. 4).
const MIN_CORE = 5;
const MIN_LITERACY = 3;

// Максимальный балл ЕНТ = 140
const MAX_SCORE = 140;

export default function ENTScoreCalculator() {
  const { t } = useTranslation('calculators');
  const { t: tCommon } = useTranslation('common');
  // ЕНТ: история Казахстана (20), математическая грамотность (10), грамотность чтения (10), 2 профильных × 50 = 100 → всего 140
  const [history, setHistory] = useState<string>('15');
  const [mathLit, setMathLit] = useState<string>('7');
  const [readLit, setReadLit] = useState<string>('8');
  const [subject1, setSubject1] = useState<string>('35');
  const [subject2, setSubject2] = useState<string>('35');
  const [selectedUni, setSelectedUni] = useState<string>('kaznu');

  const totalScore = useMemo(() => {
    return (parseFloat(history) || 0) + (parseFloat(mathLit) || 0) +
           (parseFloat(readLit) || 0) + (parseFloat(subject1) || 0) + (parseFloat(subject2) || 0);
  }, [history, mathLit, readLit, subject1, subject2]);

  const universityData = UNIVERSITIES.find(u => u.id === selectedUni);

  const belowMin = [
    { key: 'history', value: parseFloat(history) || 0, min: MIN_CORE },
    { key: 'mathLiteracy', value: parseFloat(mathLit) || 0, min: MIN_LITERACY },
    { key: 'readingLiteracy', value: parseFloat(readLit) || 0, min: MIN_LITERACY },
    { key: 'subject1', value: parseFloat(subject1) || 0, min: MIN_CORE },
    { key: 'subject2', value: parseFloat(subject2) || 0, min: MIN_CORE },
  ].filter(x => x.value < x.min);
  const admitted = belowMin.length === 0;

  const results = useMemo(() => {
    if (!universityData) return null;
    const programs = universityData.programs.map(p => ({
      ...p,
      grantPass: admitted && p.grant !== undefined && totalScore >= p.grant,
      paidPass: admitted && p.paid !== undefined && totalScore >= p.paid,
      grantDiff: p.grant !== undefined ? totalScore - p.grant : 0,
      paidDiff: p.paid !== undefined ? totalScore - p.paid : 0,
    }));
    return { programs, totalScore, maxScore: MAX_SCORE, percent: (totalScore / MAX_SCORE * 100).toFixed(1).replace('.', ',') };
  }, [universityData, totalScore, admitted]);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <GraduationCap className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('ent-score.title')}</h1>
          <p className="text-gray-600">{t('ent-score.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="ent-score" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold">{t('ent-score.yourScore')}</h2>

          <RangeSlider label={t('ent-score.history')} value={parseFloat(history) || 0}
            onChange={v => setHistory(String(v))} min={0} max={20} step={1} formatValue={v => `${v} / 20`} />
          <RangeSlider label={t('ent-score.mathLiteracy')} value={parseFloat(mathLit) || 0}
            onChange={v => setMathLit(String(v))} min={0} max={10} step={1} formatValue={v => `${v} / 10`} />
          <RangeSlider label={t('ent-score.readingLiteracy')} value={parseFloat(readLit) || 0}
            onChange={v => setReadLit(String(v))} min={0} max={10} step={1} formatValue={v => `${v} / 10`} />
          <RangeSlider label={t('ent-score.subject1')} value={parseFloat(subject1) || 0}
            onChange={v => setSubject1(String(v))} min={0} max={50} step={1} formatValue={v => `${v} / 50`} />
          <RangeSlider label={t('ent-score.subject2')} value={parseFloat(subject2) || 0}
            onChange={v => setSubject2(String(v))} min={0} max={50} step={1} formatValue={v => `${v} / 50`} />

          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-5 border-2 border-blue-300 text-center">
            <div className="text-sm text-gray-600">{t('ent-score.totalScore')}</div>
            <div className="text-5xl font-bold text-blue-700">{totalScore} / {MAX_SCORE}</div>
            <div className="text-sm text-gray-500">{results?.percent}%</div>
          </div>

          {!admitted && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800">
              <div className="font-medium mb-1">{t('ent-score.notAdmitted')}</div>
              <div>{belowMin.map(x => `${t(`ent-score.${x.key}`)}: ${x.value} < ${x.min}`).join('; ')}</div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold">{t('ent-score.university')}</h2>

          <div>
            <label htmlFor="ent-score-f1" className="block text-sm font-medium text-gray-700 mb-2">{t('ent-score.selectUni')}</label>
            <select id="ent-score-f1" value={selectedUni} onChange={e => setSelectedUni(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg">
              {UNIVERSITIES.map(u => (
                <option key={u.id} value={u.id}>{t(`ent-score.uni.${u.id}`)}</option>
              ))}
            </select>
          </div>

          {universityData?.hasOwnAdmission && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-900">
              <div className="font-medium mb-1">{t('ent-score.ownAdmission.title')}</div>
              <div>{t(`ent-score.ownAdmission.${universityData.id}`)}</div>
            </div>
          )}

          {results && !universityData?.hasOwnAdmission && (
            <div className="space-y-2">
              <div className="text-sm font-medium">{t('ent-score.programs')}</div>
              {results.programs.map(p => (
                <div key={p.key} className="bg-gray-50 rounded-lg p-3">
                  <div className="flex justify-between items-center mb-1">
                    <div className="text-sm font-medium">{t(`ent-score.prog.${p.key}`)}</div>
                    <div className={`text-xs px-2 py-0.5 rounded ${p.grantPass ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {p.grantPass ? `✓ ${tCommon('calculator.grant')}` : `✗ ${tCommon('calculator.grant')}`}
                    </div>
                  </div>
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>{tCommon('calculator.grant')}: {p.grant !== undefined ? `${p.grant} (${p.grantDiff > 0 ? `+${p.grantDiff}` : p.grantDiff})` : t('ent-score.noGrants2026')}</span>
                    <span>{tCommon('calculator.paid')}: {p.paid} ({p.paidDiff > 0 ? `+${p.paidDiff}` : p.paidDiff})</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
            ⚠️ {t('ent-score.disclaimer')}
          </div>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons
          data={{
            title: t('ent-score.title'),
            subtitle: universityData ? t(`ent-score.uni.${universityData.id}`) : undefined,
            sections: [{ title: t('ent-score.resultsTitle'), data: [
              { label: t('ent-score.totalScore'), value: `${totalScore} / ${MAX_SCORE}` },
              { label: t('ent-score.university'), value: universityData ? t(`ent-score.uni.${universityData.id}`) : '' },
            ]}],
            footer: 'Calk.kz'
          }}
          filename="ent-score"
        />
      </div>

      <ExpertBlock />
      <PageGuide guide={entScoreGuide} />
      <CalculatorExamples calculatorId="ent-score" />
      <MethodologySection calculatorId="ent-score" />
      <FAQSection items={[
        { question: t('ent-score.faq.q1'), answer: t('ent-score.faq.a1') },
        { question: t('ent-score.faq.q2'), answer: t('ent-score.faq.a2') },
        { question: t('ent-score.faq.q3'), answer: t('ent-score.faq.a3') },
        { question: t('ent-score.faq.q4'), answer: t('ent-score.faq.a4') },
        { question: t('ent-score.faq.q5'), answer: t('ent-score.faq.a5') },
      ]} 
          sources={getSources('ent-score')}
        />
      <EmbedWidget calculatorId="ent-score" calculatorTitle={t('ent-score.title')} />
      <LastUpdated calculatorId="ent-score" />
    </div>
  );
}
