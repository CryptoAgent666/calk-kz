import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Calculator, CheckCircle2, Home, Info, Layers, MapPin, Ruler, TrendingUp } from 'lucide-react';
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
import { apartmentValuationGuide } from '../../data/guides/apartment-valuation';
import {
  EXAMPLE_ANALOGUES, EXAMPLE_FLAT, HOUSING_CITIES, estimateByAnalogues, estimateFlat, findCity, formatTenge,
  type Ceiling, type FloorShift, type Material, type Repair, type Zone,
} from '../../data/housingPrices';
import { formatFixed, toUiLang } from '../../utils/localeFormat';

type Mode = 'city' | 'analogues';
const ZONES: Zone[] = ['center', 'middle', 'outskirts'];
const MATERIALS: Material[] = ['panel', 'brick', 'monolith'];
const CEILINGS: Ceiling[] = ['low', 'mid', 'high'];
const REPAIRS: Repair[] = ['rough', 'old', 'normal', 'fresh'];
const FLOOR_SHIFTS: FloorShift[] = ['same', 'first', 'top'];
const MLN = 1000000;

const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(/\s/g, '').replace(',', '.')) || 0);
const toInt = (v: string, min: number) => Math.max(min, parseInt(v, 10) || min);
const pct = (share: number) => `${share > 0 ? '+' : ''}${formatFixed(share * 100, 0).replace('-', '−')}%`;

const inputClass = 'w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent';
const labelClass = 'block text-sm font-medium text-gray-700 mb-2';

export default function ApartmentValuationCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, opts?: Record<string, unknown>) => t(`apartment-valuation.${key}`, opts) as string;

  const [mode, setMode] = useState<Mode>('city');
  const [cityId, setCityId] = useState<string>(EXAMPLE_FLAT.cityId);
  const [districtId, setDistrictId] = useState<string>(EXAMPLE_FLAT.districtId ?? '');
  const [zone, setZone] = useState<Zone>('middle');
  const [area, setArea] = useState<string>(String(EXAMPLE_FLAT.area));
  const [floor, setFloor] = useState<string>(String(EXAMPLE_FLAT.floor));
  const [totalFloors, setTotalFloors] = useState<string>(String(EXAMPLE_FLAT.totalFloors));
  const [material, setMaterial] = useState<Material>(EXAMPLE_FLAT.material);
  const [year, setYear] = useState<string>(String(EXAMPLE_FLAT.year));
  const [repair, setRepair] = useState<Repair>(EXAMPLE_FLAT.repair);
  const [ceiling, setCeiling] = useState<Ceiling>('mid');
  const [dorm, setDorm] = useState<boolean>(false);
  const [parking, setParking] = useState<boolean>(false);
  const [analogues, setAnalogues] = useState(() => EXAMPLE_ANALOGUES.map((a) => ({
    price: String(a.price / MLN).replace('.', ','), area: String(a.area),
  })));
  const [floorShift, setFloorShift] = useState<FloorShift>('same');
  const [repairShift, setRepairShift] = useState<Repair>('normal');

  const city = findCity(cityId);
  const areaNum = toNumber(area);

  const flat = useMemo(() => {
    const total = toInt(totalFloors, 1);
    return estimateFlat({
      cityId, districtId, zone, area: areaNum, floor: Math.min(total, toInt(floor, 1)), totalFloors: total,
      material, year: parseInt(year, 10) || EXAMPLE_FLAT.year, repair, ceiling, dorm, parking,
    });
  }, [cityId, districtId, zone, areaNum, floor, totalFloors, material, year, repair, ceiling, dorm, parking]);

  const similar = useMemo(() => estimateByAnalogues(
    analogues.map((a) => ({ price: toNumber(a.price) * MLN, area: toNumber(a.area) })),
    areaNum, floorShift, repairShift, cityId,
  ), [analogues, areaNum, floorShift, repairShift, cityId]);

  const result = mode === 'city' ? flat : similar;
  const place = flat.district ? `${city[lang]}, ${flat.district[lang]}` : city[lang];

  const changeCity = (id: string) => {
    setCityId(id);
    setDistrictId('');
    setZone('middle');
  };
  const changeAnalogue = (index: number, key: 'price' | 'area', value: string) => {
    setAnalogues((list) => list.map((a, i) => (i === index ? { ...a, [key]: value } : a)));
  };

  const options = <T extends string>(list: T[], value: T, set: (v: T) => void, key: string) => (
    <div className="grid grid-cols-3 gap-2">
      {list.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={value === item}
          onClick={() => set(item)}
          className={`px-2 py-2.5 rounded-lg border-2 text-sm font-medium transition-all ${
            value === item ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-gray-200 hover:border-gray-300 text-gray-600'
          }`}
        >
          {tr(`${key}.${item}`)}
        </button>
      ))}
    </div>
  );
  const row = (label: ReactNode, value: ReactNode, strong = false) => (
    <div className={`flex justify-between gap-3 ${strong ? 'border-t pt-1.5 font-semibold text-rose-700' : ''}`}>
      <span className={strong ? '' : 'text-gray-600'}>{label}</span>
      <span className="font-medium whitespace-nowrap">{value}</span>
    </div>
  );
  const times = (value: number) => `× ${formatFixed(value, 2)}`;

  const generateExportData = () => ({
    title: tr('exportTitle'),
    sections: [
      {
        title: tr('parametersTitle'),
        data: mode === 'city' ? [
          { label: tr('city'), value: place },
          ...(city.districts ? [] : [{ label: tr('zone'), value: tr(`zones.${zone}`) }]),
          { label: tr('area'), value: `${area} м²` },
          { label: tr('floor'), value: `${floor} / ${totalFloors}` },
          { label: tr('material'), value: tr(`materials.${material}`) },
          { label: tr('yearBuilt'), value: year },
          { label: tr('condition'), value: tr(`conditions.${repair}`) },
        ] : [
          { label: tr('area'), value: `${area} м²` },
          ...analogues.filter((a) => toNumber(a.price) && toNumber(a.area)).map((a, i) => ({
            label: tr('analogueN', { n: i + 1 }), value: `${a.price} ${tr('mln')}, ${a.area} м²`,
          })),
        ],
      },
      {
        title: tr('resultsTitle'),
        data: result ? [
          { label: tr('estimated'), value: formatTenge(result.market) },
          { label: tr('levelAsk'), value: formatTenge(result.ask) },
          { label: tr(mode === 'city' ? 'levelLow' : 'levelLowSimilar'), value: formatTenge(result.low) },
          { label: tr('pricePerM2'), value: formatTenge(result.perM2) },
          { label: tr('buyRecommended'), value: formatTenge(result.offer) },
        ] : [],
      },
    ],
    footer: 'calk.kz',
  });

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-rose-500 to-pink-600 rounded-lg flex items-center justify-center">
            <Home className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
            <p className="text-gray-600">{tr('subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="apartment-valuation" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <Calculator className="w-5 h-5 inline mr-2" />
            {tr('parametersTitle')}
          </h2>

          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-1 p-1 bg-gray-100 rounded-lg">
              {(['city', 'analogues'] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                  className={`px-2 py-2.5 rounded-md text-sm font-medium transition-all ${mode === m ? 'bg-white text-rose-700 shadow-sm' : 'text-gray-600'}`}
                >
                  {tr(`modes.${m}`)}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="av-city" className={labelClass}>
                <MapPin className="w-4 h-4 inline mr-1" />
                {tr('city')}
              </label>
              <select id="av-city" value={cityId} onChange={(e) => changeCity(e.target.value)} className={inputClass}>
                {HOUSING_CITIES.map((c) => <option key={c.id} value={c.id}>{c[lang]}</option>)}
              </select>
            </div>

            {mode === 'city' && (city.districts ? (
              <div>
                <label htmlFor="av-district" className={labelClass}>{tr('district')}</label>
                <select id="av-district" value={districtId} onChange={(e) => setDistrictId(e.target.value)} className={inputClass}>
                  <option value="">{tr('districtAny')}</option>
                  {city.districts.map((d) => <option key={d.id} value={d.id}>{d[lang]}</option>)}
                </select>
              </div>
            ) : (
              <div>
                <div className={labelClass}>{tr('zone')}</div>
                {options(ZONES, zone, setZone, 'zones')}
              </div>
            ))}

            <div>
              <label htmlFor="av-area" className={labelClass}>
                <Ruler className="w-4 h-4 inline mr-1" />
                {tr(mode === 'city' ? 'area' : 'areaOwn')}
              </label>
              <input id="av-area" type="text" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} className={inputClass} />
            </div>

            {mode === 'city' ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="av-floor" className={labelClass}>
                      <Layers className="w-4 h-4 inline mr-1" />
                      {tr('floor')}
                    </label>
                    <input id="av-floor" type="number" min="1" max="60" value={floor} onChange={(e) => setFloor(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="av-floors" className={labelClass}>{tr('totalFloors')}</label>
                    <input id="av-floors" type="number" min="1" max="60" value={totalFloors} onChange={(e) => setTotalFloors(e.target.value)} className={inputClass} />
                  </div>
                </div>

                <div>
                  <div className={labelClass}>
                    <Building2 className="w-4 h-4 inline mr-1" />
                    {tr('material')}
                  </div>
                  {options(MATERIALS, material, setMaterial, 'materials')}
                </div>

                <div>
                  <label htmlFor="av-year" className={labelClass}>{tr('yearBuilt')}</label>
                  <input id="av-year" type="number" min="1930" max="2030" value={year} onChange={(e) => setYear(e.target.value)} className={inputClass} />
                  <p className="text-xs text-gray-500 mt-1">{tr('yearHint')}</p>
                </div>

                <div>
                  <label htmlFor="av-repair" className={labelClass}>{tr('condition')}</label>
                  <select id="av-repair" value={repair} onChange={(e) => setRepair(e.target.value as Repair)} className={inputClass}>
                    {REPAIRS.map((c) => <option key={c} value={c}>{tr(`conditions.${c}`)}</option>)}
                  </select>
                </div>

                <div>
                  <div className={labelClass}>{tr('ceiling')}</div>
                  {options(CEILINGS, ceiling, setCeiling, 'ceilings')}
                </div>

                <div className="bg-rose-50 rounded-lg p-4 space-y-3">
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={parking} onChange={(e) => setParking(e.target.checked)} className="rounded accent-rose-500" />
                    {tr('parking')}
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={dorm} onChange={(e) => setDorm(e.target.checked)} className="rounded accent-rose-500" />
                    {tr('dorm')}
                  </label>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className={labelClass}>{tr('analoguesTitle')}</div>
                  <p className="text-xs text-gray-500 mb-3">{tr('analoguesHint')}</p>
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-3 text-xs text-gray-600">
                      <span>{tr('analoguePrice')}</span>
                      <span>{tr('analogueArea')}</span>
                    </div>
                    {analogues.map((a, i) => (
                      <div key={i} className="grid grid-cols-2 gap-3">
                        <input
                          type="text" inputMode="decimal" value={a.price} aria-label={`${tr('analoguePrice')} ${i + 1}`}
                          onChange={(e) => changeAnalogue(i, 'price', e.target.value)} className={inputClass}
                        />
                        <input
                          type="text" inputMode="decimal" value={a.area} aria-label={`${tr('analogueArea')} ${i + 1}`}
                          onChange={(e) => changeAnalogue(i, 'area', e.target.value)} className={inputClass}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="av-floor-shift" className={labelClass}>{tr('floorShift')}</label>
                  <select id="av-floor-shift" value={floorShift} onChange={(e) => setFloorShift(e.target.value as FloorShift)} className={inputClass}>
                    {FLOOR_SHIFTS.map((f) => <option key={f} value={f}>{tr(`floorShifts.${f}`)}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="av-repair-shift" className={labelClass}>{tr('repairShift')}</label>
                  <select id="av-repair-shift" value={repairShift} onChange={(e) => setRepairShift(e.target.value as Repair)} className={inputClass}>
                    {(['normal', 'fresh', 'old', 'rough'] as Repair[]).map((r) => <option key={r} value={r}>{tr(`repairShifts.${r}`)}</option>)}
                  </select>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <TrendingUp className="w-5 h-5 inline mr-2" />
            {tr('resultsTitle')}
          </h2>

          {result ? (
            <div className="space-y-5">
              <div className="bg-gradient-to-r from-rose-50 to-pink-50 rounded-lg p-6 border-2 border-rose-200">
                <div className="text-sm text-rose-700 mb-1">{tr('estimated')}</div>
                <div className="text-3xl font-bold text-rose-700">{formatTenge(result.market)}</div>
                <div className="text-sm text-gray-600 mt-2">{tr('estimatedHint')}</div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 space-y-1.5 text-sm">
                {row(tr(mode === 'city' ? 'levelLow' : 'levelLowSimilar'), formatTenge(result.low))}
                {row(tr('levelAsk'), formatTenge(result.ask))}
                {row(tr('pricePerM2'), formatTenge(result.perM2))}
              </div>

              <div className="border border-gray-200 rounded-lg p-4">
                <h3 className="text-sm font-medium text-gray-900 mb-3">{tr('breakdown')}</h3>
                <div className="space-y-1.5 text-sm">
                  {mode === 'city' ? (
                    <>
                      {row(`${place}, ₸/м²`, formatTenge(flat.base))}
                      {row(tr('houseCoef'), times(flat.coefs.house))}
                      {row(tr('floor'), times(flat.coefs.floor))}
                      {row(tr('condition'), times(flat.coefs.repair))}
                      {row(tr('ceiling'), times(flat.coefs.ceiling))}
                      {flat.coefs.dorm !== 1 && row(tr('dorm'), times(flat.coefs.dorm))}
                      {row(tr('versusAverage'), pct(flat.total - 1), true)}
                      {flat.parking > 0 && row(tr('parking'), `+ ${formatTenge(flat.parking)}`)}
                    </>
                  ) : similar && (
                    <>
                      {row(tr('analoguesUsed'), tr('analoguesUsedValue', { used: similar.usedCount, all: similar.count }))}
                      {row(tr('analoguesAvg'), formatTenge(similar.avg))}
                      {similar.floorCoef !== 1 && row(tr('floor'), times(similar.floorCoef))}
                      {repairShift !== 'normal' && row(tr('condition'), times(similar.repairCoef))}
                      {row(tr('analoguesSpread'), `${formatFixed(similar.spread * 100, 0)}%`)}
                    </>
                  )}
                </div>
                {mode === 'analogues' && similar && similar.spread > 0.25 && (
                  <p className="text-sm text-amber-700 mt-3">{tr('spreadWarning')}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="text-sm text-green-700 mb-1 flex items-center">
                    <CheckCircle2 className="w-4 h-4 mr-1 flex-shrink-0" />
                    {tr('sellRecommended')}
                  </div>
                  <div className="text-lg font-bold text-green-800">{formatTenge(result.ask)}</div>
                  <div className="text-xs text-green-700 mt-1">{tr('sellHint')}</div>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="text-sm text-blue-700 mb-1 flex items-center">
                    <CheckCircle2 className="w-4 h-4 mr-1 flex-shrink-0" />
                    {tr('buyRecommended')}
                  </div>
                  <div className="text-lg font-bold text-blue-800">{formatTenge(result.offer)}</div>
                  <div className="text-xs text-blue-700 mt-1">{tr('buyHint')}</div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
                <Info className="w-4 h-4 inline mr-1" />
                {tr(mode === 'city' ? 'infoNote' : 'infoNoteSimilar')}
              </div>
            </div>
          ) : (
            <p className="text-gray-600">{tr('empty')}</p>
          )}
        </div>
      </div>

      <p className="mt-6 text-sm text-gray-600">{tr('warning')}</p>

      <NextSteps calculatorId="apartment-valuation" />
      <PageGuide guide={apartmentValuationGuide} />

      <div className="mt-8">
        <ExportButtons data={generateExportData()} filename="apartment-valuation" />
      </div>

      <CalculatorExamples calculatorId="apartment-valuation" />
      <MethodologySection calculatorId="apartment-valuation" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6].map((i) => ({ question: tr(`faq.q${i}`), answer: tr(`faq.a${i}`) }))}
        sources={getSources('apartment-valuation')}
      />

      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <EmbedWidget calculatorId="apartment-valuation" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="apartment-valuation" />
    </div>
  );
}
