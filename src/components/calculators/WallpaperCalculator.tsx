import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layers } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { wallpaperGuide } from '../../data/guides/wallpaper';
import {
  EXAMPLE, GLUE, gluePacks, LABOUR, PATTERNS, perimeterFromFloor, ROLL_IDS, ROLLS, ROOM_MODES, wallpaperFor,
  type Pattern, type Roll, type RollId, type RoomMode,
} from '../../data/wallpaperData';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';

type RollChoice = RollId | 'own';

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-purple-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-purple-700 text-white border-purple-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const upTo = (n: number, digits: number) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
const tenge = (n: number) => `${upTo(n, 0)}\u00A0₸`;
const metres = (n: number) => `${upTo(n, 2)}\u00A0м`;

export default function WallpaperCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`wallpaper.${key}`, options) as string;
  const kk = i18n.language === 'kk';

  const [mode, setMode] = useState<RoomMode>('sides');
  const [length, setLength] = useState(String(EXAMPLE.length));
  const [width, setWidth] = useState(String(EXAMPLE.width));
  const [perimeter, setPerimeter] = useState('17');
  const [floor, setFloor] = useState(String(EXAMPLE.floor));
  const [walls, setWalls] = useState('46');
  const [height, setHeight] = useState(String(EXAMPLE.height));
  const [skip, setSkip] = useState('0');
  const [choice, setChoice] = useState<RollChoice>('wide');
  const [ownWidth, setOwnWidth] = useState('0.7');
  const [ownLength, setOwnLength] = useState('10.05');
  const [pattern, setPattern] = useState<Pattern>('none');
  const [repeat, setRepeat] = useState(String(EXAMPLE.repeat * 100));
  // null — цена по умолчанию: она меняется вместе с рулоном
  const [ownPrice, setOwnPrice] = useState<string | null>(null);
  const [labour, setLabour] = useState(String(LABOUR));

  const h = toNumber(height);
  const around = {
    sides: 2 * (toNumber(length) + toNumber(width)),
    perimeter: toNumber(perimeter),
    floor: toNumber(floor) > 0 ? perimeterFromFloor(toNumber(floor)) : 0,
    walls: h > 0 ? toNumber(walls) / h : 0,
  }[mode];
  // В режиме «Площадь стен» человек уже ввёл то, что оклеивает
  const line = Math.max(0, around - (mode === 'walls' ? 0 : toNumber(skip)));
  const area = line * h;

  const roll: Roll = choice === 'own' ? { width: toNumber(ownWidth), length: toNumber(ownLength) } : ROLLS[choice];
  const price = ownPrice ?? (choice === 'own' ? '' : String(ROLLS[choice].price));
  const repeatM = toNumber(repeat) / 100;
  const need = wallpaperFor(line, h, roll, pattern, repeatM);
  const tooLong = !need && line > 0 && h > 0 && roll.width > 0;

  const rollsText = (n: number) => `${upTo(n, 0)}\u00A0${kk ? tr('rollUnit') : pluralizeRu(n, 'рулон', 'рулона', 'рулонов')}`;
  const rollName = (r: Roll) => `${upTo(r.width, 2)}\u00A0×\u00A0${upTo(r.length, 2)}\u00A0м`;

  const packs = gluePacks(area);
  const paper = need ? need.rolls * toNumber(price) : 0;
  const glueCost = packs * GLUE.price;
  const work = area * toNumber(labour);

  const cutRows = need ? [
    { label: tr('wallLine'), value: metres(line) },
    { label: tr('wallArea'), value: `${upTo(area, 1)}\u00A0м²` },
    { label: tr('strips'), value: upTo(need.strips, 0) },
    { label: tr('stripLength'), value: metres(need.strip) },
    ...(need.pitch > need.strip + 0.001 ? [{ label: tr('pitch'), value: metres(need.pitch) }] : []),
    { label: tr('perRoll'), value: need.share < 1 && need.most > 1 ? `${need.most - 1}–${need.most}` : upTo(need.most, 0) },
    { label: tr('spare'), value: upTo(need.spare, 0) },
  ] : [];
  const costRows = need ? [
    ...(paper > 0 ? [{ label: tr('paper'), value: tenge(paper) }] : []),
    { label: tr('glue', { n: packs }), value: tenge(glueCost) },
    ...(work > 0 ? [{ label: tr('work'), value: tenge(work) }] : []),
    ...(paper > 0 ? [{ label: tr('total'), value: tenge(paper + glueCost + work) }] : []),
  ] : [];

  const compare = need ? [
    ...ROLL_IDS.map((id) => ({
      id: id as RollChoice, name: rollName(ROLLS[id]), kind: tr(`kinds.${id}`), price: id === choice ? toNumber(price) : ROLLS[id].price, r: wallpaperFor(line, h, ROLLS[id], pattern, repeatM),
    })),
    ...(choice === 'own' ? [{ id: choice, name: rollName(roll), kind: tr('kinds.own'), price: toNumber(price), r: need }] : []),
  ] : [];

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`wallpaper-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`wallpaper-${id}`} type="number" inputMode="decimal" min="0" step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const row = (label: string, text: string, strong = false) => (
    <div key={label} className={`flex justify-between items-baseline gap-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
      <span className="min-w-0">{label}</span>
      <span className="text-right whitespace-nowrap">{text}</span>
    </div>
  );

  const exportData = {
    title: tr('heading'),
    subtitle: `${rollName(roll)} · ${tr(`patterns.${pattern}`)}${pattern === 'none' ? '' : ` ${upTo(toNumber(repeat), 1)}\u00A0см`}`,
    sections: need ? [
      { title: tr('resultsTitle'), data: [{ label: tr('rolls'), value: rollsText(need.rolls) }, ...cutRows] },
      { title: tr('costTitle'), data: costRows },
    ] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-purple-600 to-fuchsia-700 rounded-lg flex items-center justify-center">
          <Layers className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="wallpaper" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div role="group" aria-labelledby="wallpaper-mode">
            <div id="wallpaper-mode" className="block text-sm font-medium text-gray-700 mb-2">{tr('mode')}</div>
            <div className="grid grid-cols-2 gap-2">
              {ROOM_MODES.map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={chip(mode === m)}>
                  {tr(`modes.${m}`)}
                </button>
              ))}
            </div>
          </div>

          {mode === 'sides' && (
            <div className="grid grid-cols-2 gap-4 items-end">
              {field('length', tr('length'), length, setLength)}
              {field('width', tr('width'), width, setWidth)}
            </div>
          )}
          {mode === 'perimeter' && field('perimeter', tr('perimeter'), perimeter, setPerimeter, tr('perimeterHint'))}
          {mode === 'floor' && field('floor', tr('floor'), floor, setFloor, tr('floorHint'))}
          {mode === 'walls' && field('walls', tr('walls'), walls, setWalls, tr('wallsHint'))}

          <div className={mode === 'walls' ? '' : 'grid grid-cols-2 gap-4 items-end'}>
            {field('height', tr('height'), height, setHeight)}
            {mode !== 'walls' && field('skip', tr('skip'), skip, setSkip)}
          </div>
          {mode !== 'walls' && <p className="!mt-1 text-xs text-gray-600">{tr('skipHint')}</p>}

          <div role="group" aria-labelledby="wallpaper-roll">
            <div id="wallpaper-roll" className="block text-sm font-medium text-gray-700 mb-2">{tr('roll')}</div>
            <div className="grid grid-cols-2 gap-2">
              {([...ROLL_IDS, 'own'] as RollChoice[]).map((id) => (
                <button key={id} type="button" aria-pressed={choice === id} onClick={() => { setChoice(id); setOwnPrice(null); }} className={chip(choice === id)}>
                  {id === 'own' ? tr('ownRoll') : rollName(ROLLS[id])}
                </button>
              ))}
            </div>
            {choice !== 'own' && <p className="mt-2 text-xs text-gray-600">{tr(`rollHints.${choice}`)}</p>}
          </div>
          {choice === 'own' && (
            <div className="grid grid-cols-2 gap-4 items-end">
              {field('own-width', tr('ownWidth'), ownWidth, setOwnWidth)}
              {field('own-length', tr('ownLength'), ownLength, setOwnLength)}
            </div>
          )}

          <div role="group" aria-labelledby="wallpaper-pattern">
            <div id="wallpaper-pattern" className="block text-sm font-medium text-gray-700 mb-2">{tr('pattern')}</div>
            <div className="grid grid-cols-3 gap-2">
              {PATTERNS.map((p) => (
                <button key={p} type="button" aria-pressed={pattern === p} onClick={() => setPattern(p)} className={chip(pattern === p)}>
                  {tr(`patterns.${p}`)}
                </button>
              ))}
            </div>
          </div>
          {pattern !== 'none' && field('repeat', tr('repeat'), repeat, setRepeat, tr(pattern === 'offset' ? 'repeatHintOffset' : 'repeatHint'))}

          <div className="grid grid-cols-2 gap-4 items-end">
            {field('price', tr('price'), price, setOwnPrice)}
            {field('labour', tr('labour'), labour, setLabour)}
          </div>
          <p className="!mt-1 text-xs text-gray-600">{tr('priceHint')}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!need ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr(tooLong ? 'tooLong' : 'emptyNote')}</p>
          ) : (
            <>
              <div className="bg-gradient-to-r from-purple-50 to-fuchsia-50 rounded-lg p-5 border border-purple-200">
                <div className="text-sm text-gray-700">{tr('rolls')}</div>
                <div className="text-3xl font-bold text-purple-800">{rollsText(need.rolls)}</div>
                <div className="text-sm text-gray-700 mt-1">{tr('withSpare', { rolls: rollsText(need.rolls + 1) })}</div>
              </div>

              <div className="divide-y divide-gray-100 text-sm">
                {cutRows.map((r) => row(r.label, r.value))}
              </div>
              {pattern === 'none' && need.tail >= 0.4 && (
                <p className="!mt-1 text-xs text-gray-600">{tr('tailNote', { m: metres(need.tail) })}</p>
              )}

              {need.share < 1 && (
                <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
                  {tr('shareNote', { most: need.most, percent: upTo(Math.max(1, (1 - need.share) * 100), 0) })}
                </p>
              )}
              {need.spare === 0 && need.share === 1 && (
                <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{tr('tightNote')}</p>
              )}

              <div>
                <h3 className="font-semibold text-gray-900">{tr('costTitle')}</h3>
                <div className="divide-y divide-gray-100 text-sm">
                  {costRows.map((r, i) => row(r.label, r.value, paper > 0 && i === costRows.length - 1))}
                </div>
                <p className="mt-1 text-xs text-gray-600">{tr('glueNote', { grams: GLUE.grams, area: GLUE.area })}</p>
              </div>
            </>
          )}
        </div>
      </div>

      {compare.length > 0 && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-3">{tr('compareTitle')}</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="py-2 text-left font-medium">{tr('columns.roll')}</th>
                <th scope="col" className="py-2 text-right font-medium">{tr('columns.strips')}</th>
                <th scope="col" className="py-2 pl-2 text-right font-medium">{tr('columns.rolls')}</th>
                <th scope="col" className="py-2 pl-2 text-right font-medium">{tr('columns.cost')}</th>
              </tr>
            </thead>
            <tbody>
              {compare.map((c) => (
                <tr key={c.id} className={`border-b border-gray-100 align-top ${c.id === choice ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
                  <th scope="row" className="py-2 text-left font-[inherit]">
                    <span className="whitespace-nowrap">{c.name}</span>
                    <span className="block text-xs font-normal text-gray-600">{c.kind}</span>
                  </th>
                  <td className="py-2 text-right whitespace-nowrap">{c.r ? upTo(c.r.strips, 0) : '—'}</td>
                  <td className="py-2 text-right whitespace-nowrap">{c.r ? upTo(c.r.rolls, 0) : '—'}</td>
                  <td className="py-2 pl-2 text-right whitespace-nowrap">{c.r && c.price > 0 ? tenge(c.r.rolls * c.price) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-600">{tr('compareNote')}</p>
        </div>
      )}

      {need && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="wallpaper" />
        </div>
      )}

      <NextSteps calculatorId="wallpaper" />
      <PageGuide guide={wallpaperGuide} />
      <LegalDisclaimer type="construction" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="wallpaper" />
      <MethodologySection calculatorId="wallpaper" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('wallpaper')}
      />
      <EmbedWidget calculatorId="wallpaper" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="wallpaper" />
    </div>
  );
}
