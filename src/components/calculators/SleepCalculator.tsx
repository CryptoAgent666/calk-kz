import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Moon } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { ExportButtons } from '../ui/ExportButtons';
import { LastUpdated } from '../ui/LastUpdated';
import { MedicalDisclaimer } from '../ui/MedicalDisclaimer';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { sleepGuide } from '../../data/guides/sleep';
import {
  clock, COFFEE_HOURS, CYCLE, CYCLE_OPTIONS, dayPlan, DEFAULT_AGE, DEFAULT_BED, FALL_ASLEEP, FALL_ASLEEP_OPTIONS, nightLength, NSF, round5,
  SLEEP_AGES, sleepAge, sleepOptions, sleepStatus, time, toMinutes, type SleepStatus, type SleepWho,
} from '../../data/sleepNorms';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';

type Mode = 'bed' | 'wake' | 'check';
const WHO: SleepWho[] = ['adult', 'school', 'baby'];
const MODES: Mode[] = ['bed', 'wake', 'check'];
const NAP_MINUTES = [0, 10, 20, 30, 45, 60, 90, 120];
/** Возраста, для которых напоминаем о безопасном сне */
const UNDER_ONE = ['m0', 'm1', 'm4', 'm5', 'm6', 'm9'];

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-indigo-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-3 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-indigo-700 text-white border-indigo-700' : 'bg-white text-gray-800 border-gray-300'}`;
const statusClass: Record<SleepStatus, string> = {
  norm: 'text-emerald-800', ok: 'text-amber-800', low: 'text-red-700', high: 'text-red-700',
};
const num = (n: number, digits = 1) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });

export default function SleepCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`sleep.${key}`, options) as string;
  const kk = i18n.language === 'kk';

  const [who, setWho] = useState<SleepWho>('adult');
  const [ageId, setAgeId] = useState(DEFAULT_AGE.adult);
  const [mode, setMode] = useState<Mode>('bed');
  const [wake, setWake] = useState('07:00');
  const [bed, setBed] = useState(DEFAULT_BED.adult);
  const [latency, setLatency] = useState(FALL_ASLEEP);
  const [cycle, setCycle] = useState(CYCLE);
  const [nap, setNap] = useState(0);
  // null — сколько снов обычно в этом возрасте
  const [ownNaps, setOwnNaps] = useState<number | null>(null);
  const [actual, setActual] = useState('');

  const age = sleepAge(ageId);
  const { norm, ok } = NSF[age.group];
  const wakeMin = toMinutes(wake) ?? 420;
  const bedMin = toMinutes(bed) ?? 1380;

  const hoursUnit = kk ? 'сағ' : 'ч';
  const hours = (n: number) => `${num(n)}\u00A0${hoursUnit}`;
  const range = ([from, to]: [number, number]) => `${num(from, 2)}–${num(to, 2)}\u00A0${hoursUnit}`;
  const duration = (minutes: number) => {
    const m = Math.round(minutes);
    const h = Math.floor(m / 60);
    return [h ? `${h}\u00A0${hoursUnit}` : '', m % 60 || !h ? `${m % 60}\u00A0мин` : ''].filter(Boolean).join(' ');
  };
  const cycles = (n: number) => `${n}\u00A0${kk ? 'цикл' : pluralizeRu(n, 'цикл', 'цикла', 'циклов')}`;

  const pickWho = (w: SleepWho) => {
    setWho(w);
    setAgeId(DEFAULT_AGE[w]);
    setBed(DEFAULT_BED[w]);
    setOwnNaps(null);
    setActual('');
  };
  const pickAge = (id: string) => {
    setAgeId(id);
    setOwnNaps(null);
  };
  const setNow = () => {
    const now = new Date();
    setBed(clock(now.getHours() * 60 + now.getMinutes()));
  };

  const baby = who === 'baby';
  const options = baby ? [] : sleepOptions(age, cycle).map((o) => ({
    ...o,
    time: time(mode === 'wake' ? bedMin + latency + o.hours * 60 : wakeMin - o.hours * 60 - latency),
    status: sleepStatus(o.hours, NSF[age.group]),
  }));
  const middle = (norm[0] + norm[1]) / 2;
  // Ближайший к середине нормы: если в норму не попал ни один (65+ и цикл 100 минут), подойдёт допустимый
  const best = options.reduce<(typeof options)[number] | undefined>(
    (a, b) => (a && Math.abs(a.hours - middle) <= Math.abs(b.hours - middle) ? a : b), undefined);
  const shown = mode === 'wake' ? [...options].reverse() : options;
  const optionText = (o: { hours: number; cycles?: number }) => `${duration(o.hours * 60)}${o.cycles ? `, ${cycles(o.cycles)}` : ''}`;

  // Проверка: сколько выходит за сутки
  const slept = (Math.max(0, nightLength(bedMin, wakeMin) - latency) + nap) / 60;
  const sleptStatus = sleepStatus(slept, NSF[age.group]);
  const lack = Math.max(0, norm[0] - slept) * 60;
  const verdict = (status: SleepStatus, h: number) => tr(status === 'ok' ? (h < norm[0] ? 'verdict.okLess' : 'verdict.okMore') : `verdict.${status}`);

  // Малыш
  const naps = ownNaps ?? age.naps?.[0] ?? 0;
  const plan = baby ? dayPlan(age, wakeMin, naps) : null;
  const at = (minutes: number) => time(round5(minutes));
  const actualHours = parseFloat(actual.replace(',', '.'));

  const infoRows = [
    ...(baby ? [] : [{ label: tr('normRow', { age: kk ? age.kk : age.ru }), value: range(norm) }]),
    { label: tr('okRow'), value: range(ok) },
    ...(age.total ? [{ label: tr('averageRow'), value: hours(age.total) }] : []),
  ];
  const coffee = who === 'adult' && mode !== 'check' && best
    ? [{ label: tr('coffeeRow'), value: at((mode === 'wake' ? bedMin : wakeMin - best.hours * 60 - latency) - COFFEE_HOURS * 60) }]
    : [];
  const checkRows = [
    ...(lack > 0 ? [
      { label: tr('lackRow'), value: duration(lack) },
      { label: tr('weekRow'), value: duration(lack * 7) },
      { label: tr('earlierRow'), value: time(bedMin - lack) },
    ] : []),
  ];
  const babyRows = [
    ...(plan ? [
      { label: tr('nightRow'), value: duration(round5(plan.night * 60)) },
      ...(plan.day ? [
        { label: tr('dayRow'), value: duration(round5(plan.day * 60)) },
        { label: tr('awakeRow'), value: duration(round5(plan.awake)) },
      ] : []),
    ] : []),
    ...(age.awake ? [{ label: tr('awakeRow'), value: range(age.awake) }] : []),
  ];
  const planRows = plan ? [
    { label: tr('planWake'), value: at(wakeMin) },
    ...plan.naps.map((n, i) => ({
      label: plan.naps.length > 1 ? tr('planNapN', { n: i + 1 }) : tr('planNap'),
      value: `${at(n.from)}–${at(n.to)}`,
    })),
    { label: tr('planBed'), value: at(plan.bed) },
  ] : [];

  const main = baby
    ? { label: tr('babyMain'), value: range(norm), hint: tr('babyHint') }
    : mode === 'check'
      ? { label: tr('checkMain'), value: duration(slept * 60), hint: verdict(sleptStatus, slept) }
      : { label: tr(mode === 'bed' ? 'bedMain' : 'wakeMain'), value: best?.time ?? '—', hint: best ? tr('mainHint', { sleep: optionText(best) }) : '' };
  const rows = [...infoRows, ...(baby ? babyRows : mode === 'check' ? checkRows : coffee)];

  const row = (label: string, text: string) => (
    <div key={label} className="flex justify-between items-baseline gap-3 py-2 text-gray-800">
      <span className="min-w-0">{label}</span>
      <span className="text-right whitespace-nowrap font-medium text-gray-900">{text}</span>
    </div>
  );
  const timeField = (id: 'wake' | 'bed', value: string, set: (v: string) => void) => (
    <div>
      <label htmlFor={`sleep-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{tr(`${id}Field`)}</label>
      <div className="flex gap-2">
        <input id={`sleep-${id}`} type="time" value={value} onChange={(e) => e.target.value && set(e.target.value)} className={inputClass} />
        {id === 'bed' && mode === 'wake' && (
          <button type="button" onClick={setNow} className={`${chip(false)} flex-shrink-0`}>{tr('now')}</button>
        )}
      </div>
    </div>
  );
  const selectField = (id: string, label: string, value: string | number, set: (v: string) => void, items: { value: string | number; text: string }[], hint?: string) => (
    <div>
      <label htmlFor={`sleep-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <select id={`sleep-${id}`} value={value} onChange={(e) => set(e.target.value)} className={inputClass}>
        {items.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
      </select>
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const minutes = (list: number[]) => list.map((m) => ({ value: m, text: m ? `${m} мин` : tr('noNap') }));

  const exportData = {
    title: tr('title'),
    subtitle: kk ? age.kk : age.ru,
    sections: [
      { title: tr('resultsTitle'), data: [{ label: main.label, value: main.value }, ...rows] },
      ...(!baby && mode !== 'check'
        ? [{ title: tr('optionsTitle'), data: shown.map((o) => ({ label: optionText(o), value: `${o.time} (${tr(`status.${o.status}`)})` })) }]
        : []),
      ...(planRows.length ? [{ title: tr('planTitle'), data: planRows }] : []),
    ],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-indigo-700 rounded-lg flex items-center justify-center">
          <Moon className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="sleep" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div role="group" aria-label={tr('whoLabel')} className="grid grid-cols-3 gap-2">
            {WHO.map((w) => (
              <button key={w} type="button" aria-pressed={who === w} onClick={() => pickWho(w)} className={chip(who === w)}>
                {tr(`who.${w}`)}
              </button>
            ))}
          </div>

          {selectField('age', tr('age'), ageId, pickAge,
            SLEEP_AGES.filter((a) => a.who === who).map((a) => ({ value: a.id, text: kk ? a.kk : a.ru })))}

          {!baby && (
            <div role="group" aria-label={tr('modeLabel')} className="grid grid-cols-3 gap-2">
              {MODES.map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={chip(mode === m)}>
                  {tr(`modes.${m}`)}
                </button>
              ))}
            </div>
          )}

          {!baby && mode !== 'bed' && timeField('bed', bed, setBed)}
          {(baby ? plan !== null : mode !== 'wake') && timeField('wake', wake, setWake)}

          {baby ? (
            <>
              {age.naps && age.naps.length > 1 && selectField('naps', tr('napsField'), naps, (v) => setOwnNaps(Number(v)),
                [...age.naps].sort((a, b) => a - b).map((n) => ({ value: n, text: n ? String(n) : tr('noNap') })))}
              <div>
                <label htmlFor="sleep-actual" className="block text-sm font-medium text-gray-700 mb-1">{tr('actualField')}</label>
                <input id="sleep-actual" type="number" inputMode="decimal" min="0" max="24" step="any" value={actual}
                  onChange={(e) => setActual(e.target.value)} className={inputClass} />
                <p className="mt-1 text-xs text-gray-600">{tr('actualHint')}</p>
              </div>
            </>
          ) : (
            <>
              {selectField('latency', tr('latencyField'), latency, (v) => setLatency(Number(v)), minutes(FALL_ASLEEP_OPTIONS))}
              {mode === 'check'
                ? selectField('nap', tr('napField'), nap, (v) => setNap(Number(v)), minutes(NAP_MINUTES))
                : age.group !== 'school' && selectField('cycle', tr('cycleField'), cycle, (v) => setCycle(Number(v)), minutes(CYCLE_OPTIONS), tr('cycleHint'))}
            </>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          <div className="bg-indigo-50 rounded-lg p-5 border border-indigo-200">
            <div className="text-sm text-gray-700">{main.label}</div>
            <div className="text-3xl font-bold text-indigo-800">{main.value}</div>
            <div className="text-sm text-gray-700 mt-1">{main.hint}</div>
          </div>

          {!baby && mode !== 'check' && (
            <div>
              <h3 className="font-semibold text-gray-900">{tr('optionsTitle')}</h3>
              <ul className="divide-y divide-gray-100 text-sm">
                {shown.map((o) => (
                  <li key={o.hours} className="grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-3 py-2">
                    <span className="text-lg font-semibold text-gray-900 tabular-nums">{o.time}</span>
                    <span className="text-gray-700">{optionText(o)}</span>
                    <span className={`font-medium ${statusClass[o.status]}`}>{tr(`status.${o.status}`)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {baby && actualHours > 0 && (
            <p className={`text-sm font-medium ${statusClass[sleepStatus(actualHours, NSF[age.group])]}`}>
              {tr('actualResult', { hours: hours(actualHours) })} {verdict(sleepStatus(actualHours, NSF[age.group]), actualHours)}
            </p>
          )}

          <div className="divide-y divide-gray-100 text-sm">{rows.map((r) => row(r.label, r.value))}</div>

          {planRows.length > 0 && (
            <div>
              <h3 className="font-semibold text-gray-900">{tr('planTitle')}</h3>
              <div className="divide-y divide-gray-100 text-sm">{planRows.map((r) => row(r.label, r.value))}</div>
              <p className="mt-1 text-xs text-gray-600">{tr('planNote')}</p>
            </div>
          )}

          <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
            {tr(baby ? (UNDER_ONE.includes(ageId) ? (plan ? 'notes.underOne' : 'notes.newborn') : 'notes.toddler')
              : mode === 'check' ? 'notes.check' : age.group === 'school' ? 'notes.school' : 'notes.cycles')}
          </p>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons data={exportData} filename="sleep" />
      </div>

      <NextSteps calculatorId="sleep" />
      <PageGuide guide={sleepGuide} />
      {/* Источники на виду — требование App Store Guideline 1.4.1 для медицинских калькуляторов */}
      <MedicalDisclaimer
        sources={[
          { title: 'National Sleep Foundation: sleep time duration recommendations (2015)', url: 'https://pubmed.ncbi.nlm.nih.gov/29073412/', description: tr('medical.nsf') },
          { title: 'American Academy of Sleep Medicine: How Much Sleep Children Need', url: 'https://sleepeducation.org/how-much-sleep-children-need/', description: tr('medical.aasm') },
          { title: 'National Heart, Lung, and Blood Institute (NIH): Sleep Phases and Stages', url: 'https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep', description: tr('medical.nhlbi') },
          { title: 'World Health Organization: sleep for children under 5 (2019)', url: 'https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more', description: tr('medical.who') },
        ]}
      />
      <ExpertBlock />
      <CalculatorExamples calculatorId="sleep" />
      <MethodologySection calculatorId="sleep" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('sleep')}
      />
      <EmbedWidget calculatorId="sleep" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="sleep" />
    </div>
  );
}
