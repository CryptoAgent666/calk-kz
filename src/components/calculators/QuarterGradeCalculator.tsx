import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, GraduationCap, Plus, X } from 'lucide-react';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { getSources } from '../../data/calculatorSources';
import { quarterGradeGuide } from '../../data/guides/quarter-grade';
import {
  FO_MAX, MARK_FROM, MARKS, PRIMARY_MAX, WEIGHTS, average, halves, markOf, percentOf, quarterPercent, roundHalfUp,
  sochPointsFor, withExam, type Mark, type Work,
} from '../../data/gradeRules';

type Mode = 'quarter' | 'half' | 'primary' | 'year';
type PrimaryClass = keyof typeof PRIMARY_MAX;
interface Row {
  score: string;
  max: string;
}
const MODES: Mode[] = ['quarter', 'half', 'primary', 'year'];
const CLASSES: PrimaryClass[] = [2, 3, 4];
/** Сколько работ бывает: СОР — до трёх в четверти, при одном часе в неделю — до двух, то есть четыре за полугодие */
const ROW_LIMIT = { quarter: 3, half: 4, primary: 4 };
const FAQ = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const POINTS = Array.from({ length: FO_MAX }, (_, i) => i + 1);

const number = (value: number, max = 2) => value.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: max });
const percent = (value: number) => `${number(value)}%`;
const quoted = (mark: number) => `«${mark}»`;
const parse = (value: string) => {
  const n = parseFloat(value.replace(',', '.'));
  return Number.isFinite(n) ? Math.max(0, n) : null;
};
const toWork = (row: Row): Work | null => {
  const score = parse(row.score);
  const max = parse(row.max);
  return score === null || !max ? null : { score, max };
};
const tooMuch = (row: Row) => {
  const work = toWork(row);
  return work !== null && work.score > work.max;
};

const INPUT = 'w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors';
const CHOICE = 'min-h-[44px] rounded-lg border-2 px-2 py-2 text-sm font-medium transition-all';
const chosen = (on: boolean) => (on ? 'border-indigo-500 bg-indigo-50 text-indigo-900' : 'border-gray-200 hover:border-gray-300 text-gray-700');
const LABEL = 'block text-sm font-medium text-gray-700 mb-2';
const SMALL_BUTTON = 'min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50';

export default function QuarterGradeCalculator() {
  const { t } = useTranslation('calculators');
  const k = (key: string, options?: Record<string, unknown>) => t(`quarter-grade.${key}`, options);
  const [mode, setMode] = useState<Mode>('quarter');
  const [fo, setFo] = useState('8');
  const [lessons, setLessons] = useState<number[]>([]);
  const [sor, setSor] = useState<Row[]>([{ score: '14', max: '20' }, { score: '12', max: '15' }]);
  const [soch, setSoch] = useState<Row>({ score: '20', max: '25' });
  const [primaryClass, setPrimaryClass] = useState<PrimaryClass>(3);
  const [interim, setInterim] = useState<string[]>(['11', '12']);
  const [quarters, setQuarters] = useState<string[]>(['4', '5', '4', '']);
  const [exam, setExam] = useState('');

  const tapLesson = (next: number[]) => {
    setLessons(next);
    setFo(next.length ? String(Math.round(average(next) * 100) / 100) : '');
  };

  // Что ввели
  const primary = mode === 'primary';
  const rows: Row[] = primary
    ? interim.map((score) => ({ score, max: String(PRIMARY_MAX[primaryClass]) }))
    : mode === 'year' ? [] : sor.slice(0, ROW_LIMIT[mode]);
  const works = rows.map(toWork).filter((w): w is Work => w !== null);
  const foScore = lessons.length ? average(lessons) : parse(fo);
  const foWrong = foScore !== null && foScore > FO_MAX;
  const wrong = foWrong || rows.some(tooMuch) || (mode === 'quarter' && tooMuch(soch));

  // Что вышло
  const foPercent = foScore === null || wrong ? null : (foScore / FO_MAX) * 100;
  const worksPercent = works.length && !wrong ? percentOf(works) : null;
  const sochWork = toWork(soch);
  const sochPercent = mode === 'quarter' && sochWork && !wrong ? percentOf([sochWork]) : null;
  const ready = foPercent !== null && worksPercent !== null;
  let total: number | null = null;
  if (ready) {
    if (mode !== 'quarter') total = halves(foPercent, worksPercent);
    else if (sochPercent !== null) total = quarterPercent(foPercent, worksPercent, sochPercent);
  }
  const rounded = total === null ? null : roundHalfUp(total);
  const mark = rounded === null ? null : markOf(rounded);
  // Оценка держится только на округлении: 84,6% → 85%
  const fragile = total !== null && mark !== null && markOf(total) !== mark ? markOf(total) : null;

  const weights = mode === 'quarter' ? [WEIGHTS.fo, WEIGHTS.sor] : [50, 50];
  const sum = (key: keyof Work) => number(works.reduce((acc, w) => acc + w[key], 0), 2);
  const outOf = (score: string, max: string) => k('outOf', { score, max });
  const worksName = k(primary ? 'interimShort' : 'sorShort');
  const parts = !ready ? [] : [
    { name: k('foShort'), points: outOf(number(foScore!), String(FO_MAX)), value: foPercent, weight: weights[0] },
    { name: worksName, points: outOf(sum('score'), sum('max')), value: worksPercent, weight: weights[1] },
    ...(sochPercent === null ? [] : [{ name: k('sochShort'), points: outOf(number(sochWork!.score), number(sochWork!.max)), value: sochPercent, weight: WEIGHTS.soch }]),
  ];

  const sochMax = parse(soch.max);
  const targets = mode === 'quarter' && ready && sochMax
    ? ([5, 4, 3] as Mark[]).map((m) => ({
      mark: m,
      points: sochPointsFor(m, foPercent, worksPercent, sochMax),
      sure: sochPointsFor(m, foPercent, worksPercent, sochMax, false),
    }))
    : [];

  // Год
  const given = quarters.filter(Boolean).map(Number);
  const yearAverage = given.length ? average(given) : null;
  const yearMark = yearAverage === null ? null : roundHalfUp(yearAverage);
  const examMark = exam ? Number(exam) : null;
  const finalRaw = yearAverage !== null && examMark !== null ? withExam(yearAverage, examMark) : null;
  const finalMark = finalRaw === null ? null : roundHalfUp(finalRaw);
  const finalFromYear = yearMark !== null && examMark !== null ? roundHalfUp(withExam(yearMark, examMark)) : null;

  const shown = mode === 'year' ? (finalMark ?? yearMark) : mark;
  const resultTitle = mode === 'year' ? k(finalMark === null ? 'result.year' : 'result.final') : k(`result.${mode}`);

  const setSorRow = (i: number, patch: Partial<Row>) => setSor(sor.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const pair = (id: string, title: string, row: Row, change: (patch: Partial<Row>) => void, remove?: () => void) => (
    <div key={id} role="group" aria-label={title}>
      <div className="grid grid-cols-[minmax(3.5rem,auto)_1fr_auto_1fr_2.75rem] items-center gap-2">
        <span className="text-sm font-medium text-gray-700">{title}</span>
        <input type="number" inputMode="decimal" min="0" id={`${id}-score`} aria-label={`${title}: ${k('scored')}`} value={row.score}
          onChange={(e) => change({ score: e.target.value })} className={INPUT} aria-invalid={tooMuch(row) || undefined} />
        <span className="text-sm text-gray-600">{k('of')}</span>
        <input type="number" inputMode="decimal" min="0" id={`${id}-max`} aria-label={`${title}: ${k('maximum')}`} value={row.max}
          onChange={(e) => change({ max: e.target.value })} className={INPUT} />
        {remove ? (
          <button type="button" onClick={remove} aria-label={`${k('remove')}: ${title}`}
            className="h-11 w-11 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : <span />}
      </div>
      {tooMuch(row) && <p role="alert" className="mt-1 text-sm text-red-700">{k('tooMuch')}</p>}
    </div>
  );
  const markSelect = (id: string, label: string, value: string, change: (value: string) => void) => (
    <div key={id}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <select id={id} value={value} onChange={(e) => change(e.target.value)} className={INPUT}>
        <option value="">—</option>
        {MARKS.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-indigo-600 to-blue-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <GraduationCap className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{k('heading')}</h1>
          <p className="text-gray-600">{k('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="quarter-grade" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{k('parameters')}</h2>
          <div className="space-y-6">
            <div role="group" aria-labelledby="grade-mode">
              <div id="grade-mode" className={LABEL}>{k('modeLabel')}</div>
              <div className="grid grid-cols-2 gap-2">
                {MODES.map((id) => (
                  <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={`${CHOICE} ${chosen(mode === id)}`}>
                    {k(`mode.${id}`)}
                    <span className="block text-xs font-normal opacity-90">{k(`modeHint.${id}`)}</span>
                  </button>
                ))}
              </div>
            </div>

            {primary && (
              <div role="group" aria-labelledby="grade-class">
                <div id="grade-class" className={LABEL}>{k('classLabel')}</div>
                <div className="grid grid-cols-3 gap-2">
                  {CLASSES.map((c) => (
                    <button key={c} type="button" aria-pressed={primaryClass === c} onClick={() => setPrimaryClass(c)} className={`${CHOICE} ${chosen(primaryClass === c)}`}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode !== 'year' && (
              <div>
                <label htmlFor="fo" className={LABEL}>{k('foLabel')}</label>
                <input type="number" inputMode="decimal" id="fo" min="0" max={FO_MAX} step="0.1" value={fo} aria-describedby="fo-hint" aria-invalid={foWrong || undefined}
                  onChange={(e) => { setLessons([]); setFo(e.target.value); }} className={INPUT} />
                {foWrong && <p role="alert" className="mt-1 text-sm text-red-700">{k('foTooMuch')}</p>}
                <p id="fo-hint" className="text-xs text-gray-600 mt-1">{k('foHint')}</p>
                <details className="group mt-2 rounded-lg border border-gray-200">
                  <summary className="min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium text-blue-700 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                    {k('lessonsTitle')}
                    <ChevronDown className="w-4 h-4 flex-shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="p-3 pt-0">
                    <div className="grid grid-cols-5 gap-2" role="group" aria-label={k('lessonsTitle')}>
                      {POINTS.map((p) => (
                        <button key={p} type="button" onClick={() => tapLesson([...lessons, p])} className="min-h-[44px] rounded-lg border border-gray-300 text-sm font-medium text-gray-800 hover:bg-gray-50">
                          {p}
                        </button>
                      ))}
                    </div>
                    <p className="mt-3 text-sm text-gray-700 break-words" aria-live="polite">
                      {lessons.length ? k('lessonsSum', { list: lessons.join(', '), average: number(average(lessons)) }) : k('lessonsEmpty')}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" disabled={!lessons.length} onClick={() => tapLesson(lessons.slice(0, -1))} className={SMALL_BUTTON}>{k('lessonsUndo')}</button>
                      <button type="button" disabled={!lessons.length} onClick={() => tapLesson([])} className={SMALL_BUTTON}>{k('lessonsClear')}</button>
                    </div>
                  </div>
                </details>
              </div>
            )}

            {(mode === 'quarter' || mode === 'half') && (
              <div>
                <div className={LABEL}>{k(mode === 'quarter' ? 'sorLabel' : 'sorLabelHalf')}</div>
                <div className="space-y-2">
                  {rows.map((row, i) => pair(`sor-${i + 1}`, `${k('sorShort')} ${i + 1}`, row, (patch) => setSorRow(i, patch),
                    rows.length > 1 ? () => setSor(sor.filter((_, j) => j !== i)) : undefined))}
                </div>
                {rows.length < ROW_LIMIT[mode] && (
                  <button type="button" onClick={() => setSor([...sor, { score: '', max: '20' }])} className={`${SMALL_BUTTON} mt-2`}>
                    <Plus className="w-4 h-4" aria-hidden="true" />{k('addSor')}
                  </button>
                )}
              </div>
            )}

            {mode === 'quarter' && (
              <div>
                <div className={LABEL}>{k('sochLabel')}</div>
                {pair('soch', k('sochShort'), soch, (patch) => setSoch({ ...soch, ...patch }))}
                <p className="text-xs text-gray-600 mt-1">{k('sochHint')}</p>
              </div>
            )}

            {primary && (
              <div>
                <div className={LABEL}>{k('interimLabel', { max: PRIMARY_MAX[primaryClass] })}</div>
                <div className="space-y-2">
                  {rows.map((row, i) => (
                    <div key={i}>
                      <div className="grid grid-cols-[minmax(5rem,auto)_1fr_auto_2.75rem] items-center gap-2">
                        <label htmlFor={`interim-${i + 1}`} className="text-sm font-medium text-gray-700">{k('interimRow', { n: i + 1 })}</label>
                        <input type="number" inputMode="decimal" min="0" id={`interim-${i + 1}`} value={row.score} aria-invalid={tooMuch(row) || undefined}
                          onChange={(e) => setInterim(interim.map((v, j) => (j === i ? e.target.value : v)))} className={INPUT} />
                        <span className="text-sm text-gray-600">{k('of')} {row.max}</span>
                        {rows.length > 1 ? (
                          <button type="button" onClick={() => setInterim(interim.filter((_, j) => j !== i))} aria-label={`${k('remove')}: ${k('interimRow', { n: i + 1 })}`}
                            className="h-11 w-11 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100">
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        ) : <span />}
                      </div>
                      {tooMuch(row) && <p role="alert" className="mt-1 text-sm text-red-700">{k('tooMuch')}</p>}
                    </div>
                  ))}
                </div>
                {rows.length < ROW_LIMIT.primary && (
                  <button type="button" onClick={() => setInterim([...interim, ''])} className={`${SMALL_BUTTON} mt-2`}>
                    <Plus className="w-4 h-4" aria-hidden="true" />{k('addInterim')}
                  </button>
                )}
              </div>
            )}

            {mode === 'year' && (
              <>
                <div>
                  <div className="grid grid-cols-2 gap-3">
                    {quarters.map((value, i) => markSelect(`quarter-${i + 1}`, k('quarterN', { n: i + 1 }), value, (v) => setQuarters(quarters.map((q, j) => (j === i ? v : q)))))}
                  </div>
                  <p className="text-xs text-gray-600 mt-2">{k('quartersHint')}</p>
                </div>
                <div>
                  {markSelect('exam', k('examLabel'), exam, setExam)}
                  <p className="text-xs text-gray-600 mt-1">{k('examHint')}</p>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{k('resultsHeading')}</h2>
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg p-5 sm:p-6">
              <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1">
                <span className="text-lg font-semibold text-gray-900">{resultTitle}</span>
                <span id="grade-total" className="text-4xl font-bold text-indigo-800">{shown === null ? '—' : shown}</span>
              </div>
              {mode !== 'year' && total !== null && rounded !== null && (
                <p className="mt-2 text-sm text-gray-700">
                  {total === rounded ? k('percentExact', { percent: rounded }) : k('percentRounded', { exact: number(total), percent: rounded })}
                </p>
              )}
              {mode !== 'year' && total === null && (
                <p className="mt-2 text-sm text-gray-700">{wrong ? k('fixScores') : ready ? k('needSoch') : k('needData', { works: worksName })}</p>
              )}
              {mode === 'year' && yearAverage !== null && (
                <p className="mt-2 text-sm text-gray-700">
                  {finalRaw === null
                    ? k('yearFormula', { average: number(yearAverage) })
                    : k('finalFormula', { exam: examMark, average: number(yearAverage), result: number(finalRaw) })}
                </p>
              )}
              {mode === 'year' && yearAverage === null && <p className="mt-2 text-sm text-gray-700">{k('needQuarters')}</p>}
            </div>

            {fragile !== null && mark !== null && (
              <div className="rounded-lg border p-4 bg-amber-50 border-amber-200 text-amber-900">
                <p className="text-sm">{k('fragile', { mark: quoted(mark), lower: quoted(fragile) })}</p>
              </div>
            )}
            {mode === 'year' && finalMark !== null && finalFromYear !== finalMark && (
              <div className="rounded-lg border p-4 bg-amber-50 border-amber-200 text-amber-900">
                <p className="text-sm">{k('finalOther', { year: quoted(yearMark!), mark: quoted(finalFromYear!) })}</p>
              </div>
            )}

            {targets.length > 0 && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">{k('targetsHeading')}</h3>
                <table id="grade-targets" className="w-full text-sm">
                  <tbody>
                    {targets.map(({ mark: m, points, sure }) => (
                      <tr key={m} className="border-b border-gray-100">
                        <th scope="row" className="py-2.5 text-left font-medium text-gray-900">
                          {k('targetFor', { mark: quoted(m) })} <span className="font-normal text-gray-600">({k('from', { percent: MARK_FROM[m] })})</span>
                        </th>
                        <td className="py-2.5 pl-3 text-right font-semibold text-gray-900">
                          {points === null ? <span className="font-normal text-gray-600">{k('impossible')}</span>
                            : points === 0 ? <span className="font-normal text-green-800">{k('already')}</span>
                              : outOf(String(points), number(sochMax!))}
                          {points !== null && points !== sure && (
                            <span className="block text-xs font-normal text-gray-600">{sure === null ? k('onlyRounded') : k('sure', { score: sure })}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {parts.length > 0 && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">{k('breakdownHeading')}</h3>
                <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg text-sm">
                  {parts.map((part) => (
                    <li key={part.name} className="flex flex-wrap justify-between gap-x-3 p-4">
                      <span className="text-gray-700">{part.name}: {part.points}</span>
                      <span className="font-medium text-gray-900">{percent(part.value)} × {part.weight}% = {percent((part.value * part.weight) / 100)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {mode === 'year' && given.length === 3 && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">{k('lastQuarterHeading', { n: quarters.indexOf('') + 1 })}</h3>
                <table id="grade-last" className="w-full text-sm">
                  <tbody>
                    {MARKS.map((m) => (
                      <tr key={m} className="border-b border-gray-100">
                        <th scope="row" className="py-2.5 text-left font-medium text-gray-900">{k('ifMark', { mark: quoted(m) })}</th>
                        <td className="py-2.5 pl-3 text-right text-gray-900">{k('thenYear', { average: number(average([...given, m])) })} <strong>{quoted(roundHalfUp(average([...given, m])))}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="text-xs text-gray-600">{k('note')}</p>
          </div>
        </div>
      </div>

      <NextSteps calculatorId="quarter-grade" />
      <PageGuide guide={quarterGradeGuide} />
      <FAQSection items={FAQ.map((i) => ({ question: k(`faq.q${i}`), answer: k(`faq.a${i}`) }))} sources={getSources('quarter-grade')} />

      {shown !== null && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: k('heading'),
              subtitle: `${k(`mode.${mode}`)}, ${k(`modeHint.${mode}`)}`,
              sections: [{
                title: t('common:exportDoc.results'),
                data: [
                  { label: resultTitle, value: quoted(shown) },
                  ...(total === null || mode === 'year' ? [] : [{ label: k('exportPercent'), value: percent(total) }]),
                  ...(mode === 'year' ? [] : parts.map((part) => ({ label: `${part.name}: ${part.points}`, value: `${percent(part.value)} × ${part.weight}%` }))),
                  ...(mode === 'year' && yearAverage !== null ? [{ label: k('exportAverage'), value: number(yearAverage) }] : []),
                ],
              }],
              footer: t('common:buttons.calculatedOn'),
            }}
            filename="quarter-grade"
          />
        </div>
      )}

      <ExpertBlock />
      <EmbedWidget calculatorId="quarter-grade" calculatorTitle={k('heading')} />
      <LastUpdated calculatorId="quarter-grade" />
    </div>
  );
}
