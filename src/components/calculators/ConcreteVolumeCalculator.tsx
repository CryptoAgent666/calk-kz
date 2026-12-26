import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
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
import { concreteGuide } from '../../data/guides/concrete-volume';
import {
  CITY_IDS, columnVolume, concrete, defaultPrices, GRADE_IDS, GRADES, perBag, SAMPLE, SHAPES, slabVolume, stairsVolume,
  stripLength, stripVolume, type CementType, type City, type Grade, type Prices, type Shape,
} from '../../data/concreteData';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-slate-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-slate-700 text-white border-slate-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const upTo = (n: number, digits: number) => (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
const tenge = (n: number) => `${upTo(n, 0)}\u00A0₸`;
const cubes = (n: number) => `${upTo(n, n < 1 ? 3 : 2)}\u00A0м³`;
const tons = (kg: number) => (kg < 1000 ? `${upTo(kg, 0)}\u00A0кг` : `${upTo(kg / 1000, 1)}\u00A0т`);

/** Размеры по умолчанию: метры, а сечения и толщины — в сантиметрах */
const DIMS = {
  a: String(SAMPLE.a), b: String(SAMPLE.b), inner: String(SAMPLE.inner), width: String(SAMPLE.width), height: String(SAMPLE.height),
  slabA: '10', slabB: '10', slabT: '25', area: '50', areaT: '10',
  count: '12', size: '30', columnH: '1.5',
  steps: '10', rise: '17', tread: '30', stairW: '1.2', stairT: '15', own: '1',
};
type Dim = keyof typeof DIMS;
/** Заводы неохотно везут меньше: ниже этого объёма советуем спросить минимальный заказ */
const SMALL_ORDER = 3;
/** Цены у заводов расходятся сильнее, поэтому меньшую разницу не считаем выгодой */
const SAME_PRICE = 0.05;

export default function ConcreteVolumeCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const kk = i18n.language === 'kk';
  const tr = (key: string, options?: Record<string, unknown>) => t(`concrete.${key}`, options) as string;

  const [shape, setShape] = useState<Shape>(SAMPLE.shape);
  const [dims, setDims] = useState<Record<Dim, string>>(DIMS);
  const [round, setRound] = useState(true);
  const [grade, setGrade] = useState<Grade>(SAMPLE.grade);
  const [cementType, setCementType] = useState<CementType>('m400');
  const [city, setCity] = useState<City>(SAMPLE.city);
  // null — значение по умолчанию: запас зависит от формы, цены — от города, марки и цемента
  const [ownReserve, setOwnReserve] = useState<string | null>(null);
  const [ownPrices, setOwnPrices] = useState<Partial<Record<keyof Prices, string>>>({});

  const d = (key: Dim) => toNumber(dims[key]);
  const cm = (key: Dim) => d(key) / 100;
  const volume = {
    strip: () => stripVolume(d('a'), d('b'), d('inner'), cm('width'), cm('height')),
    slab: () => slabVolume(d('slabA') * d('slabB'), cm('slabT')),
    floor: () => slabVolume(d('area'), cm('areaT')),
    columns: () => columnVolume(d('count'), round, cm('size'), d('columnH')),
    stairs: () => stairsVolume(d('steps'), cm('rise'), cm('tread'), d('stairW'), cm('stairT')),
    own: () => d('own'),
  }[shape]();

  const reserve = ownReserve ?? (shape === 'own' ? '0' : String(SAMPLE.reserve));
  const base = defaultPrices(city, grade, cementType);
  const priceText = (key: keyof Prices) => ownPrices[key] ?? String(base[key]);
  const prices: Prices = {
    ready: toNumber(priceText('ready')), delivery: toNumber(priceText('delivery')), cementBag: toNumber(priceText('cementBag')),
    sandTon: toNumber(priceText('sandTon')), gravelTon: toNumber(priceText('gravelTon')),
  };
  const input = { volume, reserve: toNumber(reserve), grade, cementType, prices };
  const result = volume > 0 ? concrete(input) : null;
  const bag = perBag(grade, cementType);
  // Другие марки — по прайсу города; своя цена готового бетона относится только к выбранной марке
  const rows = result ? GRADE_IDS.map((g) => ({
    id: g,
    r: g === grade ? result : concrete({ ...input, grade: g, prices: { ...prices, ready: defaultPrices(city, g).ready } }),
  })) : [];

  const changeGrade = (next: Grade) => { setGrade(next); setOwnPrices((p) => ({ ...p, ready: undefined })); };
  const changeCity = (next: City) => { setCity(next); setOwnPrices((p) => ({ ...p, ready: undefined, delivery: undefined })); };
  const changeCement = (next: CementType) => { setCementType(next); setOwnPrices((p) => ({ ...p, cementBag: undefined })); };

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`concrete-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`concrete-${id}`} type="number" inputMode="decimal" min="0" step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const dim = (key: Dim, hint?: string) => field(key, tr(`dims.${key}`), dims[key], (v) => setDims((x) => ({ ...x, [key]: v })), hint);
  const priceField = (key: keyof Prices) => field(`price-${key}`, tr(`prices.${key}`), priceText(key), (v) => setOwnPrices((x) => ({ ...x, [key]: v })));
  const chips = <T extends string>(id: string, label: string, options: readonly T[], value: T, set: (v: T) => void, name: (v: T) => string, grid: string) => (
    <div role="group" aria-labelledby={`concrete-${id}`}>
      <div id={`concrete-${id}`} className="block text-sm font-medium text-gray-700 mb-2">{label}</div>
      <div className={`grid gap-2 ${grid}`}>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => set(o)} className={chip(value === o)}>{name(o)}</button>
        ))}
      </div>
    </div>
  );
  const row = (label: string, text: string, strong = false) => (
    <div key={label} className={`flex justify-between items-baseline gap-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
      <span className="min-w-0">{label}</span>
      <span className="text-right whitespace-nowrap">{text}</span>
    </div>
  );

  const mark = `${GRADES[grade].mark} (${GRADES[grade].cls})`;
  const readyRows = result ? [
    { label: tr('readyConcrete', { mark: GRADES[grade].mark }), value: tenge(result.order * prices.ready) },
    { label: tr('readyDelivery'), value: tenge(result.order * prices.delivery) },
    { label: tr('total'), value: tenge(result.readyCost) },
  ] : [];
  const ownRows = result ? [
    { label: tr('cement', { type: tr(`cements.${cementType}`) }), value: `${upTo(result.bags, 0)}\u00A0${kk ? 'қап' : pluralizeRu(result.bags, 'мешок', 'мешка', 'мешков')} (${upTo(result.cement, 0)}\u00A0кг)` },
    { label: tr('sand'), value: `${tons(result.sand)} (${upTo(result.sandM3, 1)}\u00A0м³)` },
    { label: tr('gravel'), value: `${tons(result.gravel)} (${upTo(result.gravelM3, 1)}\u00A0м³)` },
    { label: tr('water'), value: `${upTo(result.water, 0)}\u00A0л` },
    { label: tr('total'), value: tenge(result.ownCost) },
  ] : [];
  const gap = result ? Math.round(result.ownCost) - Math.round(result.readyCost) : 0;
  const same = !!result && Math.abs(gap) < result.readyCost * SAME_PRICE;
  const batches = result ? `${upTo(result.batches, 0)}\u00A0${kk ? 'рет' : pluralizeRu(result.batches, 'замес', 'замеса', 'замесов')}` : '';

  const orderLabel = input.reserve > 0 ? tr('order', { reserve: upTo(input.reserve, 1) }) : tr('orderPlain');

  const exportData = {
    title: tr('heading'),
    subtitle: `${tr(`shapes.${shape}`)} · ${mark}`,
    sections: result ? [
      { title: tr('resultsTitle'), data: [
        { label: tr('volume'), value: cubes(volume) },
        { label: orderLabel, value: cubes(result.order) },
        { label: tr('weight'), value: tons(result.weight) },
      ] },
      { title: tr('readyTitle'), data: readyRows },
      { title: tr('ownTitle'), data: ownRows },
    ] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-gray-600 to-slate-700 rounded-lg flex items-center justify-center">
          <Package className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="concrete-volume" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          {chips('shape', tr('shape'), SHAPES, shape, setShape, (s) => tr(`shapes.${s}`), 'grid-cols-2')}

          {shape === 'strip' && (
            <>
              <div className="grid grid-cols-2 gap-4 items-end">{dim('a')}{dim('b')}</div>
              <div className="grid grid-cols-2 gap-4 items-end">{dim('width')}{dim('height')}</div>
              {dim('inner', tr('innerHint'))}
            </>
          )}
          {shape === 'slab' && (
            <>
              <div className="grid grid-cols-2 gap-4 items-end">{dim('slabA')}{dim('slabB')}</div>
              {dim('slabT')}
            </>
          )}
          {shape === 'floor' && (
            <>
              <div className="grid grid-cols-2 gap-4 items-end">{dim('area')}{dim('areaT')}</div>
              <p className="!mt-1 text-xs text-gray-600">{tr('floorHint')}</p>
            </>
          )}
          {shape === 'columns' && (
            <>
              {chips('section', tr('section'), ['round', 'square'] as const, round ? 'round' : 'square', (v) => setRound(v === 'round'), (v) => tr(`sections.${v}`), 'grid-cols-2')}
              <div className="grid grid-cols-2 gap-4 items-end">
                {dim('count')}
                {field('size', tr(round ? 'dims.sizeRound' : 'dims.sizeSquare'), dims.size, (v) => setDims((x) => ({ ...x, size: v })))}
              </div>
              {dim('columnH')}
            </>
          )}
          {shape === 'stairs' && (
            <>
              <div className="grid grid-cols-2 gap-4 items-end">{dim('steps')}{dim('stairW')}{dim('rise')}{dim('tread')}</div>
              {dim('stairT', tr('stairHint'))}
            </>
          )}
          {shape === 'own' && dim('own', tr('ownHint'))}

          <div>
            {chips('grade', tr('grade'), GRADE_IDS, grade, changeGrade, (g) => GRADES[g].mark, 'grid-cols-4')}
            <p className="mt-2 text-xs text-gray-600">{`${GRADES[grade].cls}. ${tr(`gradeHints.${grade}`)}`}</p>
          </div>

          {field('reserve', tr('reserve'), reserve, setOwnReserve, tr('reserveHint'))}
          {chips('cement-type', tr('cementType'), ['m400', 'm500'] as const, cementType, changeCement, (c) => tr(`cements.${c}`), 'grid-cols-2')}
          <div>
            {chips('city', tr('city'), CITY_IDS, city, changeCity, (c) => tr(`cities.${c}`), 'grid-cols-2')}
            <p className="mt-2 text-xs text-gray-600">{tr('cityHint')}</p>
          </div>

          <details className="border border-gray-200 rounded-lg">
            <summary className="cursor-pointer px-4 py-3 min-h-[44px] text-sm font-medium text-gray-900">{tr('pricesTitle')}</summary>
            <div className="px-4 pb-4 space-y-4">
              <div className="grid grid-cols-2 gap-4 items-end">{priceField('ready')}{priceField('delivery')}{priceField('sandTon')}{priceField('gravelTon')}</div>
              {priceField('cementBag')}
            </div>
          </details>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!result ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr('emptyNote')}</p>
          ) : (
            <>
              <div className="bg-gradient-to-r from-slate-50 to-gray-100 rounded-lg p-5 border border-slate-300">
                <div className="text-sm text-gray-700">{orderLabel}</div>
                <div className="text-3xl font-bold text-slate-800">{cubes(result.order)}</div>
                <div className="text-sm text-gray-700 mt-1">{tr('orderNote', { volume: cubes(volume), weight: tons(result.weight) })}</div>
                {shape === 'strip' && (
                  <div className="text-sm text-gray-700">{tr('stripNote', { length: upTo(stripLength(d('a'), d('b'), d('inner'), cm('width')), 2) })}</div>
                )}
              </div>

              <div>
                <h3 className="font-semibold text-gray-900">{tr('readyTitle')}</h3>
                <div className="divide-y divide-gray-100 text-sm">{readyRows.map((r, i) => row(r.label, r.value, i === readyRows.length - 1))}</div>
                {result.order < SMALL_ORDER && <p className="mt-1 text-xs text-gray-600">{tr('smallOrder')}</p>}
              </div>

              <div>
                <h3 className="font-semibold text-gray-900">{tr('ownTitle')}</h3>
                <div className="divide-y divide-gray-100 text-sm">{ownRows.map((r, i) => row(r.label, r.value, i === ownRows.length - 1))}</div>
                <p className="mt-1 text-xs text-gray-600">
                  {tr('bucketNote', { sand: upTo(bag.sand, 1), gravel: upTo(bag.gravel, 1), water: upTo(bag.water, 0), out: upTo(bag.volume * 1000, 0) })}
                </p>
              </div>

              <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
                {tr(same ? 'samePrice' : gap > 0 ? 'readyCheaper' : 'ownCheaper', { gap: tenge(Math.abs(gap)), batches })}
              </p>
              <p className="text-xs text-gray-600">{tr('costNote')}</p>
            </>
          )}
        </div>
      </div>

      {rows.length > 0 && result && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">{tr('compareTitle', { volume: cubes(result.order) })}</h2>
          <p className="text-sm text-gray-700 mb-3">{tr('compareIntro')}</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="py-2 text-left font-medium">{tr('columns.grade')}</th>
                <th scope="col" className="py-2 text-right font-medium">{tr('columns.bags')}</th>
                <th scope="col" className="py-2 text-right font-medium">{tr('columns.ready')}</th>
                <th scope="col" className="py-2 text-right font-medium">{tr('columns.own')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, r }) => (
                <tr key={id} className={`border-b border-gray-100 ${id === grade ? 'bg-slate-100 font-semibold text-gray-900' : 'text-gray-800'}`}>
                  <th scope="row" className="py-2 pl-1 text-left font-normal whitespace-nowrap">{GRADES[id].mark}</th>
                  <td className="py-2 text-right whitespace-nowrap">{upTo(r.bags, 0)}</td>
                  <td className="py-2 text-right whitespace-nowrap">{upTo(r.readyCost, 0)}</td>
                  <td className="py-2 pr-1 text-right whitespace-nowrap">{upTo(r.ownCost, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {result && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="concrete" />
        </div>
      )}

      <NextSteps calculatorId="concrete-volume" />
      <PageGuide guide={concreteGuide} />
      <LegalDisclaimer type="construction" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="concrete-volume" />
      <MethodologySection calculatorId="concrete-volume" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('concrete-volume')}
      />
      <EmbedWidget calculatorId="concrete-volume" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="concrete-volume" />
    </div>
  );
}
