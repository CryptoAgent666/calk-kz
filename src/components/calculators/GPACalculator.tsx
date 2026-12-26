import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Plus, X } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { QuickAnswer } from '../ui/QuickAnswer';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { getSources } from '../../data/calculatorSources';
import { formatFixed } from '../../utils/localeFormat';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { gpaGuide } from '../../data/guides/gpa';
import { NO_AD_INTENTS } from '../../utils/adIntents';

interface Subject {
  id: number;
  name: string;
  grade: string; // 0-100 (КЗ система) или letter (A-F)
  credits: string; // кредиты (от 3 до 8 обычно)
}

// Шкала РК — приказ МОН № 152 от 20.04.2011, приложение 2:
// 95-100 — A (4.0), 90-94 — A- (3.67), 85-89 — B+ (3.33), 80-84 — B (3.0)
// 75-79 — B- (2.67), 70-74 — C+ (2.33), 65-69 — C (2.0), 60-64 — C- (1.67)
// 55-59 — D+ (1.33), 50-54 — D (1.0), 25-49 — FX (0.5), 0-24 — F (0)
// Традиционная оценка: «отлично» A…A-, «хорошо» B+…C+, «удовлетворительно» C…D, ниже — «неудовлетворительно».

function gradeToGPA(score: number): number {
  if (score >= 95) return 4.0;
  if (score >= 90) return 3.67;
  if (score >= 85) return 3.33;
  if (score >= 80) return 3.0;
  if (score >= 75) return 2.67;
  if (score >= 70) return 2.33;
  if (score >= 65) return 2.0;
  if (score >= 60) return 1.67;
  if (score >= 55) return 1.33;
  if (score >= 50) return 1.0;
  if (score >= 25) return 0.5;
  return 0;
}

function gradeToLetter(score: number): string {
  if (score >= 95) return 'A';
  if (score >= 90) return 'A-';
  if (score >= 85) return 'B+';
  if (score >= 80) return 'B';
  if (score >= 75) return 'B-';
  if (score >= 70) return 'C+';
  if (score >= 65) return 'C';
  if (score >= 60) return 'C-';
  if (score >= 55) return 'D+';
  if (score >= 50) return 'D';
  if (score >= 25) return 'FX';
  return 'F';
}

// GPA в другие системы (США 4.0, традиционная 5-балльная, Великобритания)
// US 4.0 считается по предметам, а не копирует GPA РК: в США A- = 3,7, B+ = 3,3…,
// а любой неуд (FX и F) = 0 — у нас FX = 0,5 (приказ № 152).
function scoreToUSPoints(score: number): number {
  if (score >= 95) return 4.0;
  if (score >= 90) return 3.7;
  if (score >= 85) return 3.3;
  if (score >= 80) return 3.0;
  if (score >= 75) return 2.7;
  if (score >= 70) return 2.3;
  if (score >= 65) return 2.0;
  if (score >= 60) return 1.7;
  if (score >= 55) return 1.3;
  if (score >= 50) return 1.0;
  return 0;
}
function gpaToRussia5(gpa: number): string {
  // По границам традиционных оценок приказа № 152: A- 3,67 — «5», C+ 2,33 — «4», D 1,0 — «3»
  if (gpa >= 3.67) return '5';
  if (gpa >= 2.33) return '4';
  if (gpa >= 1.0) return '3';
  return '2';
}
function gpaToUK(gpa: number): string {
  if (gpa >= 3.7) return 'First (70+)';
  if (gpa >= 3.3) return 'Upper Second / 2:1 (60-69)';
  if (gpa >= 2.7) return 'Lower Second / 2:2 (50-59)';
  if (gpa >= 2.0) return 'Third (40-49)';
  return 'Fail (<40)';
}
function gpaToClassification(gpa: number): 'excellent' | 'good' | 'satisfactory' | 'fail' {
  if (gpa >= 3.67) return 'excellent';
  if (gpa >= 2.33) return 'good';
  if (gpa >= 1.0) return 'satisfactory';
  return 'fail';
}

export default function GPACalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [subjects, setSubjects] = useState<Subject[]>(() => [
    { id: 1, name: t('gpa.defaultSubjects.math'), grade: '85', credits: '5' },
    { id: 2, name: t('gpa.defaultSubjects.cs'), grade: '92', credits: '6' },
    { id: 3, name: t('gpa.defaultSubjects.history'), grade: '78', credits: '3' },
  ]);

  const addSubject = () => {
    const newId = Math.max(0, ...subjects.map(s => s.id)) + 1;
    setSubjects([...subjects, { id: newId, name: `${t('gpa.subject')} ${newId}`, grade: '', credits: '3' }]);
  };

  const removeSubject = (id: number) => setSubjects(subjects.filter(s => s.id !== id));

  const updateSubject = (id: number, field: keyof Subject, value: string) => {
    setSubjects(subjects.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const results = useMemo(() => {
    let totalPoints = 0;
    let totalCredits = 0;
    let totalScore = 0;
    let totalUS = 0;
    const valid = subjects.filter(s => s.grade && s.credits);
    valid.forEach(s => {
      const score = Math.min(100, Math.max(0, parseFloat(s.grade) || 0));
      const credits = parseFloat(s.credits) || 0;
      const gpa = gradeToGPA(score);
      totalPoints += gpa * credits;
      totalCredits += credits;
      totalScore += score * credits;
      totalUS += scoreToUSPoints(score) * credits;
    });

    if (totalCredits === 0) return null;

    const weightedGPA = totalPoints / totalCredits;
    // Средний балл тоже взвешен по кредитам, иначе его буква может спорить с GPA рядом
    const avgScore = totalScore / totalCredits;

    return {
      weightedGPA: formatFixed(weightedGPA, 2),
      weightedGPANum: weightedGPA,
      totalCredits,
      avgScore: formatFixed(avgScore, 1),
      classification: gpaToClassification(weightedGPA),
      letter: gradeToLetter(avgScore),
      russia5: gpaToRussia5(weightedGPA),
      us: formatFixed(totalUS / totalCredits, 2),
      uk: gpaToUK(weightedGPA),
    };
  }, [subjects]);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-purple-600 to-indigo-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <BookOpen className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('gpa.title')}</h1>
          <p className="text-gray-600">{t('gpa.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="gpa" />

      <div className={`${NO_AD_INTENTS} bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4`}>
        <div className="grid grid-cols-[minmax(0,1fr)_3.25rem_3.25rem_2.5rem_2rem] sm:grid-cols-12 gap-1.5 sm:gap-2 items-end text-xs font-medium text-gray-600">
          <div className="sm:col-span-5">{t('gpa.subject')}</div>
          <div className="sm:col-span-3 text-center">{t('gpa.grade')} <span className="hidden sm:inline">(0–100)</span></div>
          <div className="sm:col-span-2 text-center">{t('gpa.credits')}</div>
          <div className="sm:col-span-1 text-center">GPA</div>
        </div>

        {subjects.map(s => {
          const score = Math.min(100, Math.max(0, parseFloat(s.grade)));
          const hasScore = s.grade !== '' && !isNaN(score);
          const gpa = hasScore ? gradeToGPA(score) : 0;
          const letter = hasScore ? gradeToLetter(score) : '';
          return (
            <div key={s.id} className="grid grid-cols-[minmax(0,1fr)_3.25rem_3.25rem_2.5rem_2rem] sm:grid-cols-12 gap-1.5 sm:gap-2 items-center">
              <input aria-label={t('gpa.subject')} value={s.name} onChange={e => updateSubject(s.id, 'name', e.target.value)}
                className="sm:col-span-5 min-w-0 min-h-[44px] px-2 py-2 border border-gray-300 rounded text-sm" />
              <input aria-label={t('gpa.grade')} type="number" min="0" max="100" value={s.grade} onChange={e => updateSubject(s.id, 'grade', e.target.value)}
                className="sm:col-span-3 min-w-0 min-h-[44px] px-1 py-2 border border-gray-300 rounded text-sm text-center" />
              <input aria-label={t('gpa.credits')} type="number" min="1" max="10" value={s.credits} onChange={e => updateSubject(s.id, 'credits', e.target.value)}
                className="sm:col-span-2 min-w-0 min-h-[44px] px-1 py-2 border border-gray-300 rounded text-sm text-center" />
              <div className="sm:col-span-1 text-sm leading-tight text-gray-700 text-center">
                {hasScore && <>{formatFixed(gpa, 2)}<span className="block text-xs text-gray-500">{letter}</span></>}
              </div>
              <button onClick={() => removeSubject(s.id)} aria-label={`${i18n.language === 'kk' ? 'Жою' : 'Удалить'}: ${s.name}`} className="sm:col-span-1 flex min-h-[44px] items-center justify-center text-red-500 hover:text-red-700">
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}

        <button onClick={addSubject}
          className="w-full p-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2">
          <Plus className="w-4 h-4" /> {t('gpa.addSubject')}
        </button>

        {results && (
          <>
            <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg p-6 border-2 border-purple-300 text-center">
              <div className="text-sm text-gray-600">{t('gpa.weightedGPA')}</div>
              <div className="text-6xl font-bold text-purple-700">{results.weightedGPA}</div>
              <div className="text-sm font-medium text-purple-800 mt-1">{t(`gpa.class.${results.classification}`)}</div>
              <div className="text-xs text-gray-500 mt-1">
                {t('gpa.credits')}: {results.totalCredits} • {t('gpa.avgScore')}: {results.avgScore} • {results.letter}
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="text-xs text-gray-600">🇺🇸 US GPA (4,0)</div>
                <div className="text-xl font-bold">{results.us}</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="text-xs text-gray-600">🇰🇿 {t('gpa.russia5')}</div>
                <div className="text-xl font-bold">{results.russia5}</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="text-xs text-gray-600">🇬🇧 UK Classification</div>
                <div className="text-sm font-bold">{results.uk}</div>
              </div>
            </div>
          </>
        )}
      </div>

      {results && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('gpa.title'),
              sections: [{ title: t('gpa.resultsTitle'), data: [
                { label: t('gpa.weightedGPA'), value: results.weightedGPA },
                { label: t('gpa.avgScore'), value: `${results.avgScore} (${results.letter})` },
                { label: t('gpa.credits'), value: `${results.totalCredits}` },
                { label: t('gpa.russia5'), value: results.russia5 },
              ]}],
              footer: 'Calk.kz'
            }}
            filename="gpa"
          />
        </div>
      )}

      <NextSteps calculatorId="gpa" />

      <PageGuide guide={gpaGuide} />
      <ExpertBlock />
      <CalculatorExamples calculatorId="gpa" />
      <MethodologySection calculatorId="gpa" />
      <FAQSection items={[
        { question: t('gpa.faq.q1'), answer: t('gpa.faq.a1') },
        { question: t('gpa.faq.q2'), answer: t('gpa.faq.a2') },
        { question: t('gpa.faq.q3'), answer: t('gpa.faq.a3') },
        { question: t('gpa.faq.q4'), answer: t('gpa.faq.a4') },
        { question: t('gpa.faq.q5'), answer: t('gpa.faq.a5') },
      ]} 
          sources={getSources('gpa')}
        />
      <EmbedWidget calculatorId="gpa" calculatorTitle={t('gpa.title')} />
      <LastUpdated calculatorId="gpa" />
    </div>
  );
}
