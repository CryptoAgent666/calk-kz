import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Scale } from 'lucide-react';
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
import { AGNATES, asked, byCode, estate, faraid, NO_KIN, value, visible, type Agnate, type Frac, type HeirKey, type Kin } from '../../data/faraid';
import { islamicInheritanceGuide } from '../../data/guides/islamic-inheritance';
import { NUMBER_LOCALE } from '../../utils/localeFormat';

const inputClass = 'w-full h-12 px-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-gray-800 border-gray-300'}`;
const stepClass = 'w-11 h-11 flex-shrink-0 rounded-lg border border-gray-300 bg-white text-xl leading-none text-gray-800 disabled:text-gray-300';

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const money = (n: number) => `${Math.round(n).toLocaleString(NUMBER_LOCALE)}\u00A0₸`;
const percent = (f: Frac) => `${(value(f) * 100).toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 1 })}%`;

const MAX_WIVES = 4;
const MAX_PEOPLE = 20;
type Single = Exclude<HeirKey, Agnate>;

interface Line { label: string; value: string; hints?: string[]; strong?: boolean }

export default function IslamicInheritanceCalculator() {
  const { t } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`islamic-inheritance.${key}`, options) as string;

  const [man, setMan] = useState(true);
  const [total, setTotal] = useState('40000000');
  const [debts, setDebts] = useState('0');
  const [will, setWill] = useState('0');
  const [family, setFamily] = useState<Kin>({ ...NO_KIN, wife: 1, son: 2, daughter: 1 });

  const part = (f: Frac) => (value(f) === 1 ? tr('whole') : f.join('/'));
  const set = (patch: Partial<Kin>) => setFamily((f) => ({ ...f, ...patch }));
  const switchTo = (next: boolean) => {
    if (next === man) return;
    const married = family.wife + family.husband > 0 ? 1 : 0;
    setMan(next);
    set({ wife: next ? married : 0, husband: next ? 0 : married });
  };

  // Поля тех, кого указанные наследники исключают, спрятаны и в расчёт не попадают
  const show = asked(family);
  const kin = visible(family);
  const d = faraid(kin);
  const code = byCode(kin);
  const sum = toNumber(total);
  const e = estate(sum, toNumber(debts), toNumber(will));
  const state = sum <= 0 ? 'empty' : e.clean <= 0 ? 'noEstate' : d.portions.length === 0 ? 'nobody' : 'ok';

  const name = (key: HeirKey, people: number) => tr(`heirs.${key}.${people > 1 ? 'many' : 'one'}`);
  const counted = (key: HeirKey, people: number) => (people > 1 ? tr('count', { name: name(key, people), n: people }) : name(key, people));
  const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const people = (key: HeirKey) => ((AGNATES as readonly string[]).includes(key) ? kin.agnates : kin[key as Single]);

  const codeLine = (key: HeirKey) => {
    const share = code[key];
    if (!share || share[0] === 0) return tr('codeNone');
    return tr(key === 'wife' && kin.wife > 1 ? 'codeWife' : 'code', { part: part(share), sum: money(e.net * value(share)) });
  };
  const heirs: Line[] = d.portions.map((p) => {
    const each = money(e.net * value(p.each));
    const why = p.rule === 'spouseKids' || p.rule === 'spouseAlone' ? `${p.key}${p.rule.slice(6)}` : p.rule;
    const was = p.was ? ` ${tr(d.awl ? 'wasAwl' : 'wasRadd', { part: part(p.was) })}` : '';
    return {
      label: counted(p.key, p.people),
      value: p.people > 1 ? tr('per', { sum: each }) : each,
      hints: [
        `${tr(p.people > 1 ? 'shareEach' : value(p.each) === 1 ? 'shareAll' : 'share', { part: part(p.each), percent: percent(p.each), all: part(p.share) })}${was}`,
        tr(`rules.${why}`),
        codeLine(p.key),
      ],
    };
  });
  const excluded: Line[] = d.excluded.map((x) => ({
    label: counted(x.key, x.people),
    value: '0\u00A0₸',
    hints: [x.by === 'rest' ? tr('excludedRest') : tr('excludedBy', { who: small(name(x.by, people(x.by))) }), codeLine(x.key)],
  }));

  const property: Line[] = [{ label: tr('lines.total'), value: money(sum) }];
  if (toNumber(debts) > 0) property.push({ label: tr('lines.debts'), value: `−${money(toNumber(debts))}` });
  if (e.given > 0) property.push({ label: tr('lines.will'), value: `−${money(e.given)}` });
  property.push({ label: tr('lines.net'), value: money(e.net), strong: true });

  const notes: string[] = [];
  if (d.awl) notes.push(tr('notes.awl', d.awl));
  if (d.radd) notes.push(tr('notes.radd'));
  if (d.remainder[0] > 0) notes.push(tr('notes.remainder', { part: part(d.remainder), sum: money(e.net * value(d.remainder)) }));
  if (d.shafii) notes.push(tr(`notes.${d.shafii}`));

  const field = (id: string, label: string, val: string, change: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`isl-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`isl-${id}`} type="number" inputMode="decimal" min="0" step="any" value={val}
        onChange={(ev) => change(ev.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const step = (key: Single, max = MAX_PEOPLE) => {
    const label = tr(`heirs.${key}.${max > 1 ? 'many' : 'one'}`);
    const now = family[key];
    return (
      <div key={key} className="flex items-center justify-between gap-3" role="group" aria-label={label} data-heir={key}>
        <span className="min-w-0 text-sm text-gray-800">{label}</span>
        <div className="flex items-center flex-shrink-0">
          <button type="button" className={stepClass} disabled={now <= 0} aria-label={`${label}: ${tr('less')}`} onClick={() => set({ [key]: now - 1 })}>−</button>
          <output className="w-9 text-center font-semibold text-gray-900">{now}</output>
          <button type="button" className={stepClass} disabled={now >= max} aria-label={`${label}: ${tr('more')}`} onClick={() => set({ [key]: now + 1 })}>+</button>
        </div>
      </div>
    );
  };
  const rows = (lines: Line[]) => (
    <div className="divide-y divide-gray-100 text-sm">
      {lines.map((l) => (
        <div key={l.label} className={`py-2 ${l.strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
          <div className="flex justify-between items-baseline gap-x-3">
            <span className={`min-w-0 ${l.hints ? 'font-medium' : ''}`}>{l.label}</span>
            <span className={`text-right whitespace-nowrap ${l.hints ? 'font-semibold' : ''}`}>{l.value}</span>
          </div>
          {l.hints?.map((h) => <div key={h} className="text-xs text-gray-600">{h}</div>)}
        </div>
      ))}
    </div>
  );
  const block = (title: string, lines: Line[], note?: string) => (
    <div>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {rows(lines)}
      {note && <p className="mt-2 text-xs text-gray-600">{note}</p>}
    </div>
  );

  const simple = (lines: Line[]) => lines.map((l) => ({ label: l.hints ? `${l.label} (${l.hints[0]})` : l.label, value: l.value }));
  const exportData = {
    title: tr('exportTitle'),
    subtitle: money(e.net),
    sections: state === 'ok' ? [
      { title: tr('linesTitle'), data: simple(property) },
      { title: tr('heirsTitle'), data: simple(heirs) },
      ...(excluded.length > 0 ? [{ title: tr('excludedTitle'), data: simple(excluded) }] : []),
    ] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-lg flex items-center justify-center">
          <Scale className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="islamic-inheritance" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          {field('total', tr('total'), total, setTotal, tr('totalHint'))}

          <div role="group" aria-labelledby="isl-who">
            <div id="isl-who" className="block text-sm font-medium text-gray-700 mb-2">{tr('who')}</div>
            <div className="grid grid-cols-2 gap-2">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" aria-pressed={man === v} onClick={() => switchTo(v)} className={chip(man === v)}>{tr(v ? 'man' : 'woman')}</button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-900">{tr('alive')}</h3>
            {man ? step('wife', MAX_WIVES) : step('husband', 1)}
            {step('son')}
            {step('daughter')}
            {step('father', 1)}
            {step('mother', 1)}
          </div>

          <div className="space-y-3 pt-4 border-t border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">{tr('moreTitle')}</h3>
            <p className="!mt-1 text-xs text-gray-600">{tr(Object.values(show).some(Boolean) ? 'moreHint' : 'moreNone')}</p>
            {show.grandchildren && step('grandson')}
            {show.grandchildren && step('granddaughter')}
            {show.grandchildren && <p className="text-xs text-gray-600">{tr('grandchildrenHint')}</p>}
            {show.grandfather && step('grandfather', 1)}
            {show.grandmaFather && step('grandmaFather', 1)}
            {show.grandmaMother && step('grandmaMother', 1)}
            {show.siblings && step('brother')}
            {show.siblings && step('sister')}
            {show.half && step('halfBrother')}
            {show.half && step('halfSister')}
            {show.uterine && step('uterine')}
            {show.agnates && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="isl-agnate" className="block text-sm font-medium text-gray-700 mb-1">{tr('agnate')}</label>
                  <select id="isl-agnate" value={family.agnate} onChange={(ev) => set({ agnate: ev.target.value as Agnate })} className={inputClass}>
                    {AGNATES.map((a) => <option key={a} value={a}>{tr(`heirs.${a}.many`)}</option>)}
                  </select>
                  <p className="mt-1 text-xs text-gray-600">{tr('agnateHint')}</p>
                </div>
                <div className="flex items-center justify-between gap-3" role="group" aria-label={tr('agnateCount')} data-heir="agnates">
                  <span className="min-w-0 text-sm text-gray-800">{tr('agnateCount')}</span>
                  <div className="flex items-center flex-shrink-0">
                    <button type="button" className={stepClass} disabled={family.agnates <= 0} aria-label={`${tr('agnateCount')}: ${tr('less')}`} onClick={() => set({ agnates: family.agnates - 1 })}>−</button>
                    <output className="w-9 text-center font-semibold text-gray-900">{family.agnates}</output>
                    <button type="button" className={stepClass} disabled={family.agnates >= MAX_PEOPLE} aria-label={`${tr('agnateCount')}: ${tr('more')}`} onClick={() => set({ agnates: family.agnates + 1 })}>+</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-5 pt-4 border-t border-gray-100">
            {field('debts', tr('debts'), debts, setDebts)}
            {field('will', tr('will'), will, setWill, tr('willHint'))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {state !== 'ok' ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr(`states.${state}`)}</p>
          ) : (
            <>
              <div className="bg-emerald-50 rounded-lg p-5 border border-emerald-200">
                <div className="text-sm text-gray-700">{tr('main')}</div>
                <div className="text-3xl font-bold text-emerald-800">{money(e.net)}</div>
                {d.parts > 1 && <div className="text-sm text-gray-700 mt-1">{tr('parts', { n: d.parts })}</div>}
              </div>

              {block(tr('heirsTitle'), heirs, tr('codeNote'))}
              {notes.map((n) => <p key={n} className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm text-gray-800">{n}</p>)}
              {excluded.length > 0 && block(tr('excludedTitle'), excluded)}
              {property.length > 2 && block(tr('linesTitle'), property, e.cut ? tr('willCut', { sum: money(e.limit) }) : undefined)}
            </>
          )}
          <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{tr('warning')}</p>
        </div>
      </div>

      {state === 'ok' && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="islamic-inheritance" />
        </div>
      )}

      <NextSteps calculatorId="islamic-inheritance" />
      <PageGuide guide={islamicInheritanceGuide} />
      <LegalDisclaimer type="religious" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="islamic-inheritance" />
      <MethodologySection calculatorId="islamic-inheritance" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('islamic-inheritance')}
      />
      <EmbedWidget calculatorId="islamic-inheritance" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="islamic-inheritance" />
    </div>
  );
}
