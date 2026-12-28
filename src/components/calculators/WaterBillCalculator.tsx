import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Droplets, Calculator, MapPin, Users, Info, AlertTriangle, TrendingUp, Waves, BarChart3 } from 'lucide-react';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { FAQSection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { EmbedWidget } from '../ui/EmbedWidget';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { TaxPieChart } from '../ui/ChartComponents';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { NextSteps } from '../ui/NextSteps';

/**
 * Тарифы для населения (1 группа потребителей), ₸/м³ с НДС 16% — сверено
 * 25.12.2026 по приказам ДКРЕМ и сайтам водоканалов (актуальные значения — у cityTariffs), с 01.01.2027:
 * - Алматы («Алматы Су», almatysu.kz): 185,60 и 132,03, единый тариф — приказы № 104-ОД и № 105-ОД
 *   от 24.09.2026; 01.10–31.12.2026 было 178,06 и 119,46.
 * - Астана («Астана су арнасы»): 143,24 и 164,37 — приказ № 105-ОД от 25.11.2025, приложение 1
 *   (gov.kz/org/krem/documents/details/928890); 01.04–31.12.2026 было 119,36 и 127,41.
 * - Шымкент («Водные ресурсы – Маркетинг», wrm.kz): вода 126,36 — приказ № 96 от 30.11.2026 (приостановил
 *   тариф № 75 до 31.12.2027), отведение 73,25 — приказ № 75 от 02.10.2026; 10.10–31.12.2026 было 111,44 и 62,41.
 * ⚠️ С 01.07.2027 вода в Шымкенте — 125,81 (без счётчика 612,33); отведение — новый приказ.
 * Прежние ступени 103/123,6/154,49/205,99 и 89,40…178,80 ₸ не совпадали ни с
 * одним действующим приказом, водоотведение в Астане было занижено в 2,6 раза.
 */
interface CityTariff {
  id: string;
  nameKey: string;
  waterRate: number;
  sewerageRate: number;
  /** Плата без прибора учёта, ₸ на человека в месяц (с НДС), где её публикует водоканал. */
  noMeter?: { water: number; sewerage: number; hotSewerage: number };
}

export default function WaterBillCalculator() {
  const { t } = useTranslation('calculators');
  const [city, setCity] = useState<string>('almaty');
  const [waterConsumption, setWaterConsumption] = useState<string>('5');
  const [residentsCount, setResidentsCount] = useState<string>('1');
  const [hasMeter, setHasMeter] = useState<boolean>(true);
  // Горячая вода тоже уходит в канализацию: водоканал берёт водоотведение с холодной И горячей воды.
  // Сам подогрев оплачивают теплоснабжающей организации — здесь его нет.
  const [hotWater, setHotWater] = useState<string>('0');
  const [hasHotSupply, setHasHotSupply] = useState<boolean>(true);
  // «Другой город»: единого справочника нет — тариф берут из квитанции.
  const [customWaterRate, setCustomWaterRate] = useState<string>('100');
  const [customSewerageRate, setCustomSewerageRate] = useState<string>('60');

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через useState(нули) +
  // useEffect: пререндер сохраняет страницу с числами, и первый клиентский
  // рендер обязан выдать те же числа — иначе гидратация падает (#418/#425).
  const EMPTY_RESULTS = {
    coldWaterAmount: 0,
    sewerageAmount: 0,
    totalAmount: 0,
    consumptionPerPerson: 0,
    averageRate: 0,
    recommendationKey: ''
  };

  const cityTariffs: CityTariff[] = [
    // Тарифы 1-й группы (население) с НДС 16%, с 01.01.2027, сверка 25.12.2026:
    // Алматы — ГКП «Алматы Су»: без НДС 160,00 / 113,82; без счётчика 2 784,00 + 1 980,47 ₸ на человека
    //   и 415,89 ₸ за отведение горячей воды (almatysu.kz/novosti-news.html);
    // Астана — ГКП «Астана су арнасы»: без НДС 123,48 / 141,70 (приказ № 105-ОД, приложение 1). Приказ № 21-ОД
    //   от 25.06.2026 изменил только техническую воду. 21.12.2026 прошли слушания по корректировке (+0,03–0,07%);
    // Шымкент — ТОО «Водные ресурсы – Маркетинг»: без НДС 108,93 / 63,15; без счётчика 614,99 (4,867 м³)
    //   + 356,50 ₸ на человека и 233,96 ₸ за отведение горячей воды (3,194 м³), wrm.kz/rus/tariff.html.
    { id: 'almaty', nameKey: 'calculators:water.cityAlmaty', waterRate: 185.60, sewerageRate: 132.03, noMeter: { water: 2784.00, sewerage: 1980.47, hotSewerage: 415.89 } },
    { id: 'astana', nameKey: 'calculators:water.cityAstana', waterRate: 143.24, sewerageRate: 164.37 },
    { id: 'shymkent', nameKey: 'calculators:water.cityShymkent', waterRate: 126.36, sewerageRate: 73.25, noMeter: { water: 614.99, sewerage: 356.50, hotSewerage: 233.96 } },
    {
      id: 'other',
      nameKey: 'calculators:water.otherRegions',
      waterRate: parseFloat(customWaterRate) || 0,
      sewerageRate: parseFloat(customSewerageRate) || 0,
    },
  ];

  const calculateWaterBill = () => {
    const totalConsumption = parseFloat(waterConsumption) || 0;
    const residents = parseInt(residentsCount) || 1;

    if (totalConsumption <= 0 || residents <= 0) {
      return EMPTY_RESULTS;
    }

    const selectedCity = cityTariffs.find(c => c.id === city);
    if (!selectedCity) return EMPTY_RESULTS;

    const consumptionPerPerson = totalConsumption / residents;
    // Без счётчика водоканал берёт фиксированную плату на человека, объём не важен.
    const byNorm = !hasMeter && !!selectedCity.noMeter;
    const hot = Math.max(0, parseFloat(hotWater) || 0);
    const rawCold = byNorm ? residents * selectedCity.noMeter!.water : totalConsumption * selectedCity.waterRate;
    const rawSewerage = byNorm
      ? residents * (selectedCity.noMeter!.sewerage + (hasHotSupply ? selectedCity.noMeter!.hotSewerage : 0))
      : (totalConsumption + hot) * selectedCity.sewerageRate;
    // Строки округляются до суммирования: раньше 383 + 238 показывались с итогом 620.
    const coldWaterAmount = Math.round(rawCold);
    const sewerageAmount = Math.round(rawSewerage);

    const totalAmount = coldWaterAmount + sewerageAmount;
    // Средний тариф — из неокруглённых сумм на весь объём (холодная + горячая), иначе 5 м³ в Алматы
    // по тарифам 2026 года давали 297,40 вместо 178,06 + 119,46 = 297,52.
    const averageRate = (rawCold + rawSewerage) / (totalConsumption + (byNorm ? 0 : hot));

    let recommendationKey = '';
    if (consumptionPerPerson > 10) {
      recommendationKey = 'calculators:water.recommendationVeryHigh';
    } else if (consumptionPerPerson > 5) {
      recommendationKey = 'calculators:water.recommendationHigh';
    } else if (consumptionPerPerson < 2) {
      recommendationKey = 'calculators:water.recommendationLow';
    } else {
      recommendationKey = 'calculators:water.recommendationNormal';
    }

    return {
      coldWaterAmount: Math.round(coldWaterAmount),
      sewerageAmount: Math.round(sewerageAmount),
      totalAmount: Math.round(totalAmount),
      consumptionPerPerson: Number(consumptionPerPerson.toFixed(2)),
      averageRate: Number(averageRate.toFixed(2)),
      recommendationKey
    };
  };

  // Синхронный расчёт: значения готовы уже на ПЕРВОМ рендере, поэтому
  // клиентская разметка совпадает с пререндеренной и гидратация проходит.
  const results = useMemo(
    calculateWaterBill,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [city, waterConsumption, residentsCount, hasMeter, hotWater, hasHotSupply, customWaterRate, customSewerageRate]
  );

  const formatNumber = (num: number) => {
    return num.toLocaleString('ru-KZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00A0₸';
  };

  const formatRate = (rate: number) => {
    return rate.toFixed(2).replace('.', ',') + ' ₸/м³';
  };

  const selectedCityData = cityTariffs.find(c => c.id === city);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Droplets className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('water.heading')}</h1>
            <p className="text-gray-600">{t('water.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="water" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('water.consumptionParameters')}</h2>

          <div className="space-y-6">
            <div>
              <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
                <MapPin className="w-4 h-4 inline mr-1" />
                {t('water.cityRegion')}
              </label>
              <select
                id="city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              >
                {cityTariffs.map((cityOption) => (
                  <option key={cityOption.id} value={cityOption.id}>
                    {t(cityOption.nameKey)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('water.coldWaterVolume')}
              </label>
              <RangeSlider
                ariaLabel={t('water.coldWaterVolume')}
                value={parseFloat(waterConsumption) || 0}
                onChange={(val) => setWaterConsumption(String(val))}
                min={0}
                max={50}
                step={0.5}
                formatValue={(v) => `${v} м³`}
                color="#0ea5e9"
              />
              <input
                type="number"
                id="waterConsumption"
                value={waterConsumption}
                onChange={(e) => setWaterConsumption(e.target.value)}
                placeholder={t('water.enterConsumption')}
                step="0.1"
                className="w-full mt-3 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              />
            </div>

            {!(selectedCityData?.noMeter && !hasMeter) && (
              <div>
                <label htmlFor="hotWaterVolume" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('water.hotWaterVolume')}
                </label>
                <input
                  type="number"
                  id="hotWaterVolume"
                  value={hotWater}
                  onChange={(e) => setHotWater(e.target.value)}
                  min="0"
                  step="0.1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <p className="mt-1 text-xs text-gray-500">{t('water.hotWaterHint')}</p>
              </div>
            )}

            <div>
              <label htmlFor="residentsCount" className="block text-sm font-medium text-gray-700 mb-2">
                <Users className="w-4 h-4 inline mr-1" />
                {t('water.residentsCount')}
              </label>
              <input
                type="number"
                id="residentsCount"
                value={residentsCount}
                onChange={(e) => setResidentsCount(e.target.value)}
                placeholder={t('water.residentsPlaceholder')}
                min="1"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              />
            </div>

            {selectedCityData?.noMeter && (
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!hasMeter}
                  onChange={(e) => setHasMeter(!e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">
                  <span className="font-medium">{t('water.noMeterLabel')}</span>
                  <br /><span className="text-gray-500">{t('water.noMeterHint', { water: selectedCityData.noMeter.water.toFixed(2).replace('.', ','), sewerage: selectedCityData.noMeter.sewerage.toFixed(2).replace('.', ',') })}</span>
                </span>
              </label>
            )}

            {selectedCityData?.noMeter && !hasMeter && (
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasHotSupply}
                  onChange={(e) => setHasHotSupply(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">
                  <span className="font-medium">{t('water.hotSupplyLabel')}</span>
                  <br /><span className="text-gray-500">{t('water.hotSupplyHint', { amount: selectedCityData.noMeter.hotSewerage.toFixed(2).replace('.', ',') })}</span>
                </span>
              </label>
            )}

            {city === 'other' ? (
              <div className="bg-blue-50 rounded-lg p-4 space-y-3">
                <p className="text-xs text-blue-800">{t('water.otherTariffHint')}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="customWaterRate" className="block text-xs font-medium text-blue-900 mb-1">
                      {t('water.waterSupply')}, ₸/м³
                    </label>
                    <input
                      type="number"
                      id="customWaterRate"
                      value={customWaterRate}
                      onChange={(e) => setCustomWaterRate(e.target.value)}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label htmlFor="customSewerageRate" className="block text-xs font-medium text-blue-900 mb-1">
                      {t('water.sewerage')}, ₸/м³
                    </label>
                    <input
                      type="number"
                      id="customSewerageRate"
                      value={customSewerageRate}
                      onChange={(e) => setCustomSewerageRate(e.target.value)}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div key="tariffs" className="bg-blue-50 rounded-lg p-4">
                <h3 className="text-sm font-medium text-blue-900 mb-2">
                  {t('water.tariffsFor')} {selectedCityData ? t(selectedCityData.nameKey) : ''}:
                </h3>
                <div className="space-y-1 text-xs text-blue-800">
                  <div>• {t('water.waterSupply')}: <strong>{formatRate(selectedCityData?.waterRate || 0)}</strong></div>
                  <div>• {t('water.sewerage')}: <strong>{formatRate(selectedCityData?.sewerageRate || 0)}</strong></div>
                  <div className="mt-2 text-blue-700">
                    {t(city === 'almaty' ? 'water.almatyTiersSuspended' : city === 'shymkent' ? 'water.shymkentTariffNote' : 'water.flatTariffNote')}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('water.billCalculation')}</h2>

          <div className="space-y-6">
            {waterConsumption && residentsCount && (
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="font-medium text-gray-900 mb-2">{t('water.consumptionIndicators')}</h3>
                <div className="text-sm text-gray-700 space-y-1">
                  <div>{t('water.totalConsumption')}: <strong>{waterConsumption} м³</strong></div>
                  <div>{t('water.consumptionPerPerson')}: <strong>{results.consumptionPerPerson.toLocaleString(NUMBER_LOCALE)} м³</strong></div>
                  <div>{t('water.numberOfResidents')}: <strong>{residentsCount} {t('water.people')}</strong></div>
                </div>
              </div>
            )}

            {/* Диаграмма распределения */}
            {results.totalAmount > 0 && (
              <TaxPieChart
                data={[
                  { name: t('water.coldWater'), value: results.coldWaterAmount },
                  { name: t('water.sewerage'), value: results.sewerageAmount },
                ]}
                title={t('water.paymentStructure')}
              />
            )}

            <div className="space-y-4">
              <div className="flex justify-between items-center py-3 bg-blue-50 rounded-lg px-4">
                <div>
                  <span className="font-medium text-blue-900">{t('water.coldWater')}</span>
                  <div className="text-xs text-blue-600">{results.totalAmount > 0 ? formatRate(selectedCityData?.waterRate || 0) : ''}</div>
                </div>
                <span className="text-lg font-bold text-blue-700">{formatNumber(results.coldWaterAmount)}</span>
              </div>

              <div className="flex justify-between items-center py-3 bg-cyan-50 rounded-lg px-4">
                <div>
                  <span className="font-medium text-cyan-900">{t('water.sewerageService')}</span>
                  <div className="text-xs text-cyan-600">{results.totalAmount > 0 ? formatRate(selectedCityData?.sewerageRate || 0) : ''}</div>
                </div>
                <span className="text-lg font-bold text-cyan-700">{formatNumber(results.sewerageAmount)}</span>
              </div>
            </div>

            <div className="bg-gradient-to-r from-blue-50 to-cyan-50 rounded-lg p-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-lg font-semibold text-gray-900">{t('water.totalPayment')}</span>
                <div className="flex items-center space-x-2">
                  <Waves className="w-6 h-6 text-blue-600" />
                  <span className="text-2xl font-bold text-blue-700">{formatNumber(results.totalAmount)}</span>
                </div>
              </div>
              {waterConsumption && parseFloat(waterConsumption) > 0 && (
                <div className="text-sm text-gray-600">
                  {t('water.averageTariff')}: {formatRate(results.averageRate)} {t('water.forVolumeOf', { volume: ((parseFloat(waterConsumption) || 0) + (selectedCityData?.noMeter && !hasMeter ? 0 : Math.max(0, parseFloat(hotWater) || 0))).toLocaleString(NUMBER_LOCALE) })}
                </div>
              )}
            </div>

            {results.recommendationKey && (
              <div className={`rounded-lg p-4 ${
                results.consumptionPerPerson > 10 ? 'bg-red-50 border border-red-200' :
                results.consumptionPerPerson > 5 ? 'bg-amber-50 border border-amber-200' :
                results.consumptionPerPerson < 2 ? 'bg-green-50 border border-green-200' :
                'bg-blue-50 border border-blue-200'
              }`}>
                <div className="flex items-start space-x-2">
                  <TrendingUp className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                    results.consumptionPerPerson > 10 ? 'text-red-600' :
                    results.consumptionPerPerson > 5 ? 'text-amber-600' :
                    results.consumptionPerPerson < 2 ? 'text-green-600' :
                    'text-blue-600'
                  }`} />
                  <div>
                    <h3 className={`font-medium mb-1 ${
                      results.consumptionPerPerson > 10 ? 'text-red-900' :
                      results.consumptionPerPerson > 5 ? 'text-amber-900' :
                      results.consumptionPerPerson < 2 ? 'text-green-900' :
                      'text-blue-900'
                    }`}>
                      {t('water.waterConsumptionAssessment')}
                    </h3>
                    <p className={`text-sm ${
                      results.consumptionPerPerson > 10 ? 'text-red-800' :
                      results.consumptionPerPerson > 5 ? 'text-amber-800' :
                      results.consumptionPerPerson < 2 ? 'text-green-800' :
                      'text-blue-800'
                    }`}>
                      {t(results.recommendationKey)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Экспорт результатов */}
            {results.totalAmount > 0 && (
              <ExportButtons
                data={{
                  title: t('water.waterPaymentCalculation'),
                  subtitle: selectedCityData ? t(selectedCityData.nameKey) : '',
                  sections: [
                    {
                      title: t('water.calculationParameters'),
                      data: [
                        { label: t('water.waterConsumption'), value: `${waterConsumption} м³` },
                        { label: t('water.residentsCount'), value: residentsCount },
                      ]
                    },
                    {
                      title: t('water.results'),
                      data: [
                        { label: t('water.coldWater'), value: formatNumber(results.coldWaterAmount) },
                        { label: t('water.sewerage'), value: formatNumber(results.sewerageAmount) },
                        { label: t('water.total'), value: formatNumber(results.totalAmount) },
                      ]
                    }
                  ],
                  footer: t('water.calculatedOn')
                }}
                filename="water-bill-calculation"
              />
            )}
          </div>
        </div>
      </div>

      <NextSteps calculatorId="water" />

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('water.tariffComparison')} ({t('water.year2026')})</h2>

        <div className="table-scroll -mx-4 sm:mx-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">{t('water.city')}</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-700">{t('water.waterSupply')}</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-700">{t('water.sewerageLabel')}</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-700">{t('water.totalPerM3')}</th>
              </tr>
            </thead>
            <tbody>
              {cityTariffs.filter(city => city.id !== 'other').map((cityData) => (
                <tr key={cityData.id} className="border-b border-gray-100">
                  <td className="py-3 px-4 font-medium text-gray-900">{t(cityData.nameKey)}</td>
                  <td className="py-3 px-4 text-center text-sm">{formatRate(cityData.waterRate)}</td>
                  <td className="py-3 px-4 text-center text-sm">{formatRate(cityData.sewerageRate)}</td>
                  <td className="py-3 px-4 text-center text-sm font-semibold text-cyan-600">{formatRate(cityData.waterRate + cityData.sewerageRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <div className="flex items-start space-x-2">
            <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-blue-900 mb-1">
                {t('water.tariffsHowTitle')}
              </h3>
              <div className="text-blue-800 text-sm space-y-1">
                <p>• {t('water.tariffsHow1')}</p>
                <p>• {t('water.tariffsHow2')}</p>
                <p>• {t('water.tariffsHow3')}</p>
                <p>• {t('water.principle4')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <CalculatorExamples calculatorId="water-bill" />
      <FAQSection
        items={[
          { question: t('water.faq.q1'), answer: t('water.faq.a1') },
          { question: t('water.faq.q2'), answer: t('water.faq.a2') },
          { question: t('water.faq.q3'), answer: t('water.faq.a3') },
          { question: t('water.faq.q4'), answer: t('water.faq.a4') },
          { question: t('water.faq.q5'), answer: t('water.faq.a5') }
        ]}
        sources={getSources('water')}
      />

      {/* Виджет для встраивания */}
      <ExpertBlock />
      <EmbedWidget
        calculatorId="water"
        calculatorTitle={t('water.title')}
      />
      <LastUpdated calculatorId="water" />
    </div>
  );
}
