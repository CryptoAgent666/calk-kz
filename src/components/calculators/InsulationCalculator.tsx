import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Thermometer } from 'lucide-react';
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
import { insulationGuide } from '../../data/guides/insulation';
import {
  BASE_OPTIONS, BASES, baseR, citiesFor, cityById, CONSTRUCTIONS, DEFAULT_THICKNESS, defaultFinish, dewPoint, EXAMPLE, existingR,
  FUEL_HEAT, fuelPrice, FUELS, insulate, MATERIAL_OPTIONS, MATERIALS, roundUp, surfaceTemp, thicknessOptions,
  type BaseId, type Construction, type Fuel, type Material,
} from '../../data/insulationData';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-teal-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const upTo = (n: number, digits: number) => (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
const fixed = (n: number, digits: number) => n.toLocaleString(NUMBER_LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const tenge = (n: number) => `${upTo(n, 0)}\u00A0₸`;
/** Стене не хватает до нормы меньше 3 см — отдельный фасад ради них не делают */
const SMALL_GAP = 30;

export default function InsulationCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`insulation.${key}`, options) as string;
  const kk = i18n.language === 'kk';

  const [cityId, setCityId] = useState(EXAMPLE.city);
  const [construction, setConstruction] = useState<Construction>(EXAMPLE.construction);
  const [base, setBase] = useState<BaseId>(EXAMPLE.base);
  const [mm, setMm] = useState(EXAMPLE.mm);
  const [ownR, setOwnR] = useState('0.8');
  const [existing, setExisting] = useState('0');
  const [material, setMaterial] = useState<Material>(EXAMPLE.material);
  const [area, setArea] = useState(String(EXAMPLE.area));
  const [thickness, setThickness] = useState('norm');
  const [fuel, setFuel] = useState<Fuel>(EXAMPLE.fuel);
  // null — цена по умолчанию: она меняется вместе с материалом, городом и топливом
  const [ownPrice, setOwnPrice] = useState<string | null>(null);
  const [ownFinish, setOwnFinish] = useState<string | null>(null);
  const [ownFuelPrice, setOwnFuelPrice] = useState<string | null>(null);

  const changeMaterial = (next: Material) => {
    setMaterial(next);
    setOwnPrice(null);
    setOwnFinish(null);
    if (thickness !== 'norm' && !thicknessOptions(next).includes(Number(thickness))) setThickness('norm');
  };
  const changeBase = (next: BaseId) => {
    setBase(next);
    setMm(DEFAULT_THICKNESS[next] ?? 0);
  };
  const changeConstruction = (next: Construction) => {
    setConstruction(next);
    if (!BASE_OPTIONS[next].includes(base)) changeBase(BASE_OPTIONS[next][0]);
    changeMaterial(MATERIAL_OPTIONS[next].includes(material) ? material : MATERIAL_OPTIONS[next][0]);
  };

  const city = cityById(cityId);
  const areaValue = toNumber(area);
  const existingMm = toNumber(existing);
  const bareR = baseR(construction, base, mm, toNumber(ownR));
  const before = bareR + existingR(construction, existingMm);
  const price = ownPrice ?? String(MATERIALS[material].price);
  const finish = ownFinish ?? String(defaultFinish(construction, material));
  const unitPrice = ownFuelPrice ?? String(fuelPrice(fuel, cityId));
  const input = {
    city, construction, before, material, area: areaValue,
    price: toNumber(price), finish: toNumber(finish), heatCost: toNumber(unitPrice) / FUEL_HEAT[fuel],
  };
  const ready = areaValue > 0 && bareR > 0;
  const result = ready ? insulate({ ...input, thickness: thickness === 'norm' ? undefined : Number(thickness) }) : null;
  // Каркас и кровля без утеплителя — не вариант для жилья, сравнивать с ними расход тепла нет смысла
  const hasThickness = base !== 'own' && base !== 'bare';
  const comparable = base !== 'bare' || existingMm > 0;
  const withBridges = result && construction === 'wall' ? roundUp(insulate({ ...input, bridges: true }).exact, material) : 0;
  const rows = ready
    ? thicknessOptions(material).filter((x) => x <= 200 || construction !== 'wall').map((x) => ({ mm: x, r: insulate({ ...input, thickness: x }) }))
    : [];

  const years = (n: number) => {
    const rounded = n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
    return `${upTo(rounded, 1)}\u00A0${kk ? 'жыл' : pluralizeRu(rounded, 'год', 'года', 'лет')}`;
  };
  const payback = (cost: number, saving: number) => (saving > 0 && cost > 0 ? years(cost / saving) : '—');
  const amount = (units: number) => {
    const kind = MATERIALS[material].unit.kind;
    return tr(`units.${kind}`, { n: upTo(units, 0) });
  };

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`insulation-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`insulation-${id}`} type="number" inputMode="decimal" min="0" step="any" value={text}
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

  const total = result ? result.materialCost + result.finishCost : 0;
  const buyRows = result && result.thickness > 0 ? [
    { label: tr('volume'), value: `${upTo(result.volume, 2)}\u00A0м³` },
    { label: tr(`unitsLabel.${MATERIALS[material].unit.kind}`), value: amount(result.units) },
    { label: tr('materialCost'), value: tenge(result.materialCost) },
    ...(result.finishCost > 0 ? [
      { label: tr('finishCost'), value: tenge(result.finishCost) },
      { label: tr('total'), value: tenge(total) },
    ] : []),
  ] : [];
  const heatRows = result ? [
    ...(comparable ? [{ label: tr('lossBefore'), value: `${upTo(result.lossBefore, 0)}\u00A0${tr('kwh')}` }] : []),
    ...(result.thickness > 0 ? [{ label: tr('lossAfter'), value: `${upTo(result.lossAfter, 0)}\u00A0${tr('kwh')}` }] : []),
    ...(comparable && result.thickness > 0 ? [
      { label: tr('saving'), value: tenge(result.saving) },
      { label: tr('payback'), value: payback(result.materialCost, result.saving) },
      ...(result.finishCost > 0 ? [{ label: tr('paybackTotal'), value: payback(total, result.saving) }] : []),
    ] : []),
  ] : [];

  const exportData = {
    title: tr('heading'),
    subtitle: `${kk ? city.kk : city.ru} · ${tr(`constructions.${construction}`)} · ${tr(`materials.${material}`)}`,
    sections: result ? [
      { title: tr('resultsTitle'), data: [
        { label: tr('thickness'), value: `${result.thickness}\u00A0мм` },
        { label: tr('required'), value: fixed(result.required, 2) },
        { label: tr('before'), value: fixed(result.before, 2) },
        { label: tr('after'), value: fixed(result.after, 2) },
      ] },
      { title: tr('buyTitle'), data: buyRows },
      { title: tr('heatTitle'), data: heatRows },
    ] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-cyan-600 to-teal-700 rounded-lg flex items-center justify-center">
          <Thermometer className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="insulation" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div>
            <label htmlFor="insulation-city" className="block text-sm font-medium text-gray-700 mb-1">{tr('city')}</label>
            <select id="insulation-city" value={cityId} className={inputClass}
              onChange={(e) => { setCityId(e.target.value); setOwnFuelPrice(null); }}>
              {citiesFor(kk).map((c) => <option key={c.id} value={c.id}>{kk ? c.kk : c.ru}</option>)}
            </select>
          </div>

          <div role="group" aria-labelledby="insulation-construction">
            <div id="insulation-construction" className="block text-sm font-medium text-gray-700 mb-2">{tr('construction')}</div>
            <div className="grid grid-cols-2 gap-2">
              {CONSTRUCTIONS.map((c) => (
                <button key={c} type="button" aria-pressed={construction === c} onClick={() => changeConstruction(c)} className={chip(construction === c)}>
                  {tr(`constructions.${c}`)}
                </button>
              ))}
            </div>
          </div>

          {BASE_OPTIONS[construction].length > 1 && (
            <div>
              <label htmlFor="insulation-base" className="block text-sm font-medium text-gray-700 mb-1">{tr(`baseLabels.${construction}`)}</label>
              <select id="insulation-base" value={base} onChange={(e) => changeBase(e.target.value as BaseId)} className={inputClass}>
                {BASE_OPTIONS[construction].map((b) => <option key={b} value={b}>{tr(`bases.${b}`)}</option>)}
              </select>
            </div>
          )}
          {base === 'own' && field('own-r', tr('ownR'), ownR, setOwnR, tr('ownRHint'))}

          <div className={hasThickness ? 'grid grid-cols-2 gap-4 items-end' : ''}>
            {hasThickness && (
              <div>
                <label htmlFor="insulation-mm" className="block text-sm font-medium text-gray-700 mb-1">{tr(`baseThickness.${construction}`)}</label>
                <select id="insulation-mm" value={mm} onChange={(e) => setMm(Number(e.target.value))} className={inputClass}>
                  {BASES[base].thickness.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
            )}
            {field('area', tr('area'), area, setArea)}
          </div>
          {construction === 'wall' && <p className="!mt-1 text-xs text-gray-600">{tr('areaHintWall')}</p>}
          {field('existing', tr('existing'), existing, setExisting, tr('existingHint'))}

          <div role="group" aria-labelledby="insulation-material">
            <div id="insulation-material" className="block text-sm font-medium text-gray-700 mb-2">{tr('material')}</div>
            <div className="grid grid-cols-2 gap-2">
              {MATERIAL_OPTIONS[construction].map((m) => (
                <button key={m} type="button" aria-pressed={material === m} onClick={() => changeMaterial(m)} className={chip(material === m)}>
                  {tr(`materials.${m}`)}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-600">{tr(`materialHints.${material}`)}</p>
          </div>

          <div>
            <label htmlFor="insulation-thickness" className="block text-sm font-medium text-gray-700 mb-1">{tr('thicknessField')}</label>
            <select id="insulation-thickness" value={thickness} onChange={(e) => setThickness(e.target.value)} className={inputClass}>
              <option value="norm">{tr('thicknessNorm')}</option>
              {thicknessOptions(material).map((x) => <option key={x} value={x}>{`${x}\u00A0мм`}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4 items-end">
            {field('price', tr('price'), price, setOwnPrice)}
            {field('finish', tr('finish'), finish, setOwnFinish)}
          </div>
          <p className="!mt-1 text-xs text-gray-600">
            {tr(construction !== 'wall' ? 'finishHint' : material === 'woolLight' ? 'finishHintVent' : 'finishHintWall')}
          </p>

          <div>
            <div role="group" aria-labelledby="insulation-fuel">
              <div id="insulation-fuel" className="block text-sm font-medium text-gray-700 mb-2">{tr('fuel')}</div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {FUELS.map((x) => (
                  <button key={x} type="button" aria-pressed={fuel === x} onClick={() => { setFuel(x); setOwnFuelPrice(null); }} className={chip(fuel === x)}>
                    {tr(`fuels.${x}`)}
                  </button>
                ))}
              </div>
            </div>
            {field('fuel-price', tr(`fuelPrice.${fuel}`), unitPrice, setOwnFuelPrice, tr(fuel === 'gas' || fuel === 'central' ? 'fuelHintCity' : 'fuelHint'))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!result ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr('emptyNote')}</p>
          ) : (
            <>
              <div className="bg-gradient-to-r from-cyan-50 to-teal-50 rounded-lg p-5 border border-teal-200">
                {result.thickness > 0 ? (
                  <>
                    <div className="text-sm text-gray-700">{tr('thickness')}</div>
                    <div className="text-3xl font-bold text-teal-800">{`${result.thickness}\u00A0мм`}</div>
                    {thickness === 'norm' && (
                      <div className="text-sm text-gray-700 mt-1">{tr('exactNote', { mm: upTo(result.exact, 0) })}</div>
                    )}
                  </>
                ) : (
                  <div className="font-semibold text-teal-900">{tr('alreadyOk')}</div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {([['required', result.required], ['before', result.before], ['after', result.after]] as const).map(([key, value]) => (
                  <div key={key} className="bg-gray-50 rounded-lg p-3">
                    <div className="text-xs text-gray-700">{tr(key)}</div>
                    <div className="text-xl font-bold text-gray-900">{fixed(value, 2)}</div>
                  </div>
                ))}
              </div>
              <p className="!mt-1 text-xs text-gray-600">{tr('rNote')}</p>

              {!result.meetsNorm && (
                <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">
                  {tr('belowNorm', { mm: roundUp(result.exact, material) })}
                </p>
              )}
              {thickness === 'norm' && result.exact > 0 && result.exact < SMALL_GAP && (
                <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">{tr('smallGap')}</p>
              )}
              {thickness === 'norm' && result.exact >= SMALL_GAP && withBridges > 0 && (
                <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">{tr('bridgesNote', { mm: withBridges })}</p>
              )}

              {buyRows.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900">{tr('buyTitle')}</h3>
                  <div className="divide-y divide-gray-100 text-sm">
                    {buyRows.map((r, i) => row(r.label, r.value, i === buyRows.length - 1))}
                  </div>
                  <p className="mt-1 text-xs text-gray-600">{tr(result.layers > 1 ? 'buyNoteLayers' : 'buyNote', { n: result.layers })}</p>
                </div>
              )}

              {heatRows.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900">{tr('heatTitle')}</h3>
                  <div className="divide-y divide-gray-100 text-sm">
                    {heatRows.map((r) => row(r.label, r.value))}
                  </div>
                  <p className="mt-1 text-xs text-gray-600">
                    {comparable
                      ? tr(result.thickness > 0 ? 'surfaceNote' : 'surfaceNow', {
                        cold: fixed(Math.abs(city.cold), 0),
                        before: upTo(surfaceTemp(city, result.before), 0), after: upTo(surfaceTemp(city, result.after), 0), dew: upTo(dewPoint(city), 0),
                      })
                      : tr('noSaving')}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">{tr('compareTitle')}</h2>
          <p className="text-sm text-gray-700 mb-3">{tr('compareIntro', { norm: fixed(rows[0].r.required, 2) })}</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="py-2 text-left font-medium">{tr('columns.mm')}</th>
                <th scope="col" className="py-2 text-right font-medium">R</th>
                <th scope="col" className="py-2 text-right font-medium">{tr('columns.cost')}</th>
                {comparable && <th scope="col" className="py-2 text-right font-medium">{tr('columns.payback')}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ mm: x, r }) => (
                <tr key={x} className={`border-b border-gray-100 ${r.meetsNorm ? 'text-gray-900' : 'text-gray-600'}`}>
                  <th scope="row" className="py-2 text-left font-normal whitespace-nowrap">{`${x}\u00A0мм${r.meetsNorm ? '\u00A0✓' : ''}`}</th>
                  <td className="py-2 text-right whitespace-nowrap">{fixed(r.after, 2)}</td>
                  <td className="py-2 text-right whitespace-nowrap">{tenge(r.materialCost + r.finishCost)}</td>
                  {comparable && <td className="py-2 text-right whitespace-nowrap">{payback(r.materialCost + r.finishCost, r.saving)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-600">{tr('compareNote')}</p>
        </div>
      )}

      {result && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="insulation" />
        </div>
      )}

      <NextSteps calculatorId="insulation" />
      <PageGuide guide={insulationGuide} />
      <LegalDisclaimer type="construction" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="insulation" />
      <MethodologySection calculatorId="insulation" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('insulation')}
      />
      <EmbedWidget calculatorId="insulation" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="insulation" />
    </div>
  );
}
