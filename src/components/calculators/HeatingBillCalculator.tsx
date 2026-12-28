import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Thermometer, Calculator, MapPin, Home, Info, AlertTriangle, TrendingUp, Calendar, BarChart3 } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { EmbedWidget } from '../ui/EmbedWidget';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { TaxPieChart } from '../ui/ChartComponents';
import { formatFixed } from '../../utils/localeFormat';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { heatingGuide } from '../../data/guides/heating';
import { shyCity } from '../../data/guides/shy';
import { HEATING_TARIFFS } from '../../data/heatingTariffs';

export default function HeatingBillCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [city, setCity] = useState<string>('astana');
  const [heatingArea, setHeatingArea] = useState<string>('60');
  const [hasMeter, setHasMeter] = useState<boolean>(false);
  const [actualConsumption, setActualConsumption] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>('january');

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через
  // useState(нули) + useEffect: пререндер сохраняет страницу уже с числами, и
  // если первый клиентский рендер отдаёт нули — гидратация падает (#418/#425).
  const EMPTY_RESULTS = {
    monthlyAmount: 0,
    seasonalAmount: 0,
    consumption: 0,
    norm: 0,
    tariff: 0,
    byReading: false,
    fixedPerM2: undefined as number | undefined,
    heatingSeasonMonths: 7,
    averageMonthlyRate: 0,
    recommendationKey: '',
    normRatio: 0
  };

  // Тарифы и нормы по городам — src/data/heatingTariffs.ts (общие с разбором guides/heating.ts).
  const cityHeatingData = HEATING_TARIFFS;

  const getMonthNameKey = (monthId: string): string => {
    const monthKeys: { [key: string]: string } = {
      'october': 'calculators:heating.monthOctober',
      'november': 'calculators:heating.monthNovember',
      'december': 'calculators:heating.monthDecember',
      'january': 'calculators:heating.monthJanuary',
      'february': 'calculators:heating.monthFebruary',
      'march': 'calculators:heating.monthMarch',
      'april': 'calculators:heating.monthApril'
    };
    return monthKeys[monthId] || monthId;
  };

  // Выбранный месяц может не входить в сезон другого города (в Шымкенте сезон с ноября) —
  // тогда берём январь, а не «средний норматив» с подписью «за октябрь».
  const cityForMonth = cityHeatingData.find(c => c.id === city);
  const activeMonth = cityForMonth?.monthlyNorms.some(m => m.month === selectedMonth) ? selectedMonth : 'january';

  const calculateHeatingBill = () => {
    const area = parseFloat(heatingArea) || 0;

    if (area <= 0) {
      return EMPTY_RESULTS;
    }

    const selectedCity = cityHeatingData.find(c => c.id === city);
    if (!selectedCity) return EMPTY_RESULTS;

    // hasMeter — в доме есть общедомовой прибор учёта (ОДПУ): от этого зависит тариф. Показание
    // из квитанции необязательно — без него оцениваем по норме. Раньше тариф был один на всех,
    // а без показаний подпись всё равно говорила «Расчёт по показаниям».
    const reading = hasMeter ? parseFloat(actualConsumption) || 0 : 0;
    const monthData = selectedCity.monthlyNorms.find(m => m.month === activeMonth) ?? selectedCity.monthlyNorms[0];
    const tariff = hasMeter
      ? (selectedCity.tariffWithOdpu ?? selectedCity.tariffPerGcal)
      : (selectedCity.tariffNoOdpu ?? selectedCity.tariffPerGcal);
    const fixedPerM2 = !hasMeter ? selectedCity.perM2NoOdpu : undefined;

    let norm = monthData.norm;
    let consumption = area * norm;
    if (reading > 0) {
      consumption = reading;
      norm = reading / area;
    }
    const monthlyAmount = fixedPerM2 ? area * fixedPerM2 : consumption * tariff;

    // Сезон — сумма месяцев по их нормам (раньше средняя норма × число месяцев).
    const seasonalAmount = fixedPerM2
      ? area * fixedPerM2 * selectedCity.monthlyNorms.length
      : selectedCity.monthlyNorms.reduce((s, m) => s + area * m.norm * tariff, 0);

    const averageMonthlyRate = monthlyAmount / area;

    // Оценка — только по показаниям счётчика и относительно норматива ЭТОГО месяца. Раньше норматив сам
    // по себе сравнивался с порогами 0,012/0,020/0,025: январь Алматы (0,0359) по умолчанию получал совет
    // «проблемы с теплоизоляцией», хотя человек ничего не вводил, а октябрь — «отличная энергоэффективность».
    const normRatio = reading > 0 && monthData.norm > 0 ? norm / monthData.norm : 0;
    let recommendationKey = '';
    if (normRatio > 0) {
      if (normRatio > 1.25) recommendationKey = 'calculators:heating.recommendationVeryHigh';
      else if (normRatio > 1.05) recommendationKey = 'calculators:heating.recommendationHigh';
      else if (normRatio < 0.7) recommendationKey = 'calculators:heating.recommendationLow';
      else recommendationKey = 'calculators:heating.recommendationNormal';
    }

    return {
      monthlyAmount: Math.round(monthlyAmount),
      seasonalAmount: Math.round(seasonalAmount),
      consumption: Number(consumption.toFixed(4)),
      norm: Number(norm.toFixed(4)),
      tariff,
      byReading: reading > 0,
      fixedPerM2,
      heatingSeasonMonths: selectedCity.monthlyNorms.length,
      averageMonthlyRate: Number(averageMonthlyRate.toFixed(2)),
      recommendationKey,
      normRatio
    };
  };

  // Синхронный расчёт: значения готовы уже на ПЕРВОМ рендере, поэтому
  // клиентская разметка совпадает с пререндеренной и гидратация проходит.
  const results = useMemo(
    calculateHeatingBill,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [city, heatingArea, hasMeter, actualConsumption, activeMonth]
  );

  const formatNumber = (num: number) => {
    return num.toLocaleString('ru-KZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00A0₸';
  };

  const formatTariff = (tariff: number) => {
    return tariff.toLocaleString('ru-KZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₸/Гкал';
  };

  const formatNorm = (norm: number) => {
    return formatFixed(norm, 4) + ' Гкал/м²';
  };

  const selectedCityData = cityHeatingData.find(c => c.id === city);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-red-500 to-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Thermometer className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('heating.heading')}</h1>
            <p className="text-gray-600">{t('heating.subtitle')}</p>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('heating.calculationParameters')}</h2>

          <div className="space-y-6">
            <div>
              <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
                <MapPin className="w-4 h-4 inline mr-1" />
                {t('heating.cityRegion')}
              </label>
              <select
                id="city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              >
                {cityHeatingData.map((cityOption) => (
                  <option key={cityOption.id} value={cityOption.id}>
                    {t(cityOption.nameKey)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Home className="w-4 h-4 inline mr-1" />
                {t('heating.heatedArea')}
              </label>
              <RangeSlider ariaLabel={t('heating.heatedArea')}
                value={parseFloat(heatingArea) || 0}
                onChange={(val) => setHeatingArea(String(val))}
                min={20}
                max={300}
                step={5}
                formatValue={(v) => `${v} м²`}
                color="#ef4444"
              />
              <input
                type="number"
                id="heatingArea"
                value={heatingArea}
                onChange={(e) => setHeatingArea(e.target.value)}
                placeholder={t('heating.enterArea')}
                step="0.1"
                className="w-full mt-3 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center mb-3">
                <input
                  type="checkbox"
                  id="hasMeter"
                  checked={hasMeter}
                  onChange={(e) => setHasMeter(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="hasMeter" className="ml-2 block text-sm text-gray-700">
                  {t('heating.hasMeter')}
                </label>
              </div>

              {hasMeter && (
                <div>
                  <label htmlFor="actualConsumption" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('heating.actualConsumption')}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id="actualConsumption"
                      value={actualConsumption}
                      onChange={(e) => setActualConsumption(e.target.value)}
                      placeholder={t('heating.enterConsumption')}
                      step="0.0001"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 text-sm">Гкал</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {!(hasMeter && parseFloat(actualConsumption) > 0) && (
              <div>
                <label htmlFor="selectedMonth" className="block text-sm font-medium text-gray-700 mb-2">
                  <Calendar className="w-4 h-4 inline mr-1" />
                  {t('heating.heatingSeason')}
                </label>
                <select
                  id="selectedMonth"
                  value={activeMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                >
                  {selectedCityData?.monthlyNorms.map((monthData) => (
                    <option key={monthData.month} value={monthData.month}>
                      {t(monthData.descriptionKey)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="bg-red-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-red-900 mb-2">
                {t('heating.tariffsFor')} {selectedCityData ? t(selectedCityData.nameKey) : ''}:
              </h3>
              <div className="space-y-1 text-xs text-red-800">
                <div>• {t('heating.tariff')}: <strong>{formatTariff(results.tariff || selectedCityData?.tariffPerGcal || 0)}</strong>{' '}({t(hasMeter ? 'heating.withOdpu' : 'heating.noOdpu')})</div>
                {!hasMeter && selectedCityData?.perM2NoOdpu && (
                  <div>• {t('heating.perM2NoOdpu', { rate: selectedCityData.perM2NoOdpu.toFixed(2).replace('.', ',') })}</div>
                )}
                <div>• {t('heating.averageNorm')}: <strong>{formatNorm(selectedCityData?.averageNorm || 0)}</strong></div>
                <div>• {t('heating.heatingSeasonMonths')}: <strong>{selectedCityData?.monthlyNorms.length || 7} {t('heating.months')}</strong></div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('heating.heatingBillCalculation')}</h2>

          <div className="space-y-6">
            {heatingArea && parseFloat(heatingArea) > 0 && (
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="font-medium text-gray-900 mb-2">{t('heating.calculationParams')}</h3>
                <div className="text-sm text-gray-700 space-y-1">
                  <div>{t('heating.heatedAreaLabel')}: <strong>{heatingArea} м²</strong></div>
                  <div>{t('heating.calculationMethod')}: <strong>{results.byReading ? t('heating.byMeter') : t('heating.byNorms')}</strong></div>
                  {!results.byReading && selectedCityData && (
                    <div>{t('heating.monthlyNorm')}: <strong>{formatNorm(results.norm)}</strong></div>
                  )}
                  <div>{t('heating.consumption')}: <strong>{formatFixed(results.consumption, 4)} Гкал</strong></div>
                </div>
              </div>
            )}

            <div className="bg-gradient-to-r from-red-50 to-orange-50 rounded-lg p-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-lg font-semibold text-gray-900">
                  {results.byReading ? t('heating.calculationByMeter') : `${t('heating.calculationFor')} ${t(getMonthNameKey(activeMonth))}`}
                </span>
                <div className="flex items-center space-x-2">
                  <Thermometer className="w-6 h-6 text-red-600" />
                  <span className="text-2xl font-bold text-red-700">{formatNumber(results.monthlyAmount)}</span>
                </div>
              </div>
              {heatingArea && parseFloat(heatingArea) > 0 && (
                <div className="text-sm text-gray-600">
                  {t('heating.costPerSqm')}: {formatNumber(results.averageMonthlyRate)}
                </div>
              )}
            </div>

            {!results.byReading && results.seasonalAmount > 0 && (
              <div className="border border-gray-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3">{t('heating.seasonalProjection')}</h3>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">{t('heating.forMonthsN', { n: selectedCityData?.monthlyNorms.length || 7 })}</span>
                  <span className="text-xl font-bold text-orange-600">{formatNumber(results.seasonalAmount)}</span>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {t('heating.calculationByAverageNorms')}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">{t('heating.tariffPerGcal')}</span>
                <span className="font-semibold text-gray-900">{formatTariff(results.tariff)}</span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">{t('heating.consumptionNorm')}</span>
                <span className="font-semibold text-gray-900">{formatNorm(results.norm)}</span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-600">{t('heating.heatConsumption')}</span>
                <span className="font-semibold text-gray-900">{formatFixed(results.consumption, 4)} Гкал</span>
              </div>
            </div>

            {results.recommendationKey && (
              <div className={`rounded-lg p-4 ${
                results.normRatio > 1.25 ? 'bg-red-50 border border-red-200' :
                results.normRatio > 1.05 ? 'bg-amber-50 border border-amber-200' :
                results.normRatio < 0.7 ? 'bg-green-50 border border-green-200' :
                'bg-blue-50 border border-blue-200'
              }`}>
                <div className="flex items-start space-x-2">
                  <TrendingUp className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                    results.normRatio > 1.25 ? 'text-red-600' :
                    results.normRatio > 1.05 ? 'text-amber-600' :
                    results.normRatio < 0.7 ? 'text-green-600' :
                    'text-blue-600'
                  }`} />
                  <div>
                    <h3 className={`font-medium mb-1 ${
                      results.normRatio > 1.25 ? 'text-red-900' :
                      results.normRatio > 1.05 ? 'text-amber-900' :
                      results.normRatio < 0.7 ? 'text-green-900' :
                      'text-blue-900'
                    }`}>
                      {t('heating.heatConsumptionAssessment')}
                    </h3>
                    <p className={`text-sm ${
                      results.normRatio > 1.25 ? 'text-red-800' :
                      results.normRatio > 1.05 ? 'text-amber-800' :
                      results.normRatio < 0.7 ? 'text-green-800' :
                      'text-blue-800'
                    }`}>
                      {t(results.recommendationKey)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Диаграмма структуры */}
            {results.monthlyAmount > 0 && (
              <TaxPieChart
                data={[
                  { name: t('heating.heatingPayment'), value: results.monthlyAmount },
                ]}
                title={t('heating.paymentForHeating')}
              />
            )}

            {/* Экспорт результатов */}
            {results.monthlyAmount > 0 && (
              <ExportButtons
                data={{
                  title: t('heating.heatingPaymentCalculation'),
                  subtitle: selectedCityData ? t(selectedCityData.nameKey) : '',
                  sections: [
                    {
                      title: t('heating.calculationParameters'),
                      data: [
                        { label: t('heating.area'), value: `${heatingArea} м²` },
                        { label: t('heating.month'), value: t(getMonthNameKey(activeMonth)) },
                        { label: t('heating.tariff'), value: formatTariff(results.tariff) },
                      ]
                    },
                    {
                      title: t('heating.billCalculation'),
                      data: [
                        { label: t('heating.monthlyCost'), value: formatNumber(results.monthlyAmount) },
                        { label: t('heating.seasonalCost'), value: formatNumber(results.seasonalAmount) },
                      ]
                    }
                  ],
                  footer: t('heating.calculatedOn')
                }}
                filename="heating-bill-calculation"
              />
            )}
          </div>
        </div>
      </div>

      <NextSteps calculatorId="heating" />

      {!hasMeter && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            {t('heating.monthlyNormsFor')} {selectedCityData ? t(selectedCityData.nameKey) : ''}
          </h2>

          <div>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-2">
                {selectedCityData?.monthlyNorms.slice(0, Math.ceil(selectedCityData.monthlyNorms.length / 2)).map((monthData) => (
                  <div key={monthData.month} className={`flex justify-between text-sm py-3 px-4 rounded ${
                    activeMonth === monthData.month ? 'bg-red-100 border border-red-300' : 'bg-gray-50'
                  }`}>
                    <span className="text-gray-700">{t(monthData.descriptionKey)}</span>
                    <span className="font-medium">{formatNorm(monthData.norm)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {selectedCityData?.monthlyNorms.slice(Math.ceil(selectedCityData.monthlyNorms.length / 2)).map((monthData) => (
                  <div key={monthData.month} className={`flex justify-between text-sm py-3 px-4 rounded ${
                    activeMonth === monthData.month ? 'bg-red-100 border border-red-300' : 'bg-gray-50'
                  }`}>
                    <span className="text-gray-700">{t(monthData.descriptionKey)}</span>
                    <span className="font-medium">{formatNorm(monthData.norm)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('heating.tariffComparison')} ({t('heating.year2026')}, {t('heating.noOdpu')})</h2>

        <div className="table-scroll -mx-4 px-2 sm:mx-0 sm:px-0">
          <table className="w-full text-[13px] sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-1 sm:px-4 font-medium text-gray-700">{t('heating.city')}</th>
                <th className="text-center py-3 px-1.5 sm:px-4 font-medium text-gray-700">{t('heating.tableTariff')}</th>
                <th className="text-center py-3 px-1.5 sm:px-4 font-medium text-gray-700">{t('heating.tableNorm')}</th>
                <th className="text-center py-3 px-1.5 sm:px-4 font-medium text-gray-700">{t('heating.tableCost')}</th>
                <th className="text-center py-3 px-1.5 sm:px-4 font-medium text-gray-700">{t('heating.tableSeason')}</th>
              </tr>
            </thead>
            <tbody>
              {cityHeatingData.filter(city => city.id !== 'other').map((cityData) => {
                // Стоимость м² — для дома БЕЗ ОДПУ: нормативы выше действуют именно без прибора учёта, поэтому
                // берём тариф без ОДПУ (а в Караганде — фиксированную плату 195 ₸/м²), а не средний тариф.
                const avgCostPerSqm = cityData.perM2NoOdpu ?? (cityData.tariffNoOdpu ?? cityData.tariffPerGcal) * cityData.averageNorm;
                return (
                  <tr key={cityData.id} className="border-b border-gray-100">
                    <td className="py-3 px-1 sm:px-4 font-medium text-gray-900">{shyCity(t(cityData.nameKey).replace(/^г\.\s|\sқ\.$/g, ''))}</td>
                    <td className="py-3 px-1.5 sm:px-4 text-center">{cityData.perM2NoOdpu ? '—' : (cityData.tariffNoOdpu ?? cityData.tariffPerGcal).toLocaleString('ru-KZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-1.5 sm:px-4 text-center">{formatFixed(cityData.averageNorm, 4)}</td>
                    <td className="py-3 px-1.5 sm:px-4 text-center font-semibold text-red-600">
                      {avgCostPerSqm.toLocaleString('ru-KZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-1.5 sm:px-4 text-center">{cityData.monthlyNorms.length} {t('heating.monthsShort')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <div className="flex items-start space-x-2">
            <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-blue-900 mb-1">
                {t('heating.heatingCalculationPrinciple')}
              </h3>
              <div className="text-blue-800 text-sm space-y-1">
                <p>• <strong>{t('heating.withMeters')}</strong></p>
                <p>• <strong>{t('heating.withoutMeters')}</strong></p>
                <p>• <strong>{t('heating.seasonalDifferences')}</strong></p>
                <p>• <strong>{t('heating.formula')}</strong></p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <PageGuide guide={heatingGuide} />
      <FAQSection
        items={[
          { question: t('heating.faq.q1'), answer: t('heating.faq.a1') },
          { question: t('heating.faq.q2'), answer: t('heating.faq.a2') },
          { question: t('heating.faq.q3'), answer: t('heating.faq.a3') },
          { question: t('heating.faq.q4'), answer: t('heating.faq.a4') },
          { question: t('heating.faq.q5'), answer: t('heating.faq.a5') }
        ]}
        sources={[
          { title: i18n.language === 'kk' ? '«Алматы жылу желілері» — тарифтер' : 'Алматинские тепловые сети — тарифы', url: 'https://alts.kz/tarify/' },
          { title: i18n.language === 'kk' ? '«Астана-Теплотранзит» — тарифтер' : 'Астана-Теплотранзит — тарифы', url: 'https://a-tranzit.kz/' },
          { title: i18n.language === 'kk' ? '«Теплотранзит Қарағанды» — тарифтер' : 'Теплотранзит Караганда — тарифы', url: 'https://teplotranzit.kz/' },
          { title: i18n.language === 'kk' ? '«Қуатжылуорталық-3» (Шымкент) — тарифтер' : 'Қуатжылуорталық-3 (Шымкент) — тарифы', url: 'http://kzho.kz/tariffs' },
        ]}
      />

      {/* Виджет для встраивания */}
      <ExpertBlock />
      <EmbedWidget
        calculatorId="heating"
        calculatorTitle={t('heating.title')}
      />
      <LastUpdated calculatorId="heating" />
    </div>
  );
}
