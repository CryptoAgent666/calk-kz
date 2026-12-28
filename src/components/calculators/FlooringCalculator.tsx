import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Grid3x3, Plus, X } from 'lucide-react';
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
import { flooringGuide } from '../../data/guides/flooring';
import {
  estimate, EXAMPLE, GAP, JOINT, labourFor, layPlanks, layTiles, LIMITS, MATERIALS, orderFor, packArea, PRICE, rollCuts, SIZES,
  SPARE, TILE_JOINT, type Hard, type Laying, type Material, type Order, type Piece, type RollCut, type Room,
} from '../../data/flooringData';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';

type Mode = 'sides' | 'area';
interface RoomInput { id: number; length: string; width: string; area: string }

const MODES: Mode[] = ['sides', 'area'];
const WIDEST = [3, 3.5, 4, 5];
const MAX_ROOMS = 10;
const MAX_DRAWN = 900;

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-amber-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-amber-800 text-white border-amber-800' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const upTo = (n: number, digits: number) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
/** Размеры пишем без пробела между разрядами: 1380 × 191 */
const plain = (n: number) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 1, useGrouping: false });
const tenge = (n: number) => `${upTo(n, 0)}\u00A0₸`;
const metres = (n: number) => `${upTo(n, 2)}\u00A0м`;
const squares = (n: number) => `${upTo(n, 2)}\u00A0м²`;

/** Прямоугольники раскладки в сантиметрах: x — вдоль доски */
interface Shape { x: number; y: number; w: number; h: number; kind: 'whole' | 'cut' | 'reused' }
function shapesFor(room: Room, material: Material, piece: Piece, along: 'long' | 'short', joint: number, cut?: RollCut): Shape[] {
  const long = Math.max(room.length, room.width);
  const short = Math.min(room.length, room.width);
  const [L, W] = along === 'long' ? [long, short] : [short, long];
  const shapes: Shape[] = [];
  if (material === 'linoleum') {
    if (!cut || cut.strips < 2 || cut.strips > MAX_DRAWN) return []; // одно полотно рисовать незачем
    const across = cut.cut < long ? long : short;
    for (let i = 0; i < cut.strips; i += 1) {
      const y = i * cut.roll;
      shapes.push({ x: 0, y, w: cut.cut < long ? short : long, h: Math.min(cut.roll, across - y), kind: i % 2 ? 'cut' : 'whole' });
    }
    return shapes;
  }
  if (material === 'tile') {
    const lay = layTiles(L, W, piece, joint);
    if (!lay || lay.columns * lay.rows > MAX_DRAWN) return [];
    for (let r = 0; r < lay.rows; r += 1) {
      for (let c = 0; c < lay.columns; c += 1) {
        const lastC = lay.cutColumn > 0 && c === lay.columns - 1;
        const lastR = lay.cutRow > 0 && r === lay.rows - 1;
        shapes.push({
          x: c * (piece.length + joint), y: r * (piece.width + joint),
          w: lastC ? lay.cutColumn : piece.length, h: lastR ? lay.cutRow : piece.width, kind: lastC || lastR ? 'cut' : 'whole',
        });
      }
    }
    return shapes;
  }
  const lay = layPlanks(L, W, piece, JOINT[material]);
  if (!lay || lay.count > MAX_DRAWN) return [];
  let y = GAP;
  for (const row of lay.rows) {
    let x = GAP;
    for (const p of row.pieces) {
      shapes.push({ x, y, w: p.length, h: row.width, kind: !p.fresh ? 'reused' : p.length < piece.length - 0.001 ? 'cut' : 'whole' });
      x += p.length;
    }
    y += row.width;
  }
  return shapes;
}
const FILL = { whole: '#fde68a', cut: '#f59e0b', reused: '#a7f3d0' };

export default function FlooringCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`flooring.${key}`, options) as string;
  const kk = i18n.language === 'kk';

  const [material, setMaterial] = useState<Material>('laminate');
  const [mode, setMode] = useState<Mode>('sides');
  const [rooms, setRooms] = useState<RoomInput[]>([
    { id: 1, length: String(EXAMPLE.length), width: String(EXAMPLE.width), area: String(EXAMPLE.area) },
  ]);
  const [size, setSize] = useState<number | 'own'>(0);
  const [own, setOwn] = useState({ length: '', width: '', perPack: '' });
  const [laying, setLaying] = useState<Laying>('straight');
  const [along, setAlong] = useState<'long' | 'short'>('long');
  const [widest, setWidest] = useState(4);
  const [joint, setJoint] = useState(String(TILE_JOINT * 1000));
  const [doors, setDoors] = useState('1');
  // null — значение по умолчанию: оно меняется вместе с покрытием и укладкой
  const [ownPrice, setOwnPrice] = useState<string | null>(null);
  const [ownLabour, setOwnLabour] = useState<string | null>(null);
  const [extras, setExtras] = useState({ underlay: true, film: true });
  const [ownSkirting, setOwnSkirting] = useState<boolean | null>(null);
  const [drawn, setDrawn] = useState(1);

  const roll = material === 'linoleum';
  const tile = material === 'tile';
  const unit = tile ? 100 : 1000; // плитку пишут в сантиметрах, доску в миллиметрах
  const sizes = roll ? [] : SIZES[material];
  const piece: Piece = size === 'own'
    ? { length: toNumber(own.length) / unit, width: toNumber(own.width) / unit, perPack: Math.floor(toNumber(own.perPack)) }
    : sizes[size] ?? SIZES.laminate[0];
  const byArea = mode === 'area' && !roll;
  const layings: Laying[] = roll ? [] : tile ? ['straight', 'diagonal'] : ['straight', 'diagonal', 'herringbone'];
  const skirting = ownSkirting ?? !tile;
  const price = ownPrice ?? String(PRICE[material]);
  const labour = ownLabour ?? String(labourFor(material, laying));

  const chooseMaterial = (m: Material) => {
    setMaterial(m);
    setSize(0);
    setOwn({ length: '', width: '', perPack: '' });
    setLaying('straight');
    setOwnPrice(null);
    setOwnLabour(null);
    setOwnSkirting(null);
  };
  const chooseLaying = (l: Laying) => { setLaying(l); setOwnLabour(null); };
  const editRoom = (id: number, key: 'length' | 'width' | 'area', v: string) =>
    setRooms(rooms.map((r) => (r.id === id ? { ...r, [key]: v } : r)));
  const addRoom = () => setRooms([...rooms, { id: Math.max(...rooms.map((r) => r.id)) + 1, length: '', width: '', area: '' }]);

  const filled = rooms.filter((r) => (byArea ? toNumber(r.area) > 0 : toNumber(r.length) > 0 && toNumber(r.width) > 0));
  const sides: Room[] = filled.map((r) => ({ length: toNumber(r.length), width: toNumber(r.width) }));
  const order: Order = {
    ...orderFor(material, byArea ? filled.map((r) => toNumber(r.area)) : sides),
    laying, along, piece, price: toNumber(price), labour: toNumber(labour), widest, joint: toNumber(joint) / 1000,
    doors: toNumber(doors), ...extras, skirting,
  };
  const need = estimate(order);

  const count = (n: number, forms: [string, string, string], kkWord: string) => `${upTo(n, 0)}\u00A0${kk ? kkWord : pluralizeRu(n, ...forms)}`;
  const pieceText = (n: number) => (tile ? count(n, ['плитка', 'плитки', 'плиток'], 'плитка') : count(n, ['доска', 'доски', 'досок'], 'тақтай'));
  const packText = (n: number) => count(n, ['упаковка', 'упаковки', 'упаковок'], 'қаптама');
  const sizeText = (p: Piece) => `${plain(p.length * unit)}\u00A0×\u00A0${plain(p.width * unit)}`;
  const cutText = (c: RollCut) => `${c.strips > 1 ? `${c.strips}\u00A0×\u00A0(` : ''}${upTo(c.roll, 1)}\u00A0×\u00A0${upTo(c.cut, 2)}\u00A0м${c.strips > 1 ? ')' : ''}`;

  const used = need && !roll ? need.pieces * piece.length * piece.width : need?.bought ?? 0;
  const waste = need ? used - need.area : 0;
  const straight = laying === 'straight' && !byArea && !roll;
  const one = sides.length === 1 && straight && !tile ? layPlanks(
    along === 'long' ? Math.max(sides[0].length, sides[0].width) : Math.min(sides[0].length, sides[0].width),
    along === 'long' ? Math.min(sides[0].length, sides[0].width) : Math.max(sides[0].length, sides[0].width),
    piece, JOINT[material as 'laminate'],
  ) : null;
  const limit = !tile && !roll ? LIMITS[material as keyof typeof LIMITS] : null;
  // Лишняя упаковка появилась только из-за запаса: по раскладке хватает на одну меньше
  const fewer = need && !roll && laying !== 'herringbone' ? need.packs - 1 : 0;
  const tight = need !== null && fewer > 0 && fewer * piece.perPack >= need.pieces;
  const tooLong = limit !== null && !byArea && sides.some((r) => Math.max(r.length, r.width) > limit[0] || Math.min(r.length, r.width) > limit[1]);
  const canTurn = straight && (material !== 'tile' || piece.length !== piece.width) && sides.some((r) => r.length !== r.width);
  const other = need && canTurn ? estimate({ ...order, along: along === 'long' ? 'short' : 'long' }) : null;

  const rows = need ? [
    { label: tr('floorArea'), value: squares(need.area) },
    ...(roll
      ? need.cuts.map((c, i) => ({ label: need.cuts.length > 1 ? tr('cutRoom', { n: i + 1 }) : tr('cut'), value: cutText(c) }))
      : [
        { label: tr(tile ? 'tilesByLayout' : 'boardsByLayout'), value: upTo(need.pieces, 0) },
        ...(need.order > need.pieces ? [{ label: tr('spare', { percent: SPARE[material as Hard] }), value: upTo(need.order - need.pieces, 0) }] : []),
      ]),
    ...(waste > 0 ? [{ label: tr('waste'), value: `${squares(waste)} (${upTo((waste / need.area) * 100, 0)}%)` }] : []),
    ...(one ? [{ label: tr('rows'), value: upTo(one.rows.length, 0) }, { label: tr('lastRow'), value: `${upTo(one.lastRow * 100, 1)}\u00A0см` }] : []),
    ...(!roll && laying !== 'herringbone' ? [{ label: tr('left'), value: upTo(need.packs * piece.perPack - need.pieces, 0) }] : []),
  ] : [];
  const extraText = need ? need.extras.map((e) => ({ label: tr(`extras.${e.id}`, { n: upTo(e.count, 0) }), value: tenge(e.cost) })) : [];
  const costRows = need ? [
    ...(need.cover > 0 ? [{ label: tr(`materials.${material}`), value: tenge(need.cover) }] : []),
    ...extraText,
    { label: tr('materialsTotal'), value: tenge(need.materials), strong: true },
    ...(need.work > 0 ? [{ label: tr('work'), value: tenge(need.work) }, { label: tr('total'), value: tenge(need.materials + need.work), strong: true }] : []),
  ] : [];

  const compare = need ? MATERIALS.map((m) => {
    const e = m === material ? need : estimate(orderFor(m, byArea ? (m === 'linoleum' ? [] : order.rooms) : order.rooms, { doors: order.doors, widest }));
    return { id: m, e, needText: !e ? '—' : m === 'linoleum' ? squares(e.bought) : packText(e.packs) };
  }) : [];

  const shown = filled.find((r) => r.id === drawn) ?? filled[0];
  const shownRoom: Room | null = shown && !byArea ? { length: toNumber(shown.length), width: toNumber(shown.width) } : null;
  const shownCuts = roll && shownRoom ? rollCuts(shownRoom.length, shownRoom.width, widest) : [];
  const shapes = need && shownRoom && (straight || roll) ? shapesFor(shownRoom, material, piece, along, order.joint, shownCuts[0]) : [];
  // Комнату рисуем длинной стороной по горизонтали; доски поперёк — поворачиваем
  const turned = roll ? shownCuts.length > 0 && shownRoom !== null && shownCuts[0].cut < Math.max(shownRoom.length, shownRoom.width) : along === 'short';
  const cm = (n: number) => Math.round(n * 1000) / 10;
  const pathOf = (kind: Shape['kind']) => shapes.filter((s) => s.kind === kind)
    .map((s) => (turned ? { x: s.y, y: s.x, w: s.h, h: s.w } : s))
    .map((s) => `M${cm(s.x)} ${cm(s.y)}h${cm(s.w)}v${cm(s.h)}h${-cm(s.w)}z`).join('');
  const kinds = (['whole', 'cut', 'reused'] as const).filter((k) => shapes.some((s) => s.kind === k));
  const [viewW, viewH] = shownRoom
    ? [cm(Math.max(shownRoom.length, shownRoom.width)), cm(Math.min(shownRoom.length, shownRoom.width))] : [1, 1];

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`flooring-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`flooring-${id}`} type="number" inputMode="decimal" min="0" step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const group = (id: string, label: string, columns: string, children: React.ReactNode, hint?: string) => (
    <div role="group" aria-labelledby={`flooring-${id}`}>
      <div id={`flooring-${id}`} className="block text-sm font-medium text-gray-700 mb-2">{label}</div>
      <div className={`grid ${columns} gap-2`}>{children}</div>
      {hint && <p className="mt-2 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const choice = (key: string | number, active: boolean, onClick: () => void, label: string) => (
    <button key={key} type="button" aria-pressed={active} onClick={onClick} className={chip(active)}>{label}</button>
  );
  const line = (label: string, text: string, strong = false) => (
    <div key={label} className={`flex justify-between items-baseline gap-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
      <span className="min-w-0">{label}</span>
      <span className="text-right whitespace-nowrap">{text}</span>
    </div>
  );

  const headline = !need ? '' : roll ? squares(need.bought) : packText(need.packs);
  const exportData = {
    title: tr('heading'),
    subtitle: roll ? tr(`materials.${material}`) : `${tr(`materials.${material}`)}, ${sizeText(piece)}\u00A0${tr(tile ? 'cm' : 'mm')} · ${tr(`layings.${laying}`)}`,
    sections: need ? [
      { title: tr('resultsTitle'), data: [{ label: tr('buy'), value: headline }, ...rows] },
      { title: tr('costTitle'), data: costRows.map(({ label, value }) => ({ label, value })) },
    ] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-amber-600 to-yellow-700 rounded-lg flex items-center justify-center">
          <Grid3x3 className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="flooring" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          {group('material', tr('material'), 'grid-cols-2', MATERIALS.map((m) => choice(m, material === m, () => chooseMaterial(m), tr(`materials.${m}`))))}

          {!roll && group('mode', tr('mode'), 'grid-cols-2', MODES.map((m) => choice(m, mode === m, () => setMode(m), tr(`modes.${m}`))))}

          <div className="space-y-3">
            {rooms.map((r, i) => (
              <div key={r.id} className="flex items-end gap-2">
                <div className={`flex-1 min-w-0 grid gap-3 items-end ${byArea ? '' : 'grid-cols-2'}`}>
                  {byArea
                    ? field(`area-${r.id}`, rooms.length > 1 ? tr('areaOf', { n: i + 1 }) : tr('area'), r.area, (v) => editRoom(r.id, 'area', v))
                    : (
                      <>
                        {field(`length-${r.id}`, rooms.length > 1 ? tr('lengthOf', { n: i + 1 }) : tr('length'), r.length, (v) => editRoom(r.id, 'length', v))}
                        {field(`width-${r.id}`, rooms.length > 1 ? tr('widthOf', { n: i + 1 }) : tr('width'), r.width, (v) => editRoom(r.id, 'width', v))}
                      </>
                    )}
                </div>
                {rooms.length > 1 && (
                  <button type="button" onClick={() => setRooms(rooms.filter((x) => x.id !== r.id))} aria-label={tr('removeRoom', { n: i + 1 })}
                    className="flex-shrink-0 w-11 h-[50px] flex items-center justify-center rounded-lg border border-gray-300 text-gray-700">
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
            {rooms.length < MAX_ROOMS && (
              <button type="button" onClick={addRoom} className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-lg border border-gray-300 text-sm font-medium text-amber-800">
                <Plus className="w-4 h-4" aria-hidden="true" />{tr('addRoom')}
              </button>
            )}
            {byArea && <p className="text-xs text-gray-600">{tr('areaHint')}</p>}
          </div>

          {roll && group('widest', tr('widest'), 'grid-cols-4', WIDEST.map((w) => choice(w, widest === w, () => setWidest(w), metres(w))), tr('widestHint'))}

          {!roll && group('size', tr(tile ? 'sizeTile' : 'sizeBoard'), 'grid-cols-2', [
            ...sizes.map((p, i) => choice(i, size === i, () => setSize(i), sizeText(p))),
            choice('own', size === 'own', () => setSize('own'), tr('ownSize')),
          ], size === 'own' ? undefined : tr('packHint', { n: piece.perPack, area: squares(packArea(piece)) }))}
          {!roll && size === 'own' && (
            <div className="grid grid-cols-3 gap-3 items-end">
              {field('own-length', tr(tile ? 'ownLengthCm' : 'ownLengthMm'), own.length, (v) => setOwn({ ...own, length: v }))}
              {field('own-width', tr(tile ? 'ownWidthCm' : 'ownWidthMm'), own.width, (v) => setOwn({ ...own, width: v }))}
              {field('own-pack', tr('ownPack'), own.perPack, (v) => setOwn({ ...own, perPack: v }))}
            </div>
          )}

          {layings.length > 0 && group('laying', tr('laying'), layings.length === 3 ? 'grid-cols-3' : 'grid-cols-2',
            layings.map((l) => choice(l, laying === l, () => chooseLaying(l), tr(`layings.${l}`))),
            laying === 'herringbone' ? tr('herringboneHint') : undefined)}
          {canTurn && group('along', tr(tile ? 'alongTile' : 'alongBoard'), 'grid-cols-2',
            (['long', 'short'] as const).map((a) => choice(a, along === a, () => setAlong(a), tr(`alongs.${a}`))))}

          <div className="grid grid-cols-2 gap-4 items-end">
            {field('price', tr('price'), price, setOwnPrice)}
            {field('labour', tr('labour'), labour, setOwnLabour)}
          </div>
          <p className="!mt-1 text-xs text-gray-600">{tr('priceHint')}</p>

          <div className="grid grid-cols-2 gap-4 items-end">
            {field('doors', tr('doors'), doors, setDoors)}
            {tile && field('joint', tr('joint'), joint, setJoint)}
          </div>
          <div className="space-y-1">
            {([
              ...(material === 'laminate' || material === 'parquet' ? [
                ['underlay', extras.underlay, (v: boolean) => setExtras({ ...extras, underlay: v })],
                ['film', extras.film, (v: boolean) => setExtras({ ...extras, film: v })],
              ] : []),
              ['skirting', skirting, setOwnSkirting],
            ] as [string, boolean, (v: boolean) => void][]).map(([id, checked, set]) => (
              <label key={id} className="flex items-center gap-3 min-h-[44px] text-sm text-gray-800">
                <input type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)} className="w-5 h-5 flex-shrink-0 accent-amber-700" />
                {tr(`include.${id}`)}
              </label>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!need ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr('emptyNote')}</p>
          ) : (
            <>
              <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg p-5 border border-amber-200">
                <div className="text-sm text-gray-700">{tr(`materials.${material}`)}</div>
                <div id="flooring-answer" className="text-3xl font-bold text-amber-800">{headline}</div>
                <div className="text-sm text-gray-700 mt-1">
                  {roll ? tr(need.cuts.some((c) => c.strips > 1) ? 'withSeam' : 'withoutSeam') : tr('packed', { area: squares(need.bought), pieces: pieceText(need.packs * piece.perPack) })}
                </div>
              </div>

              <div className="divide-y divide-gray-100 text-sm">{rows.map((r) => line(r.label, r.value))}</div>

              {byArea && <p className="text-xs text-gray-600">{tr('areaNote')}</p>}
              {tight && need && (
                <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">
                  {tr(fewer * piece.perPack > need.pieces ? 'tight' : 'exact', { packs: packText(fewer), spare: pieceText(fewer * piece.perPack - need.pieces) })}
                </p>
              )}
              {other && (
                <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
                  {tr(along === 'long' ? 'otherShort' : 'otherLong', { pieces: pieceText(other.pieces), packs: packText(other.packs) })}
                </p>
              )}
              {one && one.lastRow < 0.05 && one.rows.length > 1 && (
                <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{tr('narrowRow')}</p>
              )}
              {tooLong && limit && (
                <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{tr('tooLong', { l: limit[0], w: limit[1] })}</p>
              )}

              <div>
                <h3 className="font-semibold text-gray-900">{tr('costTitle')}</h3>
                <div className="divide-y divide-gray-100 text-sm">{costRows.map((r) => line(r.label, r.value, 'strong' in r))}</div>
              </div>
            </>
          )}
        </div>
      </div>

      {shapes.length > 0 && shownRoom && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-3">{tr(roll ? 'schemeRoll' : 'scheme')}</h2>
          {filled.length > 1 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {filled.map((r) => choice(r.id, shown.id === r.id, () => setDrawn(r.id), tr('room', { n: rooms.findIndex((x) => x.id === r.id) + 1 })))}
            </div>
          )}
          <svg viewBox={`-2 -2 ${viewW + 4} ${viewH + 4}`} className="w-full max-h-[420px]" role="img"
            aria-label={tr('schemeLabel', { l: metres(viewW / 100), w: metres(viewH / 100) })}>
            <rect x="0" y="0" width={viewW} height={viewH} fill="#fff" stroke="#374151" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            {kinds.map((k) => <path key={k} d={pathOf(k)} fill={roll ? (k === 'whole' ? '#fde68a' : '#fcd34d') : FILL[k]} stroke="#92400e" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          </svg>
          {!roll && (
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-700">
              {kinds.map((k) => (
                <li key={k} className="flex items-center gap-1.5">
                  <span className="inline-block w-4 h-3 rounded-sm border border-amber-900" style={{ backgroundColor: FILL[k] }} aria-hidden="true" />
                  {tr(`legend.${k}`)}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-gray-600">{tr(roll ? 'schemeRollNote' : tile ? 'schemeTileNote' : 'schemeNote')}</p>
        </div>
      )}

      {shownCuts.length > 1 && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-3">{tr('cutsTitle')}</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="py-2 text-left font-medium">{tr('cutsColumns.cut')}</th>
                <th scope="col" className="py-2 text-right font-medium">{tr('cutsColumns.area')}</th>
                <th scope="col" className="py-2 pl-2 text-right font-medium">{tr('cutsColumns.cost')}</th>
              </tr>
            </thead>
            <tbody>
              {shownCuts.slice(0, 5).map((c, i) => (
                <tr key={`${c.roll}-${c.cut}`} className={`border-b border-gray-100 align-top ${i === 0 ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
                  <th scope="row" className="py-2 text-left font-[inherit]">
                    <span className="whitespace-nowrap">{cutText(c)}</span>
                    <span className="block text-xs font-normal text-gray-600">{tr(c.strips > 1 ? 'seams' : 'noSeam', { n: c.strips - 1 })}</span>
                  </th>
                  <td className="py-2 text-right whitespace-nowrap">{squares(c.area)}</td>
                  <td className="py-2 pl-2 text-right whitespace-nowrap">{toNumber(price) > 0 ? tenge(c.area * toNumber(price)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-600">{tr('cutsNote')}</p>
        </div>
      )}

      {compare.length > 0 && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-3">{tr('compareTitle')}</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="py-2 text-left font-medium">{tr('columns.cover')}</th>
                <th scope="col" className="py-2 text-right font-medium">{tr('columns.materials')}</th>
                <th scope="col" className="py-2 pl-2 text-right font-medium">{tr('columns.total')}</th>
              </tr>
            </thead>
            <tbody>
              {compare.map((c) => (
                <tr key={c.id} className={`border-b border-gray-100 align-top ${c.id === material ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
                  <th scope="row" className="py-2 text-left font-[inherit]">
                    {tr(`materials.${c.id}`)}
                    <span className="block text-xs font-normal text-gray-600">{c.needText}</span>
                  </th>
                  <td className="py-2 text-right whitespace-nowrap">{c.e ? tenge(c.e.materials) : '—'}</td>
                  <td className="py-2 pl-2 text-right whitespace-nowrap">{c.e ? tenge(c.e.materials + c.e.work) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-600">{tr('compareNote')}</p>
        </div>
      )}

      {need && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="flooring" />
        </div>
      )}

      <NextSteps calculatorId="flooring" />
      <PageGuide guide={flooringGuide} />
      <LegalDisclaimer type="construction" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="flooring" />
      <MethodologySection calculatorId="flooring" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('flooring')}
      />
      <EmbedWidget calculatorId="flooring" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="flooring" />
    </div>
  );
}
