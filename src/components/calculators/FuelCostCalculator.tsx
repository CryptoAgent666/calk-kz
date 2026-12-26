import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Fuel, Calculator, Car, TrendingUp, Info, MapPin, Users } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { fuelCostGuide } from '../../data/guides/fuel-cost';
import { FUEL_CITIES, FUEL_DATE, FUEL_MAIN, type FuelId } from '../../data/fuelPrices';
import { FUEL_ROUTES } from '../../data/fuelRoutes';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { getSources } from '../../data/calculatorSources';
import { NUMBER_LOCALE } from '../../utils/localeFormat';

const FUELS: { id: FuelId; labelKey: string }[] = [
  { id: 'ai92', labelKey: 'fuel-cost.fuelAI92' },
  { id: 'ai95', labelKey: 'fuel-cost.fuelAI95' },
  { id: 'ai98', labelKey: 'fuel-cost.fuelAI98' },
  { id: 'dt', labelKey: 'fuel-cost.fuelDT' },
  { id: 'lpg', labelKey: 'fuel-cost.fuelLPG' },
];

const MAIN_CITY = 'main';
const REGULAR_TRIP_KM = 300;
const findCity = (id: string) => FUEL_CITIES.find((c) => c.id === id);
// Цены — из data/fuelPrices.ts (обновление: scripts/update-fuel-prices.mjs). Если вида топлива в городе
// нет в сводке, берём цену Астаны и Алматы и пишем об этом под полем.
const cityRange = (city: string, fuel: FuelId) => findCity(city)?.prices[fuel];
const priceOf = (city: string, fuel: FuelId) => (cityRange(city, fuel) ?? FUEL_MAIN[fuel])[1];

export default function FuelCostCalculator() {
  const { t, i18n } = useTranslation('calculators');

  const lang = i18n.language === 'kk' ? 'kk' : 'ru';

  const [selectedFuel, setSelectedFuel] = useState<FuelId>('ai92');
  const [city, setCity] = useState<string>(MAIN_CITY);
  const [distance, setDistance] = useState<string>('100');
  const [routeId, setRouteId] = useState<string>('');
  const [roundTrip, setRoundTrip] = useState<boolean>(false);
  const [people, setPeople] = useState<number>(1);
  const [consumption, setConsumption] = useState<string>('8');
  const [fuelPrice, setFuelPrice] = useState<string>(String(priceOf(MAIN_CITY, 'ai92')));
  const [filledLitres, setFilledLitres] = useState<string>('');
  const [drivenKm, setDrivenKm] = useState<string>('');

  const changeDistance = (value: string) => {
    setDistance(value);
    setRouteId('');
  };
  const chooseFuel = (id: FuelId) => {
    setSelectedFuel(id);
    setFuelPrice(String(priceOf(city, id)));
  };
  const chooseCity = (id: string) => {
    setCity(id);
    setFuelPrice(String(priceOf(id, selectedFuel)));
  };

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через
  // useState(нули) + useEffect: пререндер сохраняет страницу уже с числами, и
  // если первый клиентский рендер отдаёт нули — гидратация падает (#418/#425).
  const EMPTY_RESULTS = {
    totalKm: 0,
    fuelNeeded: 0,
    tripCost: 0,
    perPerson: 0,
    costPerKm: 0,
    monthlyCost: 0,
    yearlyCost: 0,
  };

  // Расчёт — синхронно, чтобы первый рендер совпал с пререндером
  const computeResults = () => {
    const dist = (parseFloat(distance) || 0) * (roundTrip ? 2 : 1);
    const cons = parseFloat(consumption) || 0;
    const price = parseFloat(fuelPrice) || 0;

    if (dist <= 0 || cons <= 0 || price <= 0) {
      return EMPTY_RESULTS;
    }

    const fuelNeeded = (dist * cons) / 100;
    const tripCost = fuelNeeded * price;
    const costPerKm = (cons / 100) * price;
    const monthlyCost = dist * 22 * (cons / 100) * price;
    const yearlyCost = monthlyCost * 12;

    return {
      totalKm: dist,
      fuelNeeded: Number(fuelNeeded.toFixed(2)),
      tripCost: Math.round(tripCost),
      perPerson: Math.round(tripCost / people),
      costPerKm: Number(costPerKm.toFixed(2)),
      monthlyCost: Math.round(monthlyCost),
      yearlyCost: Math.round(yearlyCost),
    };
  };

  const results = useMemo(
    computeResults,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [distance, roundTrip, people, consumption, fuelPrice]
  );

  const formatCurrency = (num: number) => {
    return `${num.toLocaleString('ru-KZ')}\u00a0₸`;
  };

  const ownConsumption = (() => {
    const litres = parseFloat(filledLitres) || 0;
    const km = parseFloat(drivenKm) || 0;
    const value = litres > 0 && km > 0 ? Math.round((litres / km) * 1000) / 10 : 0;
    return value >= 1 && value <= 60 ? value : 0;
  })();

  const cityName = findCity(city)?.[lang] ?? t('fuel-cost.cityMain');
  const range = city === MAIN_CITY ? FUEL_MAIN[selectedFuel] : cityRange(city, selectedFuel);
  const priceDate = (findCity(city)?.date ?? FUEL_DATE).split('-').reverse().join('.');
  const priceHint = !range
    ? t('fuel-cost.priceNoCity', { city: cityName })
    : range[0] === range[2]
      ? t('fuel-cost.priceHintOne', { city: cityName, date: priceDate, price: range[1] })
      : t('fuel-cost.priceHint', { city: cityName, date: priceDate, min: range[0], max: range[2] });

  const generateExportData = () => {
    if (results.tripCost === 0) return null;

    const fuel = FUELS.find((f) => f.id === selectedFuel);

    return `${t('fuel-cost.exportTitle')}
─────────────────────────────
${t('fuel-cost.fuelType')}: ${fuel ? t(fuel.labelKey) : ''}
${t('fuel-cost.distance')}: ${distance} ${t('fuel-cost.km')}${roundTrip ? ` × 2 (${t('fuel-cost.roundTrip')})` : ''}
${t('fuel-cost.consumption')}: ${consumption} ${t('fuel-cost.lPer100km')}
${t('fuel-cost.pricePerLiter')}: ${fuelPrice}\u00A0₸

${t('fuel-cost.resultsTitle')}:
─────────────────────────────
${t('fuel-cost.fuelNeeded')}: ${results.fuelNeeded.toLocaleString(NUMBER_LOCALE)} ${t('fuel-cost.liters')}
${t('fuel-cost.tripCost')}: ${formatCurrency(results.tripCost)}${people > 1 ? `\n${t('fuel-cost.perPerson', { n: people })}: ${formatCurrency(results.perPerson)}` : ''}
${t('fuel-cost.costPerKm')}: ${results.costPerKm.toLocaleString('ru-KZ')}\u00A0₸/${t('fuel-cost.km')}${results.totalKm <= REGULAR_TRIP_KM ? `
${t('fuel-cost.monthlyCost')}: ${formatCurrency(results.monthlyCost)}
${t('fuel-cost.yearlyCost')}: ${formatCurrency(results.yearlyCost)}` : ''}
─────────────────────────────
calk.kz`;
  };

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Fuel className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('fuel-cost.heading')}</h1>
            <p className="text-gray-600">{t('fuel-cost.subtitle')}</p>
          </div>
        </div>
      </div>

      {/* Warning banner */}
      <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-amber-800 text-sm">
          {t('fuel-cost.warning')}
        </p>
      </div>

      {/* Two-column layout */}
      <QuickAnswer calculatorId="fuel-cost" />
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Left: inputs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <Calculator className="w-5 h-5 inline mr-2" />
            {t('fuel-cost.parameters')}
          </h2>

          <div className="space-y-6">
            {/* Fuel type selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                <Fuel className="w-4 h-4 inline mr-1" />
                {t('fuel-cost.fuelType')}
              </label>
              <div className="flex flex-wrap gap-2">
                {FUELS.map((fuel) => (
                  <button
                    key={fuel.id}
                    type="button"
                    aria-pressed={selectedFuel === fuel.id}
                    onClick={() => chooseFuel(fuel.id)}
                    className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition-all ${
                      selectedFuel === fuel.id
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    {`${t(fuel.labelKey)} · ${priceOf(city, fuel.id)}\u00A0₸`}
                  </button>
                ))}
              </div>
            </div>

            {/* City */}
            <div>
              <label htmlFor="fuel-city" className="block text-sm font-medium text-gray-700 mb-2">
                {t('fuel-cost.city')}
              </label>
              <select
                id="fuel-city"
                value={city}
                onChange={(e) => chooseCity(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
              >
                <option value={MAIN_CITY}>{t('fuel-cost.cityMain')}</option>
                {FUEL_CITIES.map((c) => (
                  <option key={c.id} value={c.id}>{c[lang]}</option>
                ))}
              </select>
            </div>

            {/* Fuel price */}
            <div>
              <label htmlFor="fuel-price" className="block text-sm font-medium text-gray-700 mb-2">
                {t('fuel-cost.pricePerLiter')}
              </label>
              <div className="relative">
                <input
                  id="fuel-price"
                  type="number"
                  value={fuelPrice}
                  onChange={(e) => setFuelPrice(e.target.value)}
                  placeholder={t('fuel-cost.enterPrice')}
                  step="1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸/{t('fuel-cost.liter')}</span>
                </div>
              </div>
              <p className="mt-2 text-xs text-gray-500">{priceHint}</p>
            </div>

            {/* Quick routes */}
            <div>
              <label htmlFor="fuel-route" className="block text-sm font-medium text-gray-700 mb-2">
                {t('fuel-cost.quickRoutes')}
              </label>
              <select
                id="fuel-route"
                value={routeId}
                onChange={(e) => {
                  const route = FUEL_ROUTES.find((r) => r.id === e.target.value);
                  setRouteId(e.target.value);
                  if (route) setDistance(String(route.km));
                }}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
              >
                <option value="">{t('fuel-cost.ownRoute')}</option>
                {FUEL_ROUTES.map((route) => (
                  <option key={route.id} value={route.id}>
                    {`${route[lang]}, ${route.km.toLocaleString('ru-KZ')} ${t('fuel-cost.km')}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Distance */}
            <div>
              <label htmlFor="fuel-cost-f1" className="block text-sm font-medium text-gray-700 mb-2">
                <MapPin className="w-4 h-4 inline mr-1" />
                {t('fuel-cost.distance')}
              </label>
              <RangeSlider ariaLabel={t('fuel-cost.distance')}
                value={parseFloat(distance) || 0}
                onChange={(val) => changeDistance(String(val))}
                min={10}
                max={2000}
                step={10}
                formatValue={(v) => `${v} ${t('fuel-cost.km')}`}
                color="#10b981"
              />
              <div className="relative mt-3">
                <input id="fuel-cost-f1"
                  type="number"
                  value={distance}
                  onChange={(e) => changeDistance(e.target.value)}
                  placeholder={t('fuel-cost.enterDistance')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">{t('fuel-cost.km')}</span>
                </div>
              </div>
            </div>

            {/* Round trip + people */}
            <div className="grid grid-cols-2 gap-4 items-end">
              <label className="flex items-center gap-2 py-3 text-sm font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={roundTrip}
                  onChange={(e) => setRoundTrip(e.target.checked)}
                  className="w-5 h-5 rounded border-gray-300 text-green-600 focus:ring-green-500"
                />
                {t('fuel-cost.roundTrip')}
              </label>
              <div>
                <label htmlFor="fuel-people" className="block text-sm font-medium text-gray-700 mb-2">
                  <Users className="w-4 h-4 inline mr-1" />
                  {t('fuel-cost.people')}
                </label>
                <select
                  id="fuel-people"
                  value={people}
                  onChange={(e) => setPeople(Number(e.target.value))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Consumption */}
            <div>
              <label htmlFor="fuel-cost-f2" className="block text-sm font-medium text-gray-700 mb-2">
                <Car className="w-4 h-4 inline mr-1" />
                {t('fuel-cost.consumption')}
              </label>
              <RangeSlider ariaLabel={t('fuel-cost.consumption')}
                value={parseFloat(consumption) || 0}
                onChange={(val) => setConsumption(String(val))}
                min={4}
                max={25}
                step={0.5}
                formatValue={(v) => `${v} ${t('fuel-cost.lPer100km')}`}
                color="#10b981"
              />
              <div className="relative mt-3">
                <input id="fuel-cost-f2"
                  type="number"
                  value={consumption}
                  onChange={(e) => setConsumption(e.target.value)}
                  placeholder={t('fuel-cost.enterConsumption')}
                  step="0.1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">{t('fuel-cost.lPer100km')}</span>
                </div>
              </div>
              <details className="mt-3 rounded-lg border border-gray-200 p-3">
                <summary className="text-sm font-medium text-green-700 cursor-pointer">{t('fuel-cost.ownTitle')}</summary>
                <p className="mt-2 text-xs text-gray-500">{t('fuel-cost.ownHint')}</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="fuel-filled" className="block text-xs text-gray-600 mb-1">{t('fuel-cost.ownLitres')}</label>
                    <input
                      id="fuel-filled"
                      type="number"
                      value={filledLitres}
                      onChange={(e) => setFilledLitres(e.target.value)}
                      placeholder="42"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label htmlFor="fuel-driven" className="block text-xs text-gray-600 mb-1">{t('fuel-cost.ownKm')}</label>
                    <input
                      id="fuel-driven"
                      type="number"
                      value={drivenKm}
                      onChange={(e) => setDrivenKm(e.target.value)}
                      placeholder="500"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    />
                  </div>
                </div>
                {ownConsumption > 0 && (
                  <button
                    type="button"
                    onClick={() => setConsumption(String(ownConsumption))}
                    className="mt-3 w-full px-3 py-2 bg-green-700 text-white rounded-lg text-sm font-medium hover:bg-green-800 transition-colors"
                  >
                    {t('fuel-cost.ownApply', { value: ownConsumption.toLocaleString(NUMBER_LOCALE) })}
                  </button>
                )}
              </details>
            </div>
          </div>
        </div>

        {/* Right: results */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <TrendingUp className="w-5 h-5 inline mr-2" />
            {t('fuel-cost.resultsTitle')}
          </h2>

          <div className="space-y-6">
            {/* Trip cost — main result */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-lg font-semibold text-gray-900">{t('fuel-cost.tripCost')}</span>
                <div className="flex items-center space-x-2">
                  <Fuel className="w-6 h-6 text-green-600" />
                  <span className="text-2xl font-bold text-green-700 whitespace-nowrap">{formatCurrency(results.tripCost)}</span>
                </div>
              </div>
              <div className="text-sm text-gray-600">
                {t('fuel-cost.forDistanceN', { n: results.totalKm.toLocaleString(NUMBER_LOCALE) })}
              </div>
              {people > 1 && (
                <div className="mt-3 pt-3 border-t border-green-200 flex justify-between items-center">
                  <span className="text-sm text-gray-700">{t('fuel-cost.perPerson', { n: people })}</span>
                  <span className="text-lg font-bold text-green-700">{formatCurrency(results.perPerson)}</span>
                </div>
              )}
            </div>

            {/* Fuel needed */}
            <div className="bg-gray-50 rounded-lg p-4 flex justify-between items-center">
              <div>
                <div className="text-sm text-gray-600">{t('fuel-cost.fuelNeeded')}</div>
                <div className="text-lg font-bold text-gray-900">{results.fuelNeeded.toLocaleString(NUMBER_LOCALE)} {t('fuel-cost.liters')}</div>
              </div>
              <Fuel className="w-8 h-8 text-gray-400" />
            </div>

            {/* Cost per km */}
            <div className="bg-gray-50 rounded-lg p-4 flex justify-between items-center">
              <div>
                <div className="text-sm text-gray-600">{t('fuel-cost.costPerKm')}</div>
                <div className="text-lg font-bold text-gray-900">{results.costPerKm.toLocaleString('ru-KZ')}&nbsp;₸/{t('fuel-cost.km')}</div>
              </div>
              <Car className="w-8 h-8 text-gray-400" />
            </div>

            {/* В месяц и за год — только для регулярных поездок: 22 раза в месяц Алматы — Астана никто не ездит */}
            {results.totalKm <= REGULAR_TRIP_KM && (
              <>
                {/* Monthly estimate */}
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-sm text-blue-600">{t('fuel-cost.monthlyCost')}</div>
                      <div className="text-xs text-blue-600">({results.totalKm.toLocaleString(NUMBER_LOCALE)} {t('fuel-cost.km')} × 22 {t('fuel-cost.workDays')})</div>
                    </div>
                    <span className="text-xl font-bold text-blue-700 whitespace-nowrap">{formatCurrency(results.monthlyCost)}</span>
                  </div>
                </div>

                {/* Yearly estimate */}
                <div className="bg-purple-50 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-sm text-purple-600">{t('fuel-cost.yearlyCost')}</div>
                      <div className="text-xs text-purple-600">(x 12 {t('fuel-cost.months')})</div>
                    </div>
                    <span className="text-xl font-bold text-purple-700 whitespace-nowrap">{formatCurrency(results.yearlyCost)}</span>
                  </div>
                </div>
              </>
            )}

            {/* Info block */}
            <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
              <Info className="w-4 h-4 inline mr-1" />
              {t('fuel-cost.infoNote')}
            </div>
          </div>
        </div>
      </div>

      {/* Export buttons */}
      <div className="mt-8">
        <ExportButtons
          data={generateExportData()}
          filename={t('fuel-cost.exportFilename')}
        />
      </div>

      <NextSteps calculatorId="fuel-cost" />

      <PageGuide guide={fuelCostGuide} />

      {/* FAQ */}
      <CalculatorExamples calculatorId="fuel-cost" />
      <MethodologySection calculatorId="fuel-cost" />
      <FAQSection
        items={[
          { question: t('fuel-cost.faq.q1'), answer: t('fuel-cost.faq.a1') },
          { question: t('fuel-cost.faq.q2'), answer: t('fuel-cost.faq.a2') },
          { question: t('fuel-cost.faq.q3'), answer: t('fuel-cost.faq.a3') },
          { question: t('fuel-cost.faq.q4'), answer: t('fuel-cost.faq.a4') },
          { question: t('fuel-cost.faq.q5'), answer: t('fuel-cost.faq.a5') },
          { question: t('fuel-cost.faq.q6'), answer: t('fuel-cost.faq.a6') }
        ]}
      
          sources={getSources('fuel-cost')}
        />

      {/* Expert block */}
      <LegalDisclaimer type="finance" />
      <ExpertBlock />

      {/* Embed widget */}
      <EmbedWidget calculatorId="fuel-cost" calculatorTitle={t('fuel-cost.heading')} />
      <LastUpdated calculatorId="fuel-cost" />
    </div>
  );
}
