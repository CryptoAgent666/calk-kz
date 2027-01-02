import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { unitWord } from '../../utils/pluralize';
import { Home, TrendingUp, Info, Calculator, MapPin, Calendar } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { formatFixed } from '../../utils/localeFormat';

// Базовая аренда за м² (2026) — источники: krisha.kz, olx.kz, 2gis
interface CityRates {
  id: string;
  labelKey: string;
  center: number;
  middle: number;
  outskirts: number;
}

// Базовые ставки, ₸ за м² в месяц. Откалиброваны 06.10.2026 по медианам krisha.kz на 20.09.2026
// (2-комнатная ≈ 55 м² в «срединной зоне» ≈ медиана города): Алматы 230/350/500 тыс ₸ за 1/2/3-комн,
// Астана 250/350/500, Шымкент 150/200/210, Караганда 160/220/280, Актобе 150/180/230, Атырау 180/250/250;
// средняя по Алматы в июле 2026 — 5 814 ₸/м². Прежние ставки (Алматы 3 000 ₸/м²) занижали аренду вдвое.
const cities: CityRates[] = [
  { id: 'almaty', labelKey: 'fair-rental-price.cities.almaty', center: 8000, middle: 6000, outskirts: 4500 },
  { id: 'astana', labelKey: 'fair-rental-price.cities.astana', center: 7500, middle: 6000, outskirts: 4300 },
  { id: 'shymkent', labelKey: 'fair-rental-price.cities.shymkent', center: 4800, middle: 3600, outskirts: 2700 },
  { id: 'karaganda', labelKey: 'fair-rental-price.cities.karaganda', center: 5200, middle: 4000, outskirts: 3000 },
  { id: 'aktobe', labelKey: 'fair-rental-price.cities.aktobe', center: 4300, middle: 3300, outskirts: 2500 },
  { id: 'atyrau', labelKey: 'fair-rental-price.cities.atyrau', center: 5800, middle: 4500, outskirts: 3400 },
  { id: 'other', labelKey: 'fair-rental-price.cities.other', center: 4200, middle: 3200, outskirts: 2400 },
];

type Location = 'center' | 'middle' | 'outskirts';
type Furniture = 'none' | 'basic' | 'full' | 'designer';
type Appliances = 'none' | 'basic' | 'full';
type FloorLevel = 'first' | 'low' | 'mid' | 'high';
type Condition = 'poor' | 'fair' | 'good' | 'euro' | 'lux';
type Parking = 'none' | 'open' | 'secured';
type Transport = 'near' | 'mid' | 'far';
type Rooms = 'studio' | '1' | '2' | '3' | '4';

const FURNITURE_K: Record<Furniture, number> = { none: 0.85, basic: 1.0, full: 1.1, designer: 1.25 };
const APPLIANCES_K: Record<Appliances, number> = { none: 0.9, basic: 1.0, full: 1.08 };
const FLOOR_K: Record<FloorLevel, number> = { first: 0.93, low: 1.0, mid: 1.03, high: 1.05 };
const CONDITION_K: Record<Condition, number> = { poor: 0.8, fair: 0.92, good: 1.0, euro: 1.1, lux: 1.2 };
const PARKING_K: Record<Parking, number> = { none: 0.98, open: 1.0, secured: 1.04 };
const TRANSPORT_K: Record<Transport, number> = { near: 1.05, mid: 1.0, far: 0.93 };
const ROOMS_K: Record<Rooms, number> = { studio: 1.05, '1': 1.0, '2': 0.97, '3': 0.94, '4': 0.9 };

export default function FairRentalPriceCalculator() {
  const { t, i18n } = useTranslation('calculators');
  // Срок всегда показан с десятыми («15,0 года»), поэтому слово — как после дроби
  const yearsWord = unitWord(i18n.language, 0.5, 'year', t('fair-rental-price.years'));

  const [cityId, setCityId] = useState<string>('almaty');
  const [location, setLocation] = useState<Location>('middle');
  const [area, setArea] = useState<string>('55');
  const [rooms, setRooms] = useState<Rooms>('2');
  const [furniture, setFurniture] = useState<Furniture>('basic');
  const [appliances, setAppliances] = useState<Appliances>('basic');
  const [floor, setFloor] = useState<FloorLevel>('mid');
  const [condition, setCondition] = useState<Condition>('good');
  const [parking, setParking] = useState<Parking>('open');
  const [transport, setTransport] = useState<Transport>('mid');
  const [apartmentPrice, setApartmentPrice] = useState<string>('');

  const city = cities.find((c) => c.id === cityId) || cities[0];

  const result = useMemo(() => {
    const areaNum = Math.max(1, parseFloat(area) || 0);
    const basePerM2 = city[location];
    const k =
      FURNITURE_K[furniture] *
      APPLIANCES_K[appliances] *
      FLOOR_K[floor] *
      CONDITION_K[condition] *
      PARKING_K[parking] *
      TRANSPORT_K[transport] *
      ROOMS_K[rooms];

    const monthly = Math.round(basePerM2 * areaNum * k);
    const pricePerM2 = Math.round(monthly / areaNum);
    const low = Math.round(monthly * 0.9);
    const high = Math.round(monthly * 1.1);
    const yearly = monthly * 12;
    // Посуточно: медианы krisha.kz (октябрь 2026) — 1,6–2,5 месячной ставки в пересчёте на сутки
    // (Алматы, 2-комн: 22 000 ₸ против 350 000 / 30). Прежние ×4–6 завышали суточную цену в 2–3 раза.
    const dailyMin = Math.round((monthly * 1.6) / 30);
    const dailyMax = Math.round((monthly * 2.3) / 30);

    const priceNum = parseFloat(apartmentPrice.replace(/\s/g, '')) || 0;
    let paybackYears = 0;
    let yieldPercent = 0;
    if (priceNum > 0) {
      paybackYears = priceNum / yearly;
      yieldPercent = (yearly / priceNum) * 100;
    }

    return { monthly, pricePerM2, low, high, yearly, dailyMin, dailyMax, paybackYears, yieldPercent };
  }, [city, location, area, rooms, furniture, appliances, floor, condition, parking, transport, apartmentPrice]);

  const formatCurrency = (num: number) => num.toLocaleString('ru-KZ') + '\u00A0₸';

  // Оценка рынка: сравнение с базовой средней ставкой района
  const marketBase = city[location] * (parseFloat(area) || 0);
  const marketRatio = marketBase > 0 ? result.monthly / marketBase : 1;
  let marketLabel: 'below' | 'fair' | 'above' = 'fair';
  if (marketRatio < 0.92) marketLabel = 'below';
  else if (marketRatio > 1.08) marketLabel = 'above';

  const generateExportData = () => ({
    title: t('fair-rental-price.exportTitle'),
    sections: [
      {
        title: t('fair-rental-price.resultsTitle'),
        data: [
          { label: t('fair-rental-price.city'), value: t(city.labelKey) },
          { label: t('fair-rental-price.area'), value: `${area} м²` },
          { label: t('fair-rental-price.monthly'), value: formatCurrency(result.monthly) },
          { label: t('fair-rental-price.range'), value: `${formatCurrency(result.low)} — ${formatCurrency(result.high)}` },
          { label: t('fair-rental-price.pricePerM2'), value: formatCurrency(result.pricePerM2) + '/м²' },
          { label: t('fair-rental-price.yearly'), value: formatCurrency(result.yearly) },
          { label: t('fair-rental-price.daily'), value: `${formatCurrency(result.dailyMin)} — ${formatCurrency(result.dailyMax)}` },
          ...(result.paybackYears > 0
            ? [
                { label: t('fair-rental-price.payback'), value: formatFixed(result.paybackYears, 1) + ' ' + yearsWord },
                { label: t('fair-rental-price.yield'), value: formatFixed(result.yieldPercent, 2) + '%' },
              ]
            : []),
        ],
      },
    ],
    footer: 'calk.kz',
  });

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-teal-500 to-cyan-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Home className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('fair-rental-price.heading')}</h1>
            <p className="text-gray-600">{t('fair-rental-price.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="fair-rental-price" />

      {/* Warning */}
      <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-amber-800 text-sm">{t('fair-rental-price.warning')}</p>
      </div>

      {/* Inputs */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Calculator className="w-5 h-5 mr-2 text-teal-600" />
          {t('fair-rental-price.inputsTitle')}
        </h2>
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="fair-rental-price-f1" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.city')}</label>
            <select id="fair-rental-price-f1"
              value={cityId}
              onChange={(e) => setCityId(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id}>{t(c.labelKey)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="fair-rental-price-f2" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.location')}</label>
            <select id="fair-rental-price-f2"
              value={location}
              onChange={(e) => setLocation(e.target.value as Location)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="center">{t('fair-rental-price.loc.center')}</option>
              <option value="middle">{t('fair-rental-price.loc.middle')}</option>
              <option value="outskirts">{t('fair-rental-price.loc.outskirts')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fair-rental-price-f3" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.area')} (м²)</label>
            <input id="fair-rental-price-f3"
              type="number"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              min="10"
              max="500"
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
          <div>
            <label htmlFor="fair-rental-price-f4" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.rooms')}</label>
            <select id="fair-rental-price-f4"
              value={rooms}
              onChange={(e) => setRooms(e.target.value as Rooms)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="studio">{t('fair-rental-price.room.studio')}</option>
              <option value="1">{t('fair-rental-price.room.1')}</option>
              <option value="2">{t('fair-rental-price.room.2')}</option>
              <option value="3">{t('fair-rental-price.room.3')}</option>
              <option value="4">{t('fair-rental-price.room.4')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fair-rental-price-f5" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.furniture')}</label>
            <select id="fair-rental-price-f5"
              value={furniture}
              onChange={(e) => setFurniture(e.target.value as Furniture)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="none">{t('fair-rental-price.furn.none')}</option>
              <option value="basic">{t('fair-rental-price.furn.basic')}</option>
              <option value="full">{t('fair-rental-price.furn.full')}</option>
              <option value="designer">{t('fair-rental-price.furn.designer')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fair-rental-price-f6" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.appliances')}</label>
            <select id="fair-rental-price-f6"
              value={appliances}
              onChange={(e) => setAppliances(e.target.value as Appliances)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="none">{t('fair-rental-price.app.none')}</option>
              <option value="basic">{t('fair-rental-price.app.basic')}</option>
              <option value="full">{t('fair-rental-price.app.full')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fair-rental-price-f7" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.floor')}</label>
            <select id="fair-rental-price-f7"
              value={floor}
              onChange={(e) => setFloor(e.target.value as FloorLevel)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="first">{t('fair-rental-price.fl.first')}</option>
              <option value="low">{t('fair-rental-price.fl.low')}</option>
              <option value="mid">{t('fair-rental-price.fl.mid')}</option>
              <option value="high">{t('fair-rental-price.fl.high')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fair-rental-price-f8" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.condition')}</label>
            <select id="fair-rental-price-f8"
              value={condition}
              onChange={(e) => setCondition(e.target.value as Condition)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="poor">{t('fair-rental-price.cond.poor')}</option>
              <option value="fair">{t('fair-rental-price.cond.fair')}</option>
              <option value="good">{t('fair-rental-price.cond.good')}</option>
              <option value="euro">{t('fair-rental-price.cond.euro')}</option>
              <option value="lux">{t('fair-rental-price.cond.lux')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fair-rental-price-f9" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.parking')}</label>
            <select id="fair-rental-price-f9"
              value={parking}
              onChange={(e) => setParking(e.target.value as Parking)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="none">{t('fair-rental-price.park.none')}</option>
              <option value="open">{t('fair-rental-price.park.open')}</option>
              <option value="secured">{t('fair-rental-price.park.secured')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fair-rental-price-f10" className="block text-sm font-medium text-gray-700 mb-2">{t('fair-rental-price.transport')}</label>
            <select id="fair-rental-price-f10"
              value={transport}
              onChange={(e) => setTransport(e.target.value as Transport)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="near">{t('fair-rental-price.tr.near')}</option>
              <option value="mid">{t('fair-rental-price.tr.mid')}</option>
              <option value="far">{t('fair-rental-price.tr.far')}</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="fair-rental-price-f11" className="block text-sm font-medium text-gray-700 mb-2">
              {t('fair-rental-price.apartmentPrice')} <span className="text-gray-500">({t('fair-rental-price.optional')})</span>
            </label>
            <input id="fair-rental-price-f11"
              type="text"
              value={apartmentPrice}
              onChange={(e) => setApartmentPrice(e.target.value.replace(/[^\d\s]/g, ''))}
              placeholder={t('fair-rental-price.apartmentPricePlaceholder')}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Main result */}
      <div className="mb-8 rounded-xl p-6 bg-gradient-to-r from-teal-500 to-cyan-600 text-white shadow-md">
        <div className="text-center">
          <div className="text-sm uppercase tracking-wider opacity-90 mb-2">{t('fair-rental-price.monthly')}</div>
          <div className="text-4xl md:text-5xl font-bold mb-3">{formatCurrency(result.monthly)}</div>
          <div className="text-base opacity-95">
            {t('fair-rental-price.range')}: {formatCurrency(result.low)} — {formatCurrency(result.high)}
          </div>
          <div className="text-sm opacity-90 mt-1">
            {formatCurrency(result.pricePerM2)} / м²
          </div>
        </div>
      </div>

      {/* Secondary metrics */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center text-gray-500 text-sm mb-1">
            <Calendar className="w-4 h-4 mr-2" />
            {t('fair-rental-price.yearly')}
          </div>
          <div className="text-2xl font-bold text-gray-900">{formatCurrency(result.yearly)}</div>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center text-gray-500 text-sm mb-1">
            <Home className="w-4 h-4 mr-2" />
            {t('fair-rental-price.dailyRent')}
          </div>
          <div className="text-lg font-bold text-gray-900">
            {formatCurrency(result.dailyMin)} — {formatCurrency(result.dailyMax)}
          </div>
          <div className="text-xs text-gray-500 mt-1">{t('fair-rental-price.dailyNote')}</div>
        </div>
        <div className={`rounded-xl border p-5 shadow-sm ${
          marketLabel === 'below' ? 'bg-green-50 border-green-200' :
          marketLabel === 'above' ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'
        }`}>
          <div className="flex items-center text-gray-500 text-sm mb-1">
            <MapPin className="w-4 h-4 mr-2" />
            {t('fair-rental-price.marketComparison')}
          </div>
          <div className={`text-lg font-bold ${
            marketLabel === 'below' ? 'text-green-700' :
            marketLabel === 'above' ? 'text-red-700' : 'text-gray-800'
          }`}>
            {t(`fair-rental-price.market.${marketLabel}`)}
          </div>
        </div>
      </div>

      {/* Payback block */}
      {result.paybackYears > 0 && (
        <div className="mb-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2 text-teal-600" />
            {t('fair-rental-price.paybackTitle')}
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-teal-50 rounded-lg p-4">
              <div className="text-sm text-teal-800 mb-1">{t('fair-rental-price.payback')}</div>
              <div className="text-3xl font-bold text-teal-700">
                {formatFixed(result.paybackYears, 1)} <span className="text-lg">{yearsWord}</span>
              </div>
            </div>
            <div className="bg-cyan-50 rounded-lg p-4">
              <div className="text-sm text-cyan-800 mb-1">{t('fair-rental-price.yield')}</div>
              <div className="text-3xl font-bold text-cyan-700">
                {formatFixed(result.yieldPercent, 2)}<span className="text-lg">%</span>
              </div>
              <div className="text-xs text-cyan-700 mt-1">{t('fair-rental-price.yieldNote')}</div>
            </div>
          </div>
          <div className="mt-4 text-sm text-gray-600 flex items-start">
            <Info className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
            <span>{t('fair-rental-price.paybackInfo')}</span>
          </div>
        </div>
      )}

      {/* Recommendation */}
      <div className="mb-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{t('fair-rental-price.recommendTitle')}</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="border border-teal-200 rounded-lg p-4">
            <div className="font-medium text-teal-800 mb-2">{t('fair-rental-price.longTerm')}</div>
            <div className="text-2xl font-bold text-teal-700">{formatCurrency(result.monthly)}</div>
            <div className="text-xs text-gray-500 mt-1">{t('fair-rental-price.perMonth')}</div>
            <div className="text-sm text-gray-600 mt-2">{t('fair-rental-price.longTermDesc')}</div>
          </div>
          <div className="border border-cyan-200 rounded-lg p-4">
            <div className="font-medium text-cyan-800 mb-2">{t('fair-rental-price.shortTerm')}</div>
            <div className="text-2xl font-bold text-cyan-700">
              {formatCurrency(result.dailyMin)} — {formatCurrency(result.dailyMax)}
            </div>
            <div className="text-xs text-gray-500 mt-1">{t('fair-rental-price.perDay')}</div>
            <div className="text-sm text-gray-600 mt-2">{t('fair-rental-price.shortTermDesc')}</div>
          </div>
        </div>
      </div>

      {/* Export */}
      <div className="mb-8">
        <ExportButtons data={generateExportData()} filename="fair-rental-price" />
      </div>

      {/* Info */}
      <div className="mb-8 bg-gray-50 rounded-xl p-4 text-sm text-gray-600">
        <Info className="w-4 h-4 inline mr-1" />
        {t('fair-rental-price.infoNote')}
      </div>

      {/* FAQ */}
      <MethodologySection calculatorId="fair-rental-price" />
      <FAQSection
        items={[
          { question: t('fair-rental-price.faq.q1'), answer: t('fair-rental-price.faq.a1') },
          { question: t('fair-rental-price.faq.q2'), answer: t('fair-rental-price.faq.a2') },
          { question: t('fair-rental-price.faq.q3'), answer: t('fair-rental-price.faq.a3') },
          { question: t('fair-rental-price.faq.q4'), answer: t('fair-rental-price.faq.a4') },
          { question: t('fair-rental-price.faq.q5'), answer: t('fair-rental-price.faq.a5') },
        ]}
      
          sources={getSources('fair-rental-price')}
        />

      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <EmbedWidget calculatorId="fair-rental-price" calculatorTitle={t('fair-rental-price.heading')} />
      <LastUpdated calculatorId="fair-rental-price" />
    </div>
  );
}
