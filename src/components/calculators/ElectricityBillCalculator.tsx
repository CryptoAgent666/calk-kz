import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Zap, MapPin, Lightbulb } from 'lucide-react';
import { RangeSlider } from '../ui/RangeSlider';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { getSources } from '../../data/calculatorSources';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { electricityGuide } from '../../data/guides/electricity';
import { billByTiers, chargeByTiers, cityTariff, ELECTRICITY_TARIFFS, type TariffTier } from '../../data/electricityTariffs';

type Stove = 'electricStove' | 'gasStove';
const STOVES: { id: Stove; title: string; hint: string }[] = [
  { id: 'electricStove', title: 'electricStove', hint: 'higherThresholds' },
  { id: 'gasStove', title: 'gasStove', hint: 'lowerThresholds' },
];
const FAQ = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Сначала дешёвые города; «Другой город» — среднее, в сравнение не входит */
const COMPARED = ELECTRICITY_TARIFFS.filter((c) => c.id !== 'other').sort((a, b) => a.flat - b.flat);

const number = (value: number, min: number, max = min) =>
  value.toLocaleString(NUMBER_LOCALE, { minimumFractionDigits: min, maximumFractionDigits: max });
const tenge = (value: number) => `${number(Math.round(value), 0)}\u00a0₸`;

/** Оценка — на человека: пороги уровней тоже на человека, и 250 кВт·ч на семью из 4 — это мало */
function assessment(perPerson: number) {
  if (perPerson > 200) return { key: 'recommendationHigh', box: 'bg-red-50 border-red-200 text-red-900', icon: 'text-red-600' };
  if (perPerson > 150) return { key: 'recommendationAboveAverage', box: 'bg-amber-50 border-amber-200 text-amber-900', icon: 'text-amber-600' };
  if (perPerson < 50) return { key: 'recommendationLow', box: 'bg-green-50 border-green-200 text-green-900', icon: 'text-green-600' };
  return { key: 'recommendationModerate', box: 'bg-blue-50 border-blue-200 text-blue-900', icon: 'text-blue-600' };
}

export default function ElectricityBillCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const [cityId, setCityId] = useState('astana');
  const [consumption, setConsumption] = useState('150');
  const [stove, setStove] = useState<Stove>('electricStove');
  const [residents, setResidents] = useState(2);
  const [lone, setLone] = useState(false);

  const kwhUnit = t('common:exportDoc.kwh');
  const city = cityTariff(cityId);
  const kwh = Math.max(0, parseFloat(consumption) || 0);
  const canBeLone = residents === 1 && Boolean(city.lone);
  const tiers = canBeLone && lone ? city.lone![stove] : city[stove];
  const single = tiers.length === 1;

  const charges = useMemo(() => chargeByTiers(tiers, kwh, residents), [tiers, kwh, residents]);
  const total = charges.reduce((sum, c) => sum + c.amount, 0);
  const flatTotal = kwh * city.flat;
  const flatDiff = Math.round(flatTotal) - Math.round(total);

  const perKwh = (rate: number) => `${number(rate, 2, 4)}\u00a0₸/${kwhUnit}`;
  const tierLabel = (tier: TariffTier) => tier.max === Infinity
    ? t('electricity.tierAbove', { min: tier.min * residents })
    : tier.min === 0
      ? t('electricity.tierFirst', { max: tier.max * residents })
      : t('electricity.tierRange', { min: tier.min * residents, max: tier.max * residents });

  const cityName = (city.label ?? city.name)[lang];
  const rating = assessment(kwh / residents);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Zap className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('electricity.heading')}</h1>
            <p className="text-gray-600">{t('electricity.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="electricity" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('electricity.consumptionParameters')}</h2>

          <div className="space-y-6">
            <div>
              <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
                <MapPin className="w-4 h-4 inline mr-1" aria-hidden="true" />
                {t('electricity.cityRegion')}
              </label>
              <select
                id="city"
                value={cityId}
                onChange={(e) => setCityId(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              >
                {ELECTRICITY_TARIFFS.map((c) => (
                  <option key={c.id} value={c.id}>{(c.label ?? c.name)[lang]}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="consumption" className="block text-sm font-medium text-gray-700 mb-2">
                {t('electricity.consumptionVolume')}
              </label>
              <RangeSlider
                ariaLabel={t('electricity.consumptionVolume')}
                value={kwh}
                onChange={(val) => setConsumption(String(val))}
                min={0}
                max={1000}
                step={10}
                formatValue={(v) => `${v} ${kwhUnit}`}
                color="#eab308"
              />
              <div className="relative mt-3">
                <input
                  type="number"
                  inputMode="decimal"
                  id="consumption"
                  value={consumption}
                  onChange={(e) => setConsumption(e.target.value)}
                  placeholder={t('electricity.enterConsumption')}
                  min="0"
                  step="0.1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">{kwhUnit}</span>
                </div>
              </div>
            </div>

            <div>
              <div className="block text-sm font-medium text-gray-700 mb-2">{t('electricity.residentsLabel')}</div>
              <RangeSlider
                ariaLabel={t('electricity.residentsLabel')}
                value={residents}
                onChange={(val) => setResidents(Math.max(1, Math.round(val)))}
                min={1}
                max={10}
                step={1}
                formatValue={(v) => `${v}`}
                color="#eab308"
              />
              <p className="text-xs text-gray-600 mt-1">{t('electricity.residentsHint')}</p>
              {canBeLone && (
                <label className="mt-3 flex items-start gap-3 min-h-[44px] cursor-pointer">
                  <input
                    type="checkbox"
                    id="lone"
                    checked={lone}
                    onChange={(e) => setLone(e.target.checked)}
                    className="mt-0.5 h-5 w-5 flex-shrink-0 rounded border-gray-300"
                  />
                  <span className="text-sm text-gray-800">
                    {t('electricity.loneLabel')}
                    <span className="block text-xs text-gray-600 mt-0.5">{t('electricity.loneHint')}</span>
                  </span>
                </label>
              )}
            </div>

            <div role="group" aria-labelledby="electricity-stove">
              <div id="electricity-stove" className="block text-sm font-medium text-gray-700 mb-3">{t('electricity.stoveType')}</div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {STOVES.map(({ id, title, hint }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={stove === id}
                    onClick={() => setStove(id)}
                    className={`p-3 sm:p-4 rounded-lg border-2 transition-all ${
                      stove === id
                        ? 'border-yellow-500 bg-yellow-50 text-yellow-800'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    <span className="block font-medium">{t(`electricity.${title}`)}</span>
                    <span className="block text-xs text-gray-600 mt-1">{t(`electricity.${hint}`)}</span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-600 mt-2">{t('electricity.stoveHint')}</p>
            </div>

            <div className="bg-blue-50 rounded-lg p-4 text-sm text-blue-900">
              <h3 className="font-medium mb-2">{cityName}</h3>
              {single ? (
                <p>{t('electricity.singleRate')} <strong>{perKwh(city.flat)}</strong></p>
              ) : (
                <ul className="space-y-1">
                  {tiers.map((tier) => (
                    <li key={tier.min}>{tierLabel(tier)}: <strong className="whitespace-nowrap">{perKwh(tier.rate)}</strong></li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-blue-800">
                {city.source ? (
                  <>
                    <span>{t('electricity.tariffSince', { date: city.since })}</span>{' '}
                    <a href={city.source} target="_blank" rel="noopener noreferrer" className="underline">{city.supplier}</a>
                  </>
                ) : t('electricity.averageHint')}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('electricity.billCalculation')}</h2>

          <div className="space-y-6">
            <div className="bg-gradient-to-r from-yellow-50 to-orange-50 rounded-lg p-5 sm:p-6">
              <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1">
                <span className="text-lg font-semibold text-gray-900">{t('electricity.amountToPay')}</span>
                <span className="text-2xl font-bold text-yellow-800 whitespace-nowrap">{tenge(total)}</span>
              </div>
              {kwh > 0 && (
                <p className="mt-2 text-sm text-gray-700">
                  {t('electricity.averageRate', { rate: number(total / kwh, 2) })}
                </p>
              )}
            </div>

            {!single && charges.length > 0 && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">{t('electricity.calculationBreakdown')}</h3>
                <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
                  {charges.map((c) => (
                    <li key={c.tier} className="flex justify-between items-start gap-3 p-4">
                      <div>
                        <div className="font-medium text-gray-900">{t('electricity.level')} {c.tier}</div>
                        <div className="text-sm text-gray-600">{number(c.kwh, 0, 1)} {kwhUnit} × {number(c.rate, 2, 4)}&nbsp;₸</div>
                      </div>
                      <div className="font-bold text-gray-900 whitespace-nowrap">{number(c.amount, 2)}&nbsp;₸</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!single && kwh > 0 && (
              <div className={`rounded-lg border p-4 ${flatDiff < 0 ? 'bg-green-50 border-green-200 text-green-900' : 'bg-gray-50 border-gray-200 text-gray-800'}`}>
                <div className="flex flex-wrap justify-between items-baseline gap-x-3">
                  <h3 className="font-medium">{t('electricity.flatTitle', { rate: number(city.flat, 2) })}</h3>
                  <span className="font-bold whitespace-nowrap">{tenge(flatTotal)}</span>
                </div>
                <p className="mt-1 text-sm">
                  {flatDiff === 0
                    ? t('electricity.flatSame')
                    : t(flatDiff < 0 ? 'electricity.flatCheaper' : 'electricity.flatDearer', { diff: number(Math.abs(flatDiff), 0) })}
                </p>
              </div>
            )}

            {kwh > 0 && (
              <div className={`rounded-lg border p-4 flex items-start gap-2 ${rating.box}`}>
                <Lightbulb className={`w-5 h-5 flex-shrink-0 mt-0.5 ${rating.icon}`} aria-hidden="true" />
                <p className="text-sm">{t(`electricity.${rating.key}`)}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <NextSteps calculatorId="electricity" />

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('electricity.comparisonHeading')}</h2>
        <p className="text-sm text-gray-600 mb-4">
          {t(stove === 'electricStove' ? 'electricity.comparisonIntroElectric' : 'electricity.comparisonIntroGas')}
        </p>
        <div className="table-scroll -mx-2 px-2">
          <table id="electricity-cities" className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="text-left py-2 pr-1 sm:pr-3 font-semibold">{t('electricity.city')}</th>
                {['level1', 'level2', 'level3'].map((key) => (
                  <th key={key} scope="col" className="text-right py-2 px-1 sm:px-3 font-semibold whitespace-nowrap">{t(`electricity.${key}`)}</th>
                ))}
                <th scope="col" className="text-right py-2 pl-1 sm:pl-3 font-semibold">{t('electricity.yourBill')}</th>
              </tr>
            </thead>
            <tbody>
              {COMPARED.map((c) => {
                const own = c.id === cityId;
                return (
                  <tr key={c.id} aria-current={own || undefined} className={`border-b border-gray-100 ${own ? 'bg-yellow-50' : ''}`}>
                    <th scope="row" className="text-left py-2 pr-1 sm:pr-3 font-medium text-gray-900 hyphens-auto break-words">{c.name[lang]}</th>
                    {c[stove].length === 1 ? (
                      <td colSpan={3} className="py-2 px-1 sm:px-3 text-center text-gray-800">
                        <span className="tabular-nums">{number(c.flat, 2)}</span>
                        <span className="block text-xs text-gray-500">{t('electricity.noLevels')}</span>
                      </td>
                    ) : c[stove].map((tier) => (
                      <td key={tier.min} className="py-2 px-1 sm:px-3 text-right text-gray-800 tabular-nums whitespace-nowrap">
                        {number(tier.rate, 2)}
                        <span className="block text-xs text-gray-500">{tier.max === Infinity ? `>${tier.min}` : `${tier.min}–${tier.max}`}</span>
                      </td>
                    ))}
                    <td className="py-2 pl-1 sm:pl-3 text-right font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                      {kwh > 0 ? number(Math.round(billByTiers(c[stove], kwh, residents)), 0) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gray-600">{t('electricity.comparisonNote')}</p>
      </div>

      <PageGuide guide={electricityGuide} />
      <CalculatorExamples calculatorId="electricity" />
      <MethodologySection calculatorId="electricity" />
      <FAQSection
        items={FAQ.map((i) => ({ question: t(`electricity.faq.q${i}`), answer: t(`electricity.faq.a${i}`) }))}
        sources={getSources('electricity')}
      />

      {total > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('electricity.exportDoc.title'),
              subtitle: cityName,
              sections: [
                {
                  title: t('common:exportDoc.results'),
                  data: [
                    { label: t('electricity.exportDoc.consumption'), value: `${number(kwh, 0, 1)} ${kwhUnit}` },
                    { label: t('electricity.residentsLabel'), value: String(residents) },
                    ...(single ? [] : charges.map((c) => ({
                      label: `${t('electricity.level')} ${c.tier}: ${number(c.kwh, 0, 1)} × ${number(c.rate, 2, 4)}\u00a0₸`,
                      value: `${number(c.amount, 2)}\u00a0₸`,
                    }))),
                    { label: t('electricity.exportDoc.toPay'), value: tenge(total) },
                  ]
                }
              ],
              footer: t('common:buttons.calculatedOn')
            }}
            filename="electricity-bill-calculation"
          />
        </div>
      )}

      <ExpertBlock />
      <EmbedWidget
        calculatorId="electricity"
        calculatorTitle={t('electricity.heading')}
      />
      <LastUpdated calculatorId="electricity" />
    </div>
  );
}
