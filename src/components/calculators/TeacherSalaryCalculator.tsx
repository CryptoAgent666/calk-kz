import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TopNote } from '../ui/TopNote';
import { GraduationCap, Calculator, TrendingUp, Info, Award, Clock } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { TaxPieChart } from '../ui/ChartComponents';
import { ExportButtons } from '../ui/ExportButtons';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { formatFixed } from '../../utils/localeFormat';
import { PageGuide } from '../ui/PageGuide';
import { teacherSalaryGuide } from '../../data/guides/teacher-salary';
import { NextSteps } from '../ui/NextSteps';
import { NO_AD_INTENTS } from '../../utils/adIntents';
import {
  BANDS, CABINET, CATEGORIES, CLASS_TEACHER, COEFFICIENTS, CURRENT_CATEGORIES, GRID_LABEL, NORM, NOTEBOOK,
  OLD_CATEGORIES, POSITIONS, PRESCHOOL_FACTOR, SPECIAL_NEEDS, TEACHER_FACTOR, bandIndex, bdoShare, monthHours,
  notebookSum, teacherPay,
  type Category, type Education, type Position, type SchoolLevel, type Tier,
} from '../../data/teacherPay';

// Формулы, сетки и ставки доплат — в data/teacherPay.ts, оттуда же считает разбор guides/teacher-salary.ts

const TIERS: Tier[] = [1, 2, 3, 4];
const RATES = ['0.5', '0.75', '1', '1.25', '1.5'];
/** Подсказка под часами или ставкой */
const LOAD_HINT: Record<Position, string> = {
  teacher: 'standardHours', educator: 'educatorHours', social: 'rateHintSocial', assistant: 'rateHint',
};

const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent';
const labelClass = 'block text-sm font-medium text-gray-700 mb-2';

export default function TeacherSalaryCalculator() {
  const { t } = useTranslation('calculators');

  const [position, setPosition] = useState<Position>('teacher');
  const [education, setEducation] = useState<Education>('higher');
  const [category, setCategory] = useState<Category>('moderator');
  const [experience, setExperience] = useState<string>('10');
  // У каждой нормируемой должности своё поле часов: 16 у учителя, 24 у воспитателя
  const [hoursByPosition, setHoursByPosition] = useState<Partial<Record<Position, string>>>({ teacher: '16', educator: '24' });
  const [rate, setRate] = useState<string>('1');
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel>('secondary');
  const [flags, setFlags] = useState({
    updatedContent: true,
    specialConditions: true,
    rural: false,
    classTeacher: true,
    notebook: false,
    cabinet: false,
    specialNeeds: true,
  });
  type Flag = keyof typeof flags;

  const isTeacher = position === 'teacher';
  const norm = NORM[position];
  const hoursPerWeek = hoursByPosition[position] ?? '';
  // Учителю и воспитателю платят по часам (Правила № 191, п. 12 и 13), остальным — за ставку: нормы часов для них нет
  const load = norm ? (parseFloat(hoursPerWeek) || 0) / norm : parseFloat(rate);
  const years = parseFloat(experience) || 0;
  const expIndex = bandIndex(years);

  const choosePosition = (next: Position) => {
    setPosition(next);
    // Ассистент работает с детьми с ООП всегда, воспитатель и социальный педагог — не обязательно
    setFlags((prev) => ({ ...prev, specialNeeds: next === 'assistant' }));
  };

  const results = useMemo(
    () => teacherPay({ position, education, category, years, load, level: schoolLevel, ...flags }),
    [position, education, category, years, load, schoolLevel, flags],
  );

  const formatCurrency = (num: number) => num.toLocaleString('ru-KZ') + '\u00A0₸';
  const pct = (share: number) => `${Math.round(share * 100)}%`;
  const categoryLabel = (id: Category) => {
    const name = t(`teacher-salary.categories.${id}`);
    return CATEGORIES[id].rate > 0 ? `${name}, +${pct(CATEGORIES[id].rate)}` : name;
  };
  const gridLabel = GRID_LABEL[results.grid];
  const factorLabel = formatFixed(TEACHER_FACTOR, 1) + (position === 'educator' ? `\u00A0×\u00A0${formatFixed(PRESCHOOL_FACTOR, 1)}` : '');
  const lessonLabel = t(isTeacher ? 'teacher-salary.lesson' : 'teacher-salary.substituteHour');

  // Строки ответа: доплаты в процентах от оклада и в процентах от БДО
  const additions = [
    { key: 'category', label: `${t('teacher-salary.pedCategoryBonus')}, ${pct(results.categoryRate)}`, value: results.category },
    { key: 'updated', label: t('teacher-salary.updatedContent'), value: results.updated },
    { key: 'conditions', label: t('teacher-salary.specialConditions'), value: results.conditions },
    { key: 'classTeacher', label: t('teacher-salary.bonus.classTeacher'), value: results.classTeacher },
    { key: 'notebook', label: t('teacher-salary.bonus.notebook'), value: results.notebook },
    { key: 'cabinet', label: t('teacher-salary.bonus.cabinet'), value: results.cabinet },
    { key: 'specialNeeds', label: t('teacher-salary.bonus.specialNeeds'), value: results.specialNeeds },
  ].filter((row) => row.value > 0);

  const pieData = useMemo(() => {
    if (results.gross <= 0) return [];
    return [
      { name: t('teacher-salary.netSalary'), value: results.net },
      { name: t('teacher-salary.opv'), value: results.opv },
      { name: t('teacher-salary.vosms'), value: results.vosms },
      { name: t('teacher-salary.ipn'), value: results.ipn },
    ];
  }, [results, t]);

  const generateExportData = () => {
    if (results.gross <= 0) return null;
    return {
      title: t('teacher-salary.exportTitle'),
      sections: [
        {
          title: t('teacher-salary.parameters'),
          data: [
            { label: t('teacher-salary.position'), value: t(`teacher-salary.positions.${position}`) },
            { label: t('teacher-salary.education'), value: t(`teacher-salary.educations.${position === 'social' ? 'higher' : education}`) },
            { label: t('teacher-salary.category'), value: categoryLabel(category) },
            { label: t('teacher-salary.experience'), value: experience },
            norm
              ? { label: t('teacher-salary.hoursPerWeek'), value: hoursPerWeek }
              : { label: t('teacher-salary.rate'), value: rate.replace('.', ',') },
            { label: t('teacher-salary.coefficient'), value: `${formatFixed(results.coeff, 2)} (${gridLabel}-${results.tier})` },
            { label: t('teacher-salary.correctionFactor'), value: factorLabel },
          ],
        },
        {
          title: t('teacher-salary.resultsTitle'),
          data: [
            { label: t('teacher-salary.baseOklad'), value: formatCurrency(results.baseOklad) },
            { label: t('teacher-salary.okladByLoad'), value: formatCurrency(results.oklad) },
            ...additions.map((row) => ({ label: row.label, value: formatCurrency(row.value) })),
            { label: t('teacher-salary.grossSalary'), value: formatCurrency(results.gross) },
            { label: t('teacher-salary.totalDeductions'), value: formatCurrency(results.gross - results.net) },
            { label: t('teacher-salary.netSalary'), value: formatCurrency(results.net) },
            ...(norm ? [
              { label: t('teacher-salary.weeklyHour'), value: formatCurrency(results.weeklyHour) },
              { label: lessonLabel, value: formatCurrency(results.lesson) },
            ] : []),
          ],
        },
      ],
      footer: 'calk.kz',
    };
  };

  const toggle = <T extends string>(options: T[], value: T, onChange: (v: T) => void, label: (v: T) => string, labelId: string) => (
    <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby={labelId}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={`min-h-[44px] px-3 py-2 rounded-lg border text-sm transition-colors ${
            value === option
              ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
              : 'border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}
        >
          {label(option)}
        </button>
      ))}
    </div>
  );

  const checkbox = (key: Flag, label: string, hint?: string) => (
    <label key={key} className="flex items-start gap-3 cursor-pointer py-1">
      <input
        type="checkbox"
        checked={flags[key]}
        onChange={(e) => setFlags((prev) => ({ ...prev, [key]: e.target.checked }))}
        className="w-5 h-5 flex-shrink-0 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
      />
      <span className="text-sm text-gray-700">
        {label}
        {hint && <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>}
      </span>
    </label>
  );

  const bdoLabel = (name: string, share: number, sum: number) =>
    `${name}: ${pct(share)} ${t('teacher-salary.bdoShort')} =\u00A0${formatCurrency(sum)}`;

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-cyan-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('teacher-salary.heading')}</h1>
            <p className="text-gray-600">{t('teacher-salary.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="teacher-salary" />

      {/* Warning */}
      <TopNote className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-amber-800 text-sm">{t('teacher-salary.warning')}</p>
      </TopNote>

      {/* Two-column layout */}
      <div className={`${NO_AD_INTENTS} grid lg:grid-cols-2 gap-8`}>
        {/* Left: inputs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <Calculator className="w-5 h-5 inline mr-2" />
            {t('teacher-salary.parameters')}
          </h2>

          <div className="space-y-6">
            <div>
              <div id="teacher-position-label" className={labelClass}>{t('teacher-salary.position')}</div>
              {toggle<Position>(POSITIONS, position, choosePosition, (v) => t(`teacher-salary.positions.${v}`), 'teacher-position-label')}
            </div>

            <div>
              <div id="teacher-education-label" className={labelClass}>{t('teacher-salary.education')}</div>
              {position === 'social'
                ? <p className="text-sm text-gray-700">{t('teacher-salary.socialEducation')}</p>
                : toggle<Education>(['higher', 'college'], education, setEducation, (v) => t(`teacher-salary.educations.${v}`), 'teacher-education-label')}
            </div>

            {/* Категория задаёт и ступень сетки, и доплату */}
            <div>
              <label htmlFor="teacher-category" className={labelClass}>
                <Award className="w-4 h-4 inline mr-1" />
                {t('teacher-salary.category')}
              </label>
              <select
                id="teacher-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className={inputClass}
              >
                {CURRENT_CATEGORIES.map((id) => <option key={id} value={id}>{categoryLabel(id)}</option>)}
                <optgroup label={t('teacher-salary.oldCategories')}>
                  {OLD_CATEGORIES.map((id) => <option key={id} value={id}>{categoryLabel(id)}</option>)}
                </optgroup>
              </select>
              <p className="text-xs text-gray-500 mt-2">{t('teacher-salary.categoryHint')}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 items-start">
              <div>
                <label htmlFor="teacher-experience" className={labelClass}>{t('teacher-salary.experience')}</label>
                <input
                  id="teacher-experience"
                  type="number"
                  inputMode="decimal"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  min="0"
                  max="50"
                  className={inputClass}
                />
              </div>
              {norm ? (
                <div>
                  <label htmlFor="teacher-hoursPerWeek" className={labelClass}>{t('teacher-salary.hoursPerWeek')}</label>
                  <input
                    id="teacher-hoursPerWeek"
                    type="number"
                    inputMode="decimal"
                    value={hoursPerWeek}
                    onChange={(e) => { const { value } = e.target; setHoursByPosition((prev) => ({ ...prev, [position]: value })); }}
                    min="1"
                    max="48"
                    className={inputClass}
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="teacher-rate" className={labelClass}>{t('teacher-salary.rate')}</label>
                  <select id="teacher-rate" value={rate} onChange={(e) => setRate(e.target.value)} className={inputClass}>
                    {RATES.map((r) => (
                      <option key={r} value={r}>{r.replace('.', ',')}</option>
                    ))}
                  </select>
                </div>
              )}
              <p className="col-span-2 -mt-2 text-xs text-gray-500">
                {t(`teacher-salary.${LOAD_HINT[position]}`)}
              </p>
            </div>

            {/* Доплаты в процентах от оклада */}
            <fieldset>
              <legend className={labelClass}>{t('teacher-salary.okladBonuses')}</legend>
              {isTeacher && checkbox('updatedContent', `${t('teacher-salary.updatedContent')}: +30%`, t('teacher-salary.updatedContentHint'))}
              {checkbox('specialConditions', `${t('teacher-salary.specialConditions')}: +10%`, t('teacher-salary.specialConditionsHint'))}
              {checkbox('rural', `${t('teacher-salary.ruralBonus')}: +25%`, t('teacher-salary.ruralHint'))}
            </fieldset>

            {/* Доплаты в процентах от БДО (прил. 4 к ПП № 1193) */}
            {isTeacher ? (
              <>
                <div>
                  <div id="teacher-level-label" className={labelClass}>{t('teacher-salary.schoolLevel')}</div>
                  {toggle<SchoolLevel>(['primary', 'secondary'], schoolLevel, setSchoolLevel, (v) => t(`teacher-salary.schoolLevels.${v}`), 'teacher-level-label')}
                </div>
                <fieldset>
                  <legend className={labelClass}>{t('teacher-salary.additionalBonuses')}</legend>
                  {checkbox('classTeacher', bdoLabel(t('teacher-salary.bonus.classTeacher'), CLASS_TEACHER[schoolLevel], bdoShare(CLASS_TEACHER[schoolLevel], load)))}
                  {checkbox('notebook', bdoLabel(t('teacher-salary.bonus.notebook'), NOTEBOOK, notebookSum(schoolLevel, load)))}
                  {checkbox('cabinet', bdoLabel(t('teacher-salary.bonus.cabinet'), CABINET, bdoShare(CABINET, load)))}
                  <p className="text-xs text-gray-500 mt-2">{t('teacher-salary.notebookCheckHint')}</p>
                </fieldset>
              </>
            ) : (
              <fieldset>
                <legend className={labelClass}>{t('teacher-salary.additionalBonuses')}</legend>
                {checkbox('specialNeeds', bdoLabel(t('teacher-salary.bonus.specialNeeds'), SPECIAL_NEEDS, bdoShare(SPECIAL_NEEDS, load)))}
              </fieldset>
            )}
          </div>
        </div>

        {/* Right: results */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <TrendingUp className="w-5 h-5 inline mr-2" />
            {t('teacher-salary.resultsTitle')}
          </h2>

          <div className="space-y-6">
            {/* Net salary */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-6 border border-green-200">
              <div className="flex flex-wrap justify-between items-center gap-x-4">
                <span className="text-lg font-semibold text-green-900">{t('teacher-salary.netSalary')}</span>
                <span className="text-2xl font-bold text-green-700">{formatCurrency(results.net)}</span>
              </div>
            </div>

            {/* Coefficient */}
            <div className="bg-blue-50 rounded-lg p-4 flex justify-between items-center gap-4">
              <div>
                <div className="text-sm text-blue-700">
                  {t('teacher-salary.coefficient')}: {gridLabel}, {`${t('teacher-salary.tier')}\u00A0${results.tier}`}
                </div>
                <div className="text-xs text-blue-700">
                  {t(`teacher-salary.categories.${category}`)}. {`${t('teacher-salary.experience')}: ${experience || 0}`.replace(/ /g, '\u00A0')}
                </div>
              </div>
              <span className="text-2xl font-bold text-blue-700">{formatFixed(results.coeff, 2)}</span>
            </div>

            {/* Salary breakdown */}
            <div className="space-y-3">
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-gray-600">{t('teacher-salary.baseOklad')}</span>
                <span className="font-medium whitespace-nowrap">{formatCurrency(results.baseOklad)}</span>
              </div>
              {load !== 1 && (
                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-600">{t('teacher-salary.okladByLoad')}</span>
                  <span className="font-medium whitespace-nowrap">{formatCurrency(results.oklad)}</span>
                </div>
              )}
              {additions.map((row) => (
                <div key={row.key} className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-600">{row.label}</span>
                  <span className="font-medium text-green-700 whitespace-nowrap">+{formatCurrency(row.value)}</span>
                </div>
              ))}
            </div>

            {/* Gross */}
            <div className="bg-gray-100 rounded-lg p-4 flex flex-wrap justify-between items-center gap-x-4">
              <span className="font-semibold text-gray-900">{t('teacher-salary.grossSalary')}</span>
              <span className="text-xl font-bold text-gray-900">{formatCurrency(results.gross)}</span>
            </div>

            {/* Deductions */}
            <div className="space-y-2">
              <div className="text-sm font-medium text-gray-700 mb-2">{t('teacher-salary.deductions')}</div>
              {([['opv', '10%', results.opv], ['vosms', '2%', results.vosms], ['ipn', '10%', results.ipn]] as const).map(([key, share, sum]) => (
                <div key={key} className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-600">{t(`teacher-salary.${key}`)}, {share}</span>
                  <span className="text-red-700 whitespace-nowrap">−{formatCurrency(sum)}</span>
                </div>
              ))}
            </div>

            {/* Price of one hour */}
            {norm > 0 && (
              <div className="border border-gray-200 rounded-lg p-4 space-y-2" id="teacher-hour">
                <div className="font-semibold text-gray-900">
                  <Clock className="w-4 h-4 inline mr-1" />
                  {t('teacher-salary.hourTitle')}
                </div>
                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-600">{t('teacher-salary.weeklyHour')}</span>
                  <span className="font-bold text-gray-900 whitespace-nowrap">{formatCurrency(results.weeklyHour)}</span>
                </div>
                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-600">{lessonLabel}</span>
                  <span className="font-bold text-gray-900 whitespace-nowrap">{formatCurrency(results.lesson)}</span>
                </div>
                <p className="text-xs text-gray-500">
                  {t('teacher-salary.hourNote', { rate: formatCurrency(results.fullRate), norm, hours: formatFixed(monthHours(norm), 2) })}
                </p>
              </div>
            )}

            {/* Pie chart */}
            {pieData.length > 0 && (
              <TaxPieChart
                data={pieData}
                title={t('teacher-salary.chartTitle')}
              />
            )}
          </div>
        </div>
      </div>

      <NextSteps calculatorId="teacher-salary" />

      {/* Export */}
      <div className="mt-8">
        <ExportButtons data={generateExportData()} filename={t('teacher-salary.exportFilename')} />
      </div>

      {/* Coefficient table */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{t('teacher-salary.coeffTable', { grid: gridLabel })}</h2>
        <div className="table-scroll -mx-4 px-2 sm:mx-0 sm:px-0">
          {/* Стаж — строками, ступени — столбцами: 11 столбцов стажа на телефоне не помещались */}
          <table className="w-full text-[13px] sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 align-top">
                <th scope="col" className="text-left py-2 px-1 font-semibold text-gray-700">{t('teacher-salary.experience')}</th>
                {TIERS.map((tier) => (
                  <th key={tier} scope="col" className={`text-center py-2 px-1 font-semibold text-gray-700 ${results.tier === tier ? 'bg-blue-50' : ''}`}>
                    {t(`teacher-salary.tierNames.${tier}`)}
                    <span className="block text-[11px] sm:text-xs font-normal text-gray-600">{t(`teacher-salary.tierWho.${tier}`)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BANDS.map((from, i) => (
                <tr key={from} className="border-b border-gray-50">
                  <th scope="row" className="text-left py-2 px-1 font-medium text-gray-900 whitespace-nowrap">
                    {i + 1 < BANDS.length ? `${from}–${BANDS[i + 1]}` : `${from}+`}
                  </th>
                  {TIERS.map((tier) => (
                    <td
                      key={tier}
                      className={`text-center py-2 px-1 ${
                        results.tier === tier
                          ? expIndex === i ? 'bg-blue-200 font-bold rounded' : 'bg-blue-50'
                          : ''
                      }`}
                    >
                      {formatFixed(COEFFICIENTS[results.grid][tier][i], 2)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500 mt-3">
          <Info className="w-3 h-3 inline mr-1" />
          {t('teacher-salary.coeffNote', { factor: factorLabel })}
        </p>
      </div>

      <PageGuide guide={teacherSalaryGuide} />

      {/* FAQ */}
      <FAQSection
        items={[
          { question: t('teacher-salary.faq.q1'), answer: t('teacher-salary.faq.a1') },
          { question: t('teacher-salary.faq.q6'), answer: t('teacher-salary.faq.a6') },
          { question: t('teacher-salary.faq.q9'), answer: t('teacher-salary.faq.a9') },
          { question: t('teacher-salary.faq.q10'), answer: t('teacher-salary.faq.a10') },
          { question: t('teacher-salary.faq.q7'), answer: t('teacher-salary.faq.a7') },
          { question: t('teacher-salary.faq.q8'), answer: t('teacher-salary.faq.a8') },
          { question: t('teacher-salary.faq.q3'), answer: t('teacher-salary.faq.a3') },
          { question: t('teacher-salary.faq.q4'), answer: t('teacher-salary.faq.a4') },
          { question: t('teacher-salary.faq.q5'), answer: t('teacher-salary.faq.a5') },
          { question: t('teacher-salary.faq.q2'), answer: t('teacher-salary.faq.a2') },
        ]}
        sources={getSources('teacher-salary')}
      />

      <LegalDisclaimer type="social" />
      <ExpertBlock />
      <EmbedWidget calculatorId="teacher-salary" calculatorTitle={t('teacher-salary.heading')} />
      <LastUpdated calculatorId="teacher-salary" />
    </div>
  );
}
