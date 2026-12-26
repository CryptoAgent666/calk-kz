import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Square } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { RangeSlider } from '../ui/RangeSlider';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { brickGuide } from '../../data/guides/brick';
import {
  binder, BRICK_TYPES, FACING, FACING_TYPES, facingLayer, gluePerM3, HOUSE, houseAreas, MASONRY, masonryLayer, mortarPerM3,
  PARTITION_MM, perM2, perM3, RESERVE, SEISMIC_RATIO, unitFor, wallOption, WALLS,
  type BrickType, type FacingType, type Layer, type Masonry,
} from '../../data/brickMasonry';
import { NUMBER_LOCALE, formatFixed } from '../../utils/localeFormat';

type Mode = 'wall' | 'house';
const MODES: Mode[] = ['wall', 'house'];

const DEFAULT_MM: Record<Mode, Record<Masonry, number>> = {
  wall: { brick: 250, block: 190, gasBlock: 300 },
  house: { brick: HOUSE.outerMm, block: 390, gasBlock: 300 },
};
const DEFAULT_INNER_MM: Record<Masonry, number> = { brick: HOUSE.innerMm, block: 190, gasBlock: 300 };
const WALL_GRID: Record<Masonry, string> = { brick: 'grid-cols-4', block: 'grid-cols-3', gasBlock: 'grid-cols-4' };

const DEFAULT_FIELDS = {
  wallLength: '10', wallHeight: '3', wallOpenings: '0',
  length: String(HOUSE.length), width: String(HOUSE.width), floors: String(HOUSE.floors), height: String(HOUSE.height),
  openings: String(HOUSE.openings), gables: String(HOUSE.gables), inner: String(HOUSE.inner), partitions: String(HOUSE.partitions),
};
type FieldName = keyof typeof DEFAULT_FIELDS;

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-orange-500 focus:border-transparent';
const chip = (active: boolean) =>
  `px-1 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-orange-700 text-white border-orange-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const int = (n: number) => Math.round(n).toLocaleString(NUMBER_LOCALE);
const upTo = (n: number, digits: number) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
const tenge = (n: number) => `${int(n)}\u00A0₸`;

interface Group {
  key: 'wall' | 'outer' | 'inner' | 'partitions';
  mm: number;
  layer: Layer;
}

export default function BrickCalculator() {
  const { t } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`brick.${key}`, options) as string;

  const [mode, setMode] = useState<Mode>('wall');
  const [type, setType] = useState<BrickType>('single');
  const [wallMm, setWallMm] = useState(DEFAULT_MM);
  const [innerMm, setInnerMm] = useState(DEFAULT_INNER_MM);
  const [fields, setFields] = useState(DEFAULT_FIELDS);
  const [reserve, setReserve] = useState(RESERVE);
  const [facing, setFacing] = useState<FacingType | ''>('');
  const [prices, setPrices] = useState<Record<string, string>>({});

  const masonry = MASONRY[type];
  const mm = wallMm[mode][masonry];
  const unit = unitFor(type, mm);
  const glue = type === 'gasBlock';
  const value = (name: FieldName) => toNumber(fields[name]);

  // Цена вводится за изделие основной стены, у блоков другой ширины она пересчитывается по объёму
  const priceKey = `${type}-${unit.width}`;
  const priceText = prices[priceKey] ?? String(unit.price);
  const priceFor = (otherMm: number) => (toNumber(priceText) * unitFor(type, otherMm).width) / unit.width;
  const facingPriceText = facing ? prices[facing] ?? String(FACING[facing].price) : '';

  const groups: Group[] = [];
  let facingArea = 0;
  let floorArea = 0;
  if (mode === 'wall') {
    const area = Math.max(0, value('wallLength') * value('wallHeight') - value('wallOpenings'));
    groups.push({ key: 'wall', mm, layer: masonryLayer(type, mm, area, reserve) });
    facingArea = area;
  } else {
    const areas = houseAreas({
      length: value('length'), width: value('width'), floors: value('floors'), height: value('height'),
      openings: value('openings'), gables: value('gables'), inner: value('inner'), partitions: value('partitions'),
    }, mm, facing || undefined);
    groups.push({ key: 'outer', mm, layer: masonryLayer(type, mm, areas.outer, reserve) });
    groups.push({ key: 'inner', mm: innerMm[masonry], layer: masonryLayer(type, innerMm[masonry], areas.inner, reserve) });
    groups.push({ key: 'partitions', mm: PARTITION_MM[masonry], layer: masonryLayer(type, PARTITION_MM[masonry], areas.partitions, reserve) });
    facingArea = areas.facing;
    floorArea = areas.floorArea;
  }
  const facingWall = facing ? facingLayer(facing, facingArea, reserve) : null;

  const layers = [...groups.map((g) => g.layer), ...(facingWall ? [facingWall] : [])];
  const sum = (key: keyof Layer) => layers.reduce((total, layer) => total + layer[key], 0);
  const pieces = groups.reduce((total, g) => total + g.layer.pieces, 0);
  const area = groups.reduce((total, g) => total + g.layer.area, 0);
  const volume = groups.reduce((total, g) => total + g.layer.volume, 0);
  const mortar = sum('mortar');
  const mix = binder(mortar, sum('glue'));
  const cementKg = Math.round(mix.cementKg);
  const piecesPrice = groups.reduce((total, g) => total + g.layer.pieces * priceFor(g.mm), 0);
  const facingPrice = facingWall ? facingWall.pieces * toNumber(facingPriceText) : 0;
  const total = piecesPrice + facingPrice + mix.price;
  const ready = pieces > 0;

  const mainWall = groups[0].layer.area > 0;
  const bearing = mode === 'house' && masonry === 'brick';
  const tooHigh = bearing && mm > 120 && value('height') / (mm / 1000) > SEISMIC_RATIO + 1e-9;

  const sizeOf = (thickness: number) => {
    const u = unitFor(type, thickness);
    return `${u.length}×${u.width}×${u.height}`;
  };
  const thicknessLabel = (o: { mm: number; label?: string }) => (o.label ? tr(`thicknessLabels.${o.label}`) : tr('thicknessMm', { mm: o.mm }));

  const field = (name: FieldName, hint?: string) => (
    <div>
      <label htmlFor={`brick-${name}`} className="block text-sm font-medium text-gray-700 mb-1">{tr(name)}</label>
      <input id={`brick-${name}`} type="number" inputMode="decimal" min="0" step="any" value={fields[name]}
        onChange={(e) => setFields((prev) => ({ ...prev, [name]: e.target.value }))} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const priceField = (id: string, label: string, text: string, key: string, hint?: string) => (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={id} type="number" inputMode="numeric" min="0" step="any" value={text}
        onChange={(e) => setPrices((prev) => ({ ...prev, [key]: e.target.value }))} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const row = (label: string, text: string, hint?: string) => (
    <div className="bg-gray-50 rounded-lg p-3 flex justify-between items-center gap-3">
      <span className="min-w-0">
        <span className="block text-gray-800">{label}</span>
        {hint && <span className="block text-xs text-gray-600">{hint}</span>}
      </span>
      <span className="font-semibold text-gray-900 text-right">{text}</span>
    </div>
  );

  const glueText = tr('glueAmount', { kg: int(sum('glue')), bags: mix.glueBags });
  const exportRows = [
    ...groups.filter((g) => g.layer.pieces > 0).map((g) => ({
      label: `${tr(`groups.${g.key}`)} (${sizeOf(g.mm)})`, value: tr('pcs', { n: int(g.layer.pieces) }),
    })),
    ...(facingWall ? [{ label: tr('facingLine'), value: tr('pcs', { n: int(facingWall.pieces) }) }] : []),
    ...(glue ? [{ label: tr('glue'), value: glueText }] : []),
    ...(mortar > 0 ? [
      { label: tr('mortar'), value: `${formatFixed(mortar, 2)} м³` },
      { label: tr('cement'), value: `${int(cementKg)} кг` },
      { label: tr('sand'), value: `${int(mix.sandKg)} кг` },
    ] : []),
    { label: tr('estimatedCost'), value: tenge(total) },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-orange-600 to-red-700 rounded-lg flex items-center justify-center">
          <Square className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="brick" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div className="grid grid-cols-2 gap-2" role="group" aria-label={tr('modeLabel')}>
            {MODES.map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                className={`${chip(mode === m)} font-medium`}>
                {tr(`modes.${m}`)}
              </button>
            ))}
          </div>

          <div role="group" aria-labelledby="brick-type">
            <div id="brick-type" className="block text-sm font-medium text-gray-700 mb-2">{tr('brickType')}</div>
            <div className="space-y-2">
              {BRICK_TYPES.map((b) => {
                const own = wallMm[mode][MASONRY[b]];
                const u = unitFor(b, own);
                return (
                  <button key={b} type="button" aria-pressed={type === b} onClick={() => setType(b)}
                    className={`w-full p-3 rounded-lg border text-left text-sm ${type === b ? 'bg-orange-50 border-orange-500' : 'bg-white border-gray-300'}`}>
                    <span className="block font-medium text-gray-900">{tr(`types.${b}`)}</span>
                    <span className="block text-xs text-gray-600">{tr('specLine', { l: u.length, w: u.width, h: u.height, n: Math.round(perM3(b, own)) })}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div role="group" aria-labelledby="brick-thickness">
            <div id="brick-thickness" className="block text-sm font-medium text-gray-700 mb-2">{tr(mode === 'house' ? 'outerThickness' : 'thickness')}</div>
            <div className={`grid ${WALL_GRID[masonry]} gap-2`}>
              {WALLS[masonry].map((o) => (
                <button key={o.mm} type="button" aria-pressed={mm === o.mm} className={chip(mm === o.mm)}
                  onClick={() => setWallMm((prev) => ({ ...prev, [mode]: { ...prev[mode], [masonry]: o.mm } }))}>
                  {thicknessLabel(o)}
                </button>
              ))}
            </div>
            <div className="text-xs text-gray-600 mt-1">
              {tr('thicknessHint', { mm: wallOption(type, mm).mm, n: upTo(perM2(type, mm), perM2(type, mm) < 20 ? 1 : 0) })}
            </div>
          </div>

          {mode === 'wall' ? (
            <div className="grid grid-cols-2 gap-4 items-end">
              {field('wallLength')}
              {field('wallHeight')}
              <div className="col-span-2">{field('wallOpenings')}</div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 items-end">
                {field('length')}
                {field('width')}
                {field('floors')}
                {field('height')}
              </div>
              {field('openings', tr('openingsHint'))}
              <div className="grid grid-cols-2 gap-4 items-end">
                {field('inner')}
                <div>
                  <label htmlFor="brick-inner-mm" className="block text-sm font-medium text-gray-700 mb-1">{tr('innerThickness')}</label>
                  <select id="brick-inner-mm" value={innerMm[masonry]} className={inputClass}
                    onChange={(e) => setInnerMm((prev) => ({ ...prev, [masonry]: Number(e.target.value) }))}>
                    {WALLS[masonry].filter((o) => o.mm > PARTITION_MM[masonry]).map((o) => <option key={o.mm} value={o.mm}>{tr('thicknessMm', { mm: o.mm })}</option>)}
                  </select>
                </div>
              </div>
              {field('partitions', tr('partitionsHint', { mm: PARTITION_MM[masonry] }))}
              {field('gables', tr('gablesHint'))}
            </>
          )}

          {priceField('brick-price', tr('price'), priceText, priceKey, tr('priceHint', { size: `${unit.length}×${unit.width}×${unit.height}` }))}

          <div>
            <label htmlFor="brick-facing" className="block text-sm font-medium text-gray-700 mb-1">{tr('facing')}</label>
            <select id="brick-facing" value={facing} onChange={(e) => setFacing(e.target.value as FacingType | '')} className={inputClass}>
              <option value="">{tr('facingNone')}</option>
              {FACING_TYPES.map((f) => <option key={f} value={f}>{tr(`facingTypes.${f}`)}</option>)}
            </select>
          </div>
          {facing && priceField('brick-facing-price', tr('facingPrice'), facingPriceText, facing)}

          <RangeSlider label={tr('reserve')} value={reserve} onChange={setReserve} min={0} max={15} step={1} formatValue={(v) => `${v}%`} />
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!ready || !mainWall ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr('emptyNote')}</p>
          ) : (
            <>
              <div className="bg-gradient-to-r from-orange-50 to-red-50 rounded-lg p-5 border border-orange-200">
                <div className="text-sm text-gray-700">{tr(masonry === 'brick' ? 'brickCount' : 'blockCount')}</div>
                <div className="text-4xl font-bold text-orange-800">{int(pieces)}</div>
                <div className="text-xs text-gray-600 mt-1">
                  {tr('wallArea')}: {formatFixed(area, 1)} м² • {tr('volume')}: {formatFixed(volume, 1)} м³
                  {mode === 'house' && <> • {tr('floorArea')}: {upTo(floorArea, 1)} м²</>}
                </div>
              </div>

              <div className="space-y-2 text-sm">
                {mode === 'house' && groups.filter((g) => g.layer.pieces > 0).map((g) => (
                  <div key={g.key}>
                    {row(tr(`groups.${g.key}`), tr('pcs', { n: int(g.layer.pieces) }),
                      `${formatFixed(g.layer.area, 1)} м² • ${masonry === 'brick' ? tr('thicknessMm', { mm: g.mm }) : sizeOf(g.mm)}`)}
                  </div>
                ))}
                {row(tr(masonry === 'brick' ? 'bricks' : 'blocks'), tenge(piecesPrice))}
                {facingWall && row(tr('facingLine'), tr('pcs', { n: int(facingWall.pieces) }), `${formatFixed(facingWall.area, 1)} м² • ${tenge(facingPrice)}`)}
                {glue && row(tr('glue'), glueText, tr('glueRate', { kg: upTo(gluePerM3(type), 1) }))}
                {mortar > 0 && (
                  <>
                    {row(tr('mortar'), `${formatFixed(mortar, 2)} м³`, glue ? undefined : tr('mortarRate', { m3: upTo(mortarPerM3(type, mm), 2) }))}
                    {row(tr('cement'), `${int(cementKg)} кг`, tr('bags', { n: int(Math.ceil(cementKg / 50)) }))}
                    {row(tr('sand'), `${int(mix.sandKg)} кг`)}
                  </>
                )}
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="text-sm text-amber-900">{tr('estimatedCost')}</div>
                <div className="text-2xl font-bold text-amber-800">{tenge(total)}</div>
                <div className="text-xs text-amber-900 mt-1">{tr('costPerM2', { amount: tenge(total / area) })}</div>
              </div>

              {tooHigh && (
                <p className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-900">
                  {tr('seismicNote', { mm, max: upTo((mm / 1000) * SEISMIC_RATIO, 2) })}
                </p>
              )}
              {bearing && mm === 120 && (
                <p className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-900">{tr('thinNote')}</p>
              )}

              <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
                {tr('wallWeight', { t: formatFixed(sum('weight') / 1000, 1) })}
              </p>
            </>
          )}
        </div>
      </div>

      {ready && mainWall && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('title'),
              subtitle: `${tr(`modes.${mode}`)}: ${tr(`types.${type}`)}`,
              sections: [{ title: tr('resultsTitle'), data: exportRows }],
              footer: 'Calk.kz',
            }}
            filename="brick"
          />
        </div>
      )}

      <NextSteps calculatorId="brick" />
      <PageGuide guide={brickGuide} />
      <LegalDisclaimer type="construction" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="brick" />
      <MethodologySection calculatorId="brick" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('brick')}
      />
      <EmbedWidget calculatorId="brick" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="brick" />
    </div>
  );
}
