import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flame } from 'lucide-react';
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
import { houseHeatingGuide } from '../../data/guides/house-heating';
import {
  boilerPower, COAL_FINE, defaultPrice, EXAMPLE, FUELS, hasPowerTariff, heatingCost, HOUSE_TYPES, peakLoss, PRICE_KEYS, seasonHeat,
  seasonMonths, UNIT_HEAT,
  type Fuel, type HeatingCost, type HouseType, type PriceKey,
} from '../../data/houseHeating';
import { citiesFor, cityById } from '../../data/insulationData';
import { NUMBER_LOCALE } from '../../utils/localeFormat';

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-orange-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-orange-700 text-white border-orange-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const num = (n: number, digits = 0) => (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
const tenge = (n: number) => `${num(n)}\u00A0₸`;
const FAQ = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export default function HouseHeatingCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`house-heating.${key}`, options) as string;
  const kk = i18n.language === 'kk';

  const [cityId, setCityId] = useState(EXAMPLE.city);
  const [area, setArea] = useState(String(EXAMPLE.area));
  const [floors, setFloors] = useState(EXAMPLE.floors);
  const [type, setType] = useState<HouseType>(EXAMPLE.type);
  const [residents, setResidents] = useState(String(EXAMPLE.residents));
  // Цены по умолчанию зависят от города; здесь только то, что вписали руками
  const [ownPrices, setOwnPrices] = useState<Partial<Record<PriceKey, string>>>({});
  const [ownFuel, setOwnFuel] = useState<Fuel | null>(null);

  const city = cityById(cityId);
  const house = { city, area: toNumber(area), floors, type };
  const people = Math.max(1, Math.round(toNumber(residents)));
  const ready = house.area > 0;
  const prices = Object.fromEntries(Object.entries(ownPrices).map(([key, text]) => [key, toNumber(text)])) as Partial<Record<PriceKey, number>>;
  const results = ready
    ? FUELS.map((fuel) => heatingCost(house, fuel, people, prices)).filter((r): r is HeatingCost => r !== null).sort((a, b) => a.cost - b.cost)
    : [];
  // В Алматы котлы частных домов с января 2027 года углём топить нельзя: в заголовок его не ставим
  const noCoal = cityId === 'almaty';
  const best = results.find((r) => !(noCoal && r.fuel === 'coal'));
  const chosen = results.find((r) => r.fuel === (ownFuel ?? 'gas')) ?? best;
  const electric = ready ? heatingCost(house, 'electric', people)! : null;
  const gasMissing = defaultPrice('gas', cityId) === null;

  const priceText = (key: PriceKey) => {
    if (ownPrices[key] !== undefined) return ownPrices[key]!;
    if (key === 'electricity') return electric ? String(Math.round((electric.cost / electric.amount) * 100) / 100) : '';
    const price = defaultPrice(key, cityId);
    return price === null ? '' : String(price);
  };
  const amount = (fuel: Fuel, value: number) => tr(`units.${fuel}`, { n: num(value, fuel === 'coal' ? 1 : 0) });
  const heat = ready ? seasonHeat(house) : 0;
  const months = seasonMonths(city);

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`house-heating-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`house-heating-${id}`} type="number" inputMode="decimal" min="0" step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );

  const heatRows = ready ? [
    { label: tr('heatSeason'), value: `${num(heat)}\u00A0${tr('kwh')}` },
    { label: tr('heatPerM2'), value: `${num(heat / house.area)}\u00A0${tr('kwh')}` },
    { label: tr('season'), value: tr('days', { n: city.days }) },
    { label: tr('peakLoss', { cold: num(Math.abs(city.cold)) }), value: `${num(peakLoss(house), 1)}\u00A0${tr('kw')}` },
    { label: tr('boiler'), value: tr('from', { n: boilerPower(house) }) },
  ] : [];

  const exportData = {
    title: tr('heading'),
    subtitle: `${kk ? city.kk : city.ru} · ${num(house.area)}\u00A0м² · ${tr(`types.${type}`)}`,
    sections: best ? [
      { title: tr('resultsTitle'), data: results.map((r) => ({ label: `${tr(`fuels.${r.fuel}`)}, ${amount(r.fuel, r.amount)}`, value: `${tenge(r.average)} ${tr('perMonth')}, ${tenge(r.cost)} ${tr('perSeason')}` })) },
      { title: tr('heatTitle'), data: heatRows },
    ] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-orange-600 to-red-700 rounded-lg flex items-center justify-center">
          <Flame className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="house-heating" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div>
            <label htmlFor="house-heating-city" className="block text-sm font-medium text-gray-700 mb-1">{tr('city')}</label>
            <select id="house-heating-city" value={cityId} className={inputClass}
              onChange={(e) => { setCityId(e.target.value); setOwnPrices({}); }}>
              {citiesFor(kk).map((c) => <option key={c.id} value={c.id}>{kk ? c.kk : c.ru}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4 items-end">
            {field('area', tr('area'), area, setArea)}
            {field('residents', tr('residents'), residents, setResidents)}
          </div>
          <p className="!mt-1 text-xs text-gray-600">{tr('residentsHint')}</p>

          <div role="group" aria-labelledby="house-heating-floors">
            <div id="house-heating-floors" className="block text-sm font-medium text-gray-700 mb-2">{tr('floors')}</div>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((n) => (
                <button key={n} type="button" aria-pressed={floors === n} onClick={() => setFloors(n)} className={chip(floors === n)}>{n}</button>
              ))}
            </div>
          </div>

          <div role="group" aria-labelledby="house-heating-type">
            <div id="house-heating-type" className="block text-sm font-medium text-gray-700 mb-2">{tr('type')}</div>
            <div className="grid grid-cols-2 gap-2">
              {HOUSE_TYPES.map((x) => (
                <button key={x} type="button" aria-pressed={type === x} onClick={() => setType(x)} className={chip(type === x)}>{tr(`types.${x}`)}</button>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-600">{tr(`typeHints.${type}`)}</p>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 mb-2">{tr('pricesTitle')}</h3>
            <div className="grid grid-cols-2 gap-4 items-end">
              {PRICE_KEYS.map((key) => (
                <div key={key}>{field(`price-${key}`, tr(`prices.${key}`), priceText(key), (v) => setOwnPrices((p) => ({ ...p, [key]: v })))}</div>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-600">{tr(hasPowerTariff(cityId) ? 'pricesHint' : 'pricesHintAverage')}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!best ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr('emptyNote')}</p>
          ) : (
            <>
              <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-lg p-5 border border-orange-200">
                <div className="text-sm text-gray-700">{tr(noCoal && results[0].fuel === 'coal' ? 'cheapestNoCoal' : 'cheapest', { fuel: tr(`fuels.${best.fuel}`).toLowerCase() })}</div>
                <div className="text-3xl font-bold text-orange-900">{tenge(best.average)}</div>
                <div className="text-sm text-gray-700 mt-1">{tr('headline', { peak: tenge(best.peak), season: tenge(best.cost) })}</div>
              </div>

              <div className="space-y-4">
                {results.map((r) => (
                  <div key={r.fuel}>
                    <div className="flex justify-between items-baseline gap-3">
                      <span className="font-medium text-gray-900">{tr(`fuels.${r.fuel}`)}</span>
                      <span className="font-bold text-gray-900 whitespace-nowrap">{`${tenge(r.average)} ${tr('perMonth')}`}</span>
                    </div>
                    <div className="h-2 my-1 w-full rounded-full bg-gray-100" aria-hidden="true">
                      <div className={`h-2 rounded-full ${r === best ? 'bg-emerald-600' : 'bg-orange-400'}`} style={{ width: `${Math.max(2, (r.cost / results[results.length - 1].cost) * 100)}%` }} />
                    </div>
                    <div className="text-xs text-gray-600">{tr(r.fuel === 'coal' ? 'seasonLineCoal' : 'seasonLine', { amount: amount(r.fuel, r.amount), cost: tenge(r.cost) })}</div>
                  </div>
                ))}
              </div>

              {gasMissing && !(prices.gas! > 0) && (
                <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">{tr('noGas')}</p>
              )}
              {noCoal && (
                <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{tr('almatyCoal', { fine: tenge(COAL_FINE) })}</p>
              )}

              <div>
                <h3 className="font-semibold text-gray-900">{tr('heatTitle')}</h3>
                <div className="divide-y divide-gray-100 text-sm">
                  {heatRows.map((r) => (
                    <div key={r.label} className="flex justify-between items-baseline gap-3 py-2 text-gray-800">
                      <span className="min-w-0">{r.label}</span>
                      <span className="text-right whitespace-nowrap">{r.value}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-1 text-xs text-gray-600">{tr('heatNote')}</p>
              </div>
            </>
          )}
        </div>
      </div>

      {chosen && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-3">{tr('monthsTitle')}</h2>
          <label htmlFor="house-heating-fuel" className="block text-sm font-medium text-gray-700 mb-1">{tr('fuel')}</label>
          <select id="house-heating-fuel" value={chosen.fuel} onChange={(e) => setOwnFuel(e.target.value as Fuel)} className={`${inputClass} mb-3`}>
            {results.map((r) => <option key={r.fuel} value={r.fuel}>{tr(`fuels.${r.fuel}`)}</option>)}
          </select>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="py-2 text-left font-medium">{tr('columns.month')}</th>
                <th scope="col" className="py-2 text-right font-medium">{tr('columns.temp')}</th>
                <th scope="col" className="py-2 text-right font-medium">{tr(`columns.${chosen.fuel}`)}</th>
                <th scope="col" className="py-2 text-right font-medium">₸</th>
              </tr>
            </thead>
            <tbody>
              {chosen.months.map((m) => (
                <tr key={m.month} className="border-b border-gray-100 text-gray-900">
                  <th scope="row" className="py-2 text-left font-normal">{tr(`months.${m.month}`)}</th>
                  <td className="py-2 text-right whitespace-nowrap">{num(m.temp, 1).replace('-', '−')}</td>
                  <td className="py-2 text-right whitespace-nowrap">{num(m.amount, chosen.fuel === 'coal' ? 1 : 0)}</td>
                  <td className="py-2 text-right whitespace-nowrap">{num(m.cost)}</td>
                </tr>
              ))}
              <tr className="font-semibold text-gray-900">
                <th scope="row" className="py-2 text-left font-semibold" colSpan={2}>{tr('total')}</th>
                <td className="py-2 text-right whitespace-nowrap">{num(chosen.amount, chosen.fuel === 'coal' ? 1 : 0)}</td>
                <td className="py-2 text-right whitespace-nowrap">{num(chosen.cost)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-600">
            {tr('monthsNote', { perM2: tenge(chosen.cost / months / house.area), kwh: num(UNIT_HEAT[chosen.fuel], 1), unit: tr(`unitNames.${chosen.fuel}`) })}
          </p>
        </div>
      )}

      {best && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="house-heating" />
        </div>
      )}

      <NextSteps calculatorId="house-heating" />
      <PageGuide guide={houseHeatingGuide} />
      <LegalDisclaimer type="construction" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="house-heating" />
      <MethodologySection calculatorId="house-heating" />
      <FAQSection
        items={FAQ.map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('house-heating')}
      />
      <EmbedWidget calculatorId="house-heating" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="house-heating" />
    </div>
  );
}
