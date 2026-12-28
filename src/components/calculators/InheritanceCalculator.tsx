import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { LastUpdated } from '../ui/LastUpdated';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { inheritanceGuide } from '../../data/guides/inheritance';
import {
  byLaw, estateOf, FAR_QUEUES, notaryCost, REGISTRATION, VAT, wholeShare, withWill,
  type FarQueue, type Family, type Notary, type Share,
} from '../../data/inheritance';
import { formatLongDate, NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { isWorkingDay, parseIsoDate } from '../../utils/workingTime';

const inputClass = 'w-full h-12 px-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-slate-500 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-slate-700 text-white border-slate-700' : 'bg-white text-gray-800 border-gray-300'}`;
const stepClass = 'w-11 h-11 flex-shrink-0 rounded-lg border border-gray-300 bg-white text-xl leading-none text-gray-800 disabled:text-gray-300';

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const plain = (n: number) => Math.round(n).toLocaleString(NUMBER_LOCALE);
const money = (n: number) => `${plain(n)}\u00A0₸`;
const part = ([top, bottom]: [number, number]) => `${top}/${bottom}`;

type Mode = 'law' | 'will';
type Joint = 'all' | 'none' | 'part';
const MODES: Mode[] = ['law', 'will'];
const JOINTS: Joint[] = ['all', 'none', 'part'];
const NOTARIES: Notary[] = ['private', 'state'];
/** Больше пяти умерших раньше детей, братьев или дядей калькулятор не спрашивает */
const MAX_BRANCHES = 5;
const MAX_PEOPLE = 20;

/** ГК ст. 174–175: шесть месяцев кончаются в то же число, нет такого числа — в последний день месяца, выходной — в следующий рабочий день */
function sixMonthsAfter(start: Date): Date {
  const last = new Date(start.getFullYear(), start.getMonth() + 7, 0).getDate();
  const d = new Date(start.getFullYear(), start.getMonth() + 6, Math.min(start.getDate(), last));
  while (!isWorkingDay(d)) d.setDate(d.getDate() + 1);
  return d;
}

interface Line { label: string; value: string; hint?: string; strong?: boolean }

export default function InheritanceCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`inheritance.${key}`, options) as string;

  const [mode, setMode] = useState<Mode>('law');
  const [total, setTotal] = useState('30000000');
  const [joint, setJoint] = useState<Joint>('all');
  const [jointSum, setJointSum] = useState('20000000');
  const [debts, setDebts] = useState('0');
  const [family, setFamily] = useState<Family>({
    spouse: true, children: 2, parents: 0, siblings: 0, grandparents: 0, uncles: 0,
    childBranches: [], siblingBranches: [], uncleBranches: [], farQueue: 4, far: 0, dependents: 0,
  });
  const [willed, setWilled] = useState('100');
  const [minors, setMinors] = useState(1);
  const [weakSpouse, setWeakSpouse] = useState(false);
  const [weakParents, setWeakParents] = useState(0);
  const [objects, setObjects] = useState(1);
  const [notary, setNotary] = useState<Notary>('private');
  const [date, setDate] = useState('');

  // Поля следующей очереди видны, только пока в предыдущей никого: спрятанные в расчёт не попадают
  const first = family.spouse || family.children + family.parents + family.childBranches.length > 0;
  const second = family.siblings + family.grandparents + family.siblingBranches.length > 0;
  const third = family.uncles + family.uncleBranches.length > 0;
  const level = first ? 1 : second ? 2 : third ? 3 : 4;

  const set = (patch: Partial<Family>) => setFamily((f) => ({ ...f, ...patch }));
  const sum = toNumber(total);
  const jointValue = joint === 'all' ? sum : joint === 'none' ? 0 : toNumber(jointSum);
  const e = estateOf({ total: sum, joint: jointValue, debts: toNumber(debts) }, family.spouse);
  const d = byLaw(family);
  const part100 = Math.min(100, toNumber(willed)) / 100;
  const w = withWill(family, { children: minors, spouse: weakSpouse, parents: weakParents }, e.net, part100);
  const cost = notaryCost(notary, objects, d.people, e.half > 0);
  const certificates = { together: cost.together - cost.half, separate: cost.separate - cost.half };

  const state = sum <= 0 ? 'empty' : e.net <= 0 ? 'noEstate' : mode === 'law' && d.queue === 0 ? 'nobody' : 'ok';

  const heirName = (s: Share) => {
    const name = tr(`heirs.${s.id}.${s.people > 1 ? 'many' : 'one'}`);
    const counted = s.people > 1 ? tr('count', { name, n: s.people }) : name;
    return s.branch && d.shares.filter((x) => x.branch).length > 1 ? `${counted}, ${tr('branchOf', { n: s.branch })}` : counted;
  };
  const heirs: Line[] = d.shares.map((s) => {
    const own = s.id === 'spouse' ? e.half : 0;
    const share = tr(own > 0 ? 'shareHalf' : 'share', { part: part([1, s.den]) });
    const whole = e.half > 0 && joint === 'all' ? ` — ${tr('whole', { part: part(wholeShare(s, true)) })}` : '';
    const sumEach = money(own + e.net / s.den);
    return { label: heirName(s), value: s.people > 1 ? tr('per', { sum: sumEach }) : sumEach, hint: share + whole };
  });

  const property: Line[] = [{ label: tr('lines.total'), value: money(sum) }];
  if (e.half > 0) property.push({ label: tr('lines.half'), value: `−${money(e.half)}` });
  if (toNumber(debts) > 0) property.push({ label: tr('lines.debts'), value: `−${money(toNumber(debts))}` });
  property.push({ label: tr('lines.estate'), value: money(e.net), strong: true });

  const will: Line[] = [];
  if (w.people > 0) will.push({ label: tr('lines.protected'), value: money(w.each * w.people) });
  if (w.others >= 1) will.push({ label: tr('lines.others'), value: money(w.others) });
  will.push({ label: tr('lines.byWill'), value: money(w.byWill), strong: true });

  const costs: Line[] = mode === 'will'
    ? [{ label: tr('lines.certificate'), value: tr('from', { sum: money(certificates.together) }) }]
    : d.people > 1
      ? [{ label: tr('lines.together'), value: money(certificates.together) }, { label: tr('lines.separate'), value: money(certificates.separate) }]
      : [{ label: tr('lines.certificate'), value: money(certificates.together) }];
  if (cost.half > 0) {
    costs.push({ label: tr('lines.spouseCert'), value: money(cost.half) });
    costs.push({
      label: tr('lines.costTotal'), strong: true,
      value: mode === 'will' ? tr('from', { sum: money(cost.together) })
        : cost.together === cost.separate ? money(cost.together) : `${plain(cost.together)}\u00A0–\u00A0${money(cost.separate)}`,
    });
  }

  const opened = parseIsoDate(date);
  const deadline = opened ? formatLongDate(sixMonthsAfter(opened), lang) : '';
  const dates: Line[] = deadline
    ? [{ label: tr('lines.accept'), value: deadline }, { label: tr('lines.certificateFrom'), value: deadline }]
    : [];

  const lawTitle = d.parts > 1 ? tr('main', { n: d.parts }) : tr(d.people > 1 ? 'mainWhole' : 'mainOne');

  const field = (id: string, label: string, value: string, change: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`inh-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`inh-${id}`} type="number" inputMode="decimal" min="0" step="any" value={value}
        onChange={(ev) => change(ev.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const choice = <T extends string>(id: string, label: string, options: T[], names: string, value: T, change: (v: T) => void, cols: string, hint?: string) => (
    <div role="group" aria-labelledby={`inh-${id}`}>
      <div id={`inh-${id}`} className="block text-sm font-medium text-gray-700 mb-2">{label}</div>
      <div className={`grid ${cols} gap-2`}>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => change(o)} className={chip(value === o)}>{tr(`${names}.${o}`)}</button>
        ))}
      </div>
      {hint && <p className="mt-2 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const step = (label: string, value: number, change: (n: number) => void, max = MAX_PEOPLE, min = 0) => (
    <div key={label} className="flex items-center justify-between gap-3" role="group" aria-label={label}>
      <span className="min-w-0 text-sm text-gray-800">{label}</span>
      <div className="flex items-center flex-shrink-0">
        <button type="button" className={stepClass} disabled={value <= min} aria-label={`${label}: ${tr('less')}`} onClick={() => change(Math.max(min, value - 1))}>−</button>
        <output className="w-9 text-center font-semibold text-gray-900">{value}</output>
        <button type="button" className={stepClass} disabled={value >= max} aria-label={`${label}: ${tr('more')}`} onClick={() => change(Math.min(max, value + 1))}>+</button>
      </div>
    </div>
  );
  const branches = (label: string, list: number[], change: (next: number[]) => void) => (
    <div className="space-y-3">
      {step(label, list.length, (n) => change(n > list.length ? [...list, 1] : list.slice(0, n)), MAX_BRANCHES)}
      {list.map((n, i) => (
        <div key={i} className="pl-3 border-l-2 border-gray-200">
          {step(tr('steps.branch', { n: i + 1 }), n, (next) => change(list.map((x, j) => (j === i ? next : x))), MAX_PEOPLE, 1)}
        </div>
      ))}
    </div>
  );
  const rows = (lines: Line[]) => (
    <div className="divide-y divide-gray-100 text-sm">
      {lines.map((l, i) => (
        <div key={i} className={`flex justify-between items-baseline gap-x-3 py-2 ${l.strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
          <span className="min-w-0">
            {l.label}
            {l.hint && <span className="block text-xs text-gray-600">{l.hint}</span>}
          </span>
          <span className="text-right whitespace-nowrap">{l.value}</span>
        </div>
      ))}
    </div>
  );
  const block = (title: string, lines: Line[], ...notes: string[]) => (
    <div>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {rows(lines)}
      {notes.map((n) => <p key={n} className="mt-2 text-xs text-gray-600">{n}</p>)}
    </div>
  );

  const simple = (lines: Line[]) => lines.map(({ label, value, hint }) => ({ label: hint ? `${label} (${hint})` : label, value }));
  const exportData = {
    title: tr('exportTitle'),
    subtitle: `${tr(`modes.${mode}`)}, ${money(sum)}`,
    sections: state === 'ok' ? [
      { title: tr('linesTitle'), data: simple(property) },
      { title: tr(mode === 'law' ? 'eachTitle' : 'resultsTitle'), data: simple(mode === 'law' ? heirs : will) },
      { title: tr('costTitle'), data: simple(costs) },
      ...(dates.length > 0 ? [{ title: tr('datesTitle'), data: simple(dates) }] : []),
    ] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-slate-600 to-gray-700 rounded-lg flex items-center justify-center">
          <Users className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="inheritance" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          {choice('mode', tr('mode'), MODES, 'modes', mode, setMode, 'grid-cols-2')}
          {field('total', tr('total'), total, setTotal, tr('totalHint'))}

          <div role="group" aria-labelledby="inh-spouse">
            <div id="inh-spouse" className="block text-sm font-medium text-gray-700 mb-2">{tr('spouse')}</div>
            <div className="grid grid-cols-2 gap-2">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" aria-pressed={family.spouse === v} onClick={() => set({ spouse: v })} className={chip(family.spouse === v)}>{tr(v ? 'yes' : 'no')}</button>
              ))}
            </div>
          </div>
          {family.spouse && choice('joint', tr('joint'), JOINTS, 'joints', joint, setJoint, 'grid-cols-3', tr('jointHint'))}
          {family.spouse && joint === 'part' && field('joint-sum', tr('jointSum'), jointSum, setJointSum)}

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-900">{tr('heirsTitle')}</h3>
            {step(tr('steps.children'), family.children, (n) => set({ children: n }))}
            {step(tr('steps.parents'), family.parents, (n) => set({ parents: n }), 2)}
            {branches(tr('steps.deadChildren'), family.childBranches, (list) => set({ childBranches: list }))}
            {level === 1 && <p className="text-xs text-gray-600">{tr('queueHint.1')}</p>}
            {level > 1 && (
              <div className="space-y-3 pt-3 border-t border-gray-100">
                <p className="text-xs text-gray-600">{tr('queueHint.2')}</p>
                {step(tr('steps.siblings'), family.siblings, (n) => set({ siblings: n }))}
                {step(tr('steps.grandparents'), family.grandparents, (n) => set({ grandparents: n }), 4)}
                {branches(tr('steps.deadSiblings'), family.siblingBranches, (list) => set({ siblingBranches: list }))}
              </div>
            )}
            {level > 2 && (
              <div className="space-y-3 pt-3 border-t border-gray-100">
                <p className="text-xs text-gray-600">{tr('queueHint.3')}</p>
                {step(tr('steps.uncles'), family.uncles, (n) => set({ uncles: n }))}
                {branches(tr('steps.deadUncles'), family.uncleBranches, (list) => set({ uncleBranches: list }))}
              </div>
            )}
            {level === 4 && (
              <div className="space-y-3 pt-3 border-t border-gray-100">
                <p className="text-xs text-gray-600">{tr('queueHint.4')}</p>
                <div>
                  <label htmlFor="inh-far" className="block text-sm font-medium text-gray-700 mb-1">{tr('farTitle')}</label>
                  <select id="inh-far" value={family.farQueue} onChange={(ev) => set({ farQueue: Number(ev.target.value) as FarQueue })} className={inputClass}>
                    {FAR_QUEUES.map((q) => <option key={q} value={q}>{tr(`farOptions.${q}`)}</option>)}
                  </select>
                </div>
                {step(tr('steps.far'), family.far, (n) => set({ far: n }))}
              </div>
            )}
            {step(tr('steps.dependents'), family.dependents, (n) => set({ dependents: n }))}
            <p className="text-xs text-gray-600">{tr('dependentsHint')}</p>
          </div>

          {mode === 'will' && (
            <div className="space-y-3 pt-4 border-t border-gray-100">
              {field('willed', tr('willed'), willed, setWilled)}
              <h3 className="text-sm font-semibold text-gray-900">{tr('protectedTitle')}</h3>
              <p className="!mt-1 text-xs text-gray-600">{tr('protectedHint')}</p>
              {family.children > 0 && step(tr('steps.minorChildren'), Math.min(minors, family.children), setMinors, family.children)}
              {family.parents > 0 && step(tr('steps.disabledParents'), Math.min(weakParents, family.parents), setWeakParents, family.parents)}
              {family.spouse && (
                <label className="flex items-center gap-3 min-h-[44px] text-sm text-gray-800">
                  <input type="checkbox" checked={weakSpouse} onChange={(ev) => setWeakSpouse(ev.target.checked)} className="w-5 h-5" />
                  {tr('spouseProtected')}
                </label>
              )}
            </div>
          )}

          <div className="space-y-5 pt-4 border-t border-gray-100">
            {field('debts', tr('debts'), debts, setDebts)}
            <div>
              {step(tr('steps.objects'), objects, setObjects, MAX_PEOPLE, 1)}
              <p className="mt-1 text-xs text-gray-600">{tr('objectsHint')}</p>
            </div>
            {choice('notary', tr('notary'), NOTARIES, 'notaries', notary, setNotary, 'grid-cols-2')}
            <div>
              <label htmlFor="inh-date" className="block text-sm font-medium text-gray-700 mb-1">{tr('date')}</label>
              <input id="inh-date" type="date" value={date} onChange={(ev) => setDate(ev.target.value)} className={inputClass} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {state !== 'ok' ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">
              {tr(state === 'empty' ? 'emptyNote' : state)}
            </p>
          ) : (
            <>
              <div className="bg-slate-50 rounded-lg p-5 border border-slate-200">
                {mode === 'law' ? (
                  <>
                    <div className="text-sm text-gray-700">{lawTitle}</div>
                    <div className="text-3xl font-bold text-slate-800">{money(e.net / d.parts)}</div>
                    <div className="text-sm text-gray-700 mt-1">{`${tr(`queue.${d.queue}`)}${d.people > 1 ? `, ${tr('equal')}` : ''}.`}</div>
                  </>
                ) : w.people > 0 ? (
                  <>
                    <div className="text-sm text-gray-700">{tr('will.main')}</div>
                    <div className="text-3xl font-bold text-slate-800">{money(w.each)}</div>
                    <div className="text-sm text-gray-700 mt-1">
                      {w.each > w.minimum + 0.5 ? tr('will.mainOpen', { part: part([1, w.den]) }) : tr('will.mainNote', { part: part([1, w.den]), law: part([1, d.parts]) })}
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-gray-800">{tr('will.none')}</div>
                )}
              </div>

              {mode === 'law' && block(tr('eachTitle'), heirs)}
              {block(tr('linesTitle'), mode === 'law' ? property : [...property, ...will],
                ...(mode === 'will' && w.people > 0 ? [tr('will.count')] : []), ...(mode === 'will' && e.half > 0 ? [tr('will.half')] : []))}
              {block(tr('costTitle'), costs, tr('costNote', { sum: money(Math.round((REGISTRATION * (1 + VAT)) / 10) * 10) }), ...(notary === 'state' ? [tr('costState')] : []))}
              {dates.length > 0 && block(tr('datesTitle'), dates, tr('datesNote'))}
            </>
          )}
          <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{tr('warning')}</p>
        </div>
      </div>

      {state === 'ok' && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="inheritance" />
        </div>
      )}

      <NextSteps calculatorId="inheritance" />
      <PageGuide guide={inheritanceGuide} />
      <LegalDisclaimer type="legal" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="inheritance" />
      <MethodologySection calculatorId="inheritance" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('inheritance')}
      />
      <EmbedWidget calculatorId="inheritance" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="inheritance" />
    </div>
  );
}
