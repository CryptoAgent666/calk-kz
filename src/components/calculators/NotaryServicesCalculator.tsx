import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TopNote } from '../ui/TopNote';
import { FileSignature, Calculator, Users, Building, MapPin, Info, AlertTriangle, BarChart3 } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { PageGuide } from '../ui/PageGuide';
import { notaryGuide } from '../../data/guides/notary';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { TaxPieChart } from '../ui/ChartComponents';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { MRP } from '../../data/budgetConstants';

export default function NotaryServicesCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [serviceType, setServiceType] = useState<string>('apartment-sale');
  const [partyTypes, setPartyTypes] = useState<'both-individuals' | 'mixed' | 'both-legal'>('both-individuals');
  const [areRelated, setAreRelated] = useState<boolean>(false);
  const [location, setLocation] = useState<'city' | 'rural'>('city');
  // Покупка в городе за счёт ипотечного жилищного займа — 4 МРП (приказ № 533, п. 2 пп. 1, абзац
  // девятый в ред. приказа № 195 от 26.02.2026). Раньше такой ставки не было: 12 МРП вместо 4.
  const [isMortgage, setIsMortgage] = useState<boolean>(false);
  const [propertyValue, setPropertyValue] = useState<string>('15000000');

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через
  // useState(нули) + useEffect: пререндер сохраняет страницу уже с числами, и
  // если первый клиентский рендер отдаёт нули — гидратация падает (#418/#425).
  const EMPTY_RESULTS = {
    stateFee: 0,
    technicalServiceFee: 0,
    totalCost: 0,
    description: '',
    hasPropertyValue: false,
    percentageFee: false,
    percentageRate: 0
  };

  // МРП текущего года — из закона о бюджете (data/budgetConstants)

  // Тариф удостоверения отчуждения НЕДВИЖИМОСТИ (в МРП), Приказ МЮ РК №533, с 01.01.2026.
  // Порог стоимости — 30 МРП (2027: 140 790 ₸). В ГОРОДЕ ставка для физлиц зависит от стоимости
  // (≤30 / >30 МРП); для юрлица — флэт 17. В СЕЛЕ все ставки флэтовые (тиров по стоимости нет):
  // родственники 1.5, прочие физлица 2.7, юрлицо 3. Сверено по notariat.kz + Нотар. палата Астаны.
  const REAL_ESTATE_VALUE_THRESHOLD_MRP = 30;
  const MORTGAGE_CITY_MRP = 4;
  const REAL_ESTATE_TARIFF_MRP = {
    city: {
      upTo30: { related: 3, individuals: 8, legal: 17 },
      over30: { related: 7, individuals: 12, legal: 17 },
    },
    rural: { related: 1.5, individuals: 2.7, legal: 3 },
  };

  // С 01.01.2026 (приказ Министра юстиции РК №533 от 27.09.2025, adilet V2500036957)
  // у частных нотариусов действует ЕДИНЫЙ тариф: прежнее деление на «госпошлину» и
  // «технические услуги» (УПТХ) упразднено. Ставки даны в МРП по категориям сторон:
  //   relatedFee  — близкие родственники (дети, супруг(а), родители, родные братья/сёстры, внуки)
  //   stateFee    — прочие физические лица
  //   legalFee    — если хотя бы одна сторона юридическое лицо
  // technicalFee оставлен = 0 для совместимости со структурой результата (двухчастного сбора больше нет).
  const notaryServices = {
    'apartment-sale': {
      name: t('notary.apartmentSale'),
      // Отчуждение недвижимости — тариф зависит от местности (город/село) и стоимости
      // (порог 30 МРП); расчёт в calculateNotaryCost через REAL_ESTATE_TARIFF_MRP (Приказ №533).
      isRealEstate: true,
      stateFee: { individuals: 12, mixed: 17, legal: 17 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      relatedFee: 7,
      hasPropertyValue: true
    },
    'car-sale': {
      name: t('notary.carSale'),
      // Отчуждение транспортных средств.
      stateFee: { individuals: 10, mixed: 12, legal: 12 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      relatedFee: 4,
      hasPropertyValue: false
    },
    'will': {
      name: t('notary.will'),
      // Удостоверение завещания — 3 МРП (единая ставка).
      stateFee: { individuals: 3, mixed: 3, legal: 3 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      hasPropertyValue: false
    },
    'inheritance': {
      name: t('notary.inheritance'),
      // Выдача свидетельства о праве на наследство — фиксированно 4 МРП
      // (процентной надбавки от стоимости имущества в новой системе нет).
      stateFee: { individuals: 4, mixed: 4, legal: 4 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      hasPropertyValue: false
    },
    // Приказ № 533, п. 2 пп. 13–15: доверенность на авто без права продажи — 2 МРП,
    // на пользование и распоряжение имуществом — 2,5 МРП, прочие — 1,1 (физлица) / 2,5 (юрлица).
    // Раньше была одна «доверенность» за 1,1 МРП, подписанная в примерах как генеральная.
    'poa-property': {
      name: t('notary.poaProperty'),
      stateFee: { individuals: 2.5, mixed: 2.5, legal: 2.5 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      hasPropertyValue: false
    },
    'poa-car': {
      name: t('notary.poaCar'),
      stateFee: { individuals: 2, mixed: 2, legal: 2 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      hasPropertyValue: false
    },
    'power-of-attorney': {
      name: t('notary.powerOfAttorney'),
      stateFee: { individuals: 1.1, mixed: 2.5, legal: 2.5 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      hasPropertyValue: false
    },
    'copy-certification': {
      name: t('notary.copyCertification'),
      // Свидетельствование верности копий за страницу: физлица — 0.1 МРП, юрлица — 0.17 МРП.
      stateFee: { individuals: 0.1, mixed: 0.17, legal: 0.17 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      hasPropertyValue: false
    },
    'marriage-contract': {
      name: t('notary.marriageContract'),
      // Брачный контракт — 10 МРП.
      stateFee: { individuals: 10, mixed: 10, legal: 10 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      hasPropertyValue: false
    },
    'agreement-certification': {
      name: t('notary.agreementCertification'),
      // Договоры аренды, займа, соглашения о разделе имущества, алименты и т.п. — 10 МРП.
      stateFee: { individuals: 10, mixed: 10, legal: 10 },
      technicalFee: { individuals: 0, mixed: 0, legal: 0 },
      hasPropertyValue: false
    }
  };

  const calculateNotaryCost = () => {
    const service = notaryServices[serviceType as keyof typeof notaryServices];
    if (!service) return EMPTY_RESULTS;

    // Недвижимость: тариф зависит от местности (город/село) и стоимости (порог 30 МРП).
    if ((service as { isRealEstate?: boolean }).isRealEstate) {
      const isLegalInvolved = partyTypes === 'both-legal' || partyTypes === 'mixed';
      const isRelatedIndividuals = areRelated && partyTypes === 'both-individuals';
      const pickRate = (tier: { related: number; individuals: number; legal: number }) =>
        isLegalInvolved ? tier.legal : isRelatedIndividuals ? tier.related : tier.individuals;

      let rateMrp: number;
      if (location === 'rural') {
        // В селе ставка флэтовая — не зависит от стоимости.
        rateMrp = pickRate(REAL_ESTATE_TARIFF_MRP.rural);
      } else {
        const value = parseFloat(propertyValue) || 0;
        const cityTier = value <= REAL_ESTATE_VALUE_THRESHOLD_MRP * MRP
          ? REAL_ESTATE_TARIFF_MRP.city.upTo30
          : REAL_ESTATE_TARIFF_MRP.city.over30;
        rateMrp = pickRate(cityTier);
        if (isMortgage) rateMrp = Math.min(rateMrp, MORTGAGE_CITY_MRP);
      }

      const fee = Math.round(rateMrp * MRP);
      return {
        stateFee: fee,
        technicalServiceFee: 0,
        totalCost: fee,
        description: service.name,
        hasPropertyValue: true,
        percentageFee: false,
        percentageRate: 0,
      };
    }

    // Map UI party types to data-keys used in rate tables
    const partyKey: 'individuals' | 'mixed' | 'legal' =
      partyTypes === 'both-individuals' ? 'individuals'
      : partyTypes === 'both-legal' ? 'legal'
      : 'mixed';

    // Единый тариф (приказ № 533, с 2026 года). Для близких родственников применяется отдельная фиксированная
    // ставка (если она предусмотрена для данного действия), а не процентная скидка.
    const relatedFee = (service as { relatedFee?: number }).relatedFee;
    const stateFeeRate =
      areRelated && partyTypes === 'both-individuals' && relatedFee !== undefined
        ? relatedFee
        : service.stateFee[partyKey];
    const technicalFeeRate = service.technicalFee[partyKey];

    const stateFee = stateFeeRate * MRP;
    const technicalServiceFee = technicalFeeRate * MRP;

    const totalCost = stateFee + technicalServiceFee;

    return {
      stateFee: Math.round(stateFee),
      technicalServiceFee: Math.round(technicalServiceFee),
      totalCost: Math.round(totalCost),
      description: service.name,
      hasPropertyValue: service.hasPropertyValue || false,
      percentageFee: false,
      percentageRate: 0
    };
  };

  // Синхронный расчёт: значения готовы уже на ПЕРВОМ рендере, поэтому
  // клиентская разметка совпадает с пререндеренной и гидратация проходит.
  const results = useMemo(
    calculateNotaryCost,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [serviceType, partyTypes, areRelated, location, propertyValue, isMortgage, t, i18n.language]
  );

  const formatNumber = (num: number) => {
    return num.toLocaleString('ru-KZ') + '\u00A0₸';
  };

  const formatMRP = (mrpAmount: number) => {
    return `${mrpAmount.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 2 })} ${i18n.language === 'kk' ? 'АЕК' : 'МРП'} (${formatNumber(mrpAmount * MRP)})`;
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <FileSignature className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('notary.heading')}</h1>
            <p className="text-gray-600">{t('notary.subtitle')}</p>
          </div>
        </div>
      </div>

      <TopNote className="mb-8 bg-blue-50 border border-blue-200 rounded-xl p-6">
        <div className="flex items-start space-x-3">
          <Info className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-semibold text-blue-900 mb-2">
              {t('notary.dualStructure')}
            </h2>
            <p className="text-blue-800">
              {t('notary.dualStructureDesc')}
            </p>
          </div>
        </div>
      </TopNote>

      <QuickAnswer calculatorId="notary" />
      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('notary.serviceParameters')}</h2>

          <div className="space-y-6">
            <div>
              <label htmlFor="serviceType" className="block text-sm font-medium text-gray-700 mb-2">
                {t('notary.serviceType')}
              </label>
              <select
                id="serviceType"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              >
                {Object.entries(notaryServices).map(([key, service]) => (
                  <option key={key} value={key}>
                    {service.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                {t('notary.participants')}
              </label>
              <div className="space-y-2">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="partyTypes"
                    value="both-individuals"
                    checked={partyTypes === 'both-individuals'}
                    onChange={(e) => setPartyTypes(e.target.value as any)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-700">
                    <Users className="w-4 h-4 inline mr-1" />
                    {t('notary.bothIndividuals')}
                  </span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="partyTypes"
                    value="mixed"
                    checked={partyTypes === 'mixed'}
                    onChange={(e) => setPartyTypes(e.target.value as any)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-700">
                    {t('notary.mixed')}
                  </span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="partyTypes"
                    value="both-legal"
                    checked={partyTypes === 'both-legal'}
                    onChange={(e) => setPartyTypes(e.target.value as any)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-700">
                    <Building className="w-4 h-4 inline mr-1" />
                    {t('notary.bothLegal')}
                  </span>
                </label>
              </div>
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="areRelated"
                checked={areRelated}
                onChange={(e) => setAreRelated(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="areRelated" className="ml-2 block text-sm text-gray-700">
                {t('notary.related')}
              </label>
            </div>

            {serviceType === 'apartment-sale' && location === 'city' && (
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="isMortgage"
                  checked={isMortgage}
                  onChange={(e) => setIsMortgage(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="isMortgage" className="ml-2 block text-sm text-gray-700">
                  {t('notary.mortgage')}
                </label>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                {t('notary.location')}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setLocation('city')}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    location === 'city'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-600'
                  }`}
                >
                  <Building className="w-5 h-5 mx-auto mb-1" />
                  <div className="text-sm font-medium">{t('notary.city')}</div>
                </button>
                <button
                  onClick={() => setLocation('rural')}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    location === 'rural'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-600'
                  }`}
                >
                  <MapPin className="w-5 h-5 mx-auto mb-1" />
                  <div className="text-sm font-medium">{t('notary.rural')}</div>
                </button>
              </div>
            </div>

            {results.hasPropertyValue && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('notary.propertyValue')}
                </label>
                <RangeSlider
                ariaLabel={t('notary.propertyValue')}
                  value={parseFloat(propertyValue) || 0}
                  onChange={(val) => setPropertyValue(String(val))}
                  min={100000}
                  max={100000000}
                  step={100000}
                  formatValue={(v) => `${v.toLocaleString(NUMBER_LOCALE)}\u00A0₸`}
                  color="#8b5cf6"
                />
                <div className="relative mt-3">
                  <input
                    type="number"
                    id="propertyValue"
                    value={propertyValue}
                    onChange={(e) => setPropertyValue(e.target.value)}
                    placeholder={t('notary.propertyValuePlaceholder')}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">₸</span>
                  </div>
                </div>
                {results.percentageFee && (
                  <p className="text-xs text-blue-600 mt-1">
                    {t('notary.additionalPercentage')} {results.percentageRate}% {t('notary.ofPropertyValue')}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  {t('notary.realEstateHint')}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('notary.serviceCost')}</h2>

          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-medium text-gray-900 mb-1">{t('notary.service')}</h3>
              <p className="text-gray-700 text-sm">{results.description}</p>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center py-3 bg-blue-50 rounded-lg px-4">
                <div>
                  <span className="font-medium text-blue-900">{t('notary.stateFeeLabel')}</span>
                  <div className="text-xs text-blue-600">{t('notary.stateFeeDesc')}</div>
                </div>
                <span className="text-lg font-bold text-blue-700">{formatNumber(results.stateFee)}</span>
              </div>

              {/* С 01.01.2026 деление на госпошлину и технические услуги (УПТХ) упразднено —
                  действует единый тариф. Строка показывается только если плата за УПТХ ненулевая. */}
              {results.technicalServiceFee > 0 && (
                <div className="flex justify-between items-center py-3 bg-orange-50 rounded-lg px-4">
                  <div>
                    <span className="font-medium text-orange-900">{t('notary.technicalServicesLabel')}</span>
                    <div className="text-xs text-orange-600">{t('notary.technicalServicesDesc')}</div>
                  </div>
                  <span className="text-lg font-bold text-orange-700">{formatNumber(results.technicalServiceFee)}</span>
                </div>
              )}
            </div>

            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-lg p-4">
              <div className="flex justify-between items-center">
                <span className="text-lg font-semibold text-gray-900">{t('notary.totalCost')}</span>
                <div className="flex items-center space-x-2">
                  <span className="text-xl font-bold text-emerald-700">{formatNumber(results.totalCost)}</span>
                </div>
              </div>
              <div className="text-sm text-gray-600 mt-1">{t('notary.totalToPay')}</div>
            </div>

            {areRelated && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-start space-x-2">
                  <Info className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-medium text-green-900">{t('notary.relatedDiscount')}</h3>
                    <p className="text-green-800 text-sm">
                      {t('notary.relatedDiscountDesc')}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('notary.popularServices')}</h2>

        <div className="table-scroll -mx-4 px-2 sm:mx-0 sm:px-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-1.5 sm:px-4 text-sm font-medium text-gray-700">{t('notary.serviceColumn')}</th>
                <th className="text-center py-3 px-1.5 sm:px-4 text-sm font-medium text-gray-700">{t('notary.stateFeeColumn')}</th>
                <th className="text-right py-3 px-1.5 sm:px-4 text-sm font-medium text-gray-700">{t('notary.totalColumn')}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="py-3 px-1.5 sm:px-4 text-sm text-gray-900">
                  {t('notary.apartmentSaleExample')}<br />
                  <span className="text-xs text-gray-500">{t('notary.cityIndividualsNotRelated')}</span>
                </td>
                <td className="py-3 px-1.5 sm:px-4 text-center text-sm">{formatMRP(12)}</td>
                <td className="py-3 px-1.5 sm:px-4 text-right font-semibold">{formatNumber(12 * MRP)}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-3 px-1.5 sm:px-4 text-sm text-gray-900">
                  {t('notary.carSaleExample')}<br />
                  <span className="text-xs text-gray-500">{t('notary.individualsNotRelated')}</span>
                </td>
                <td className="py-3 px-1.5 sm:px-4 text-center text-sm">{formatMRP(10)}</td>
                <td className="py-3 px-1.5 sm:px-4 text-right font-semibold">{formatNumber(10 * MRP)}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-3 px-1.5 sm:px-4 text-sm text-gray-900">{t('notary.willExample')}</td>
                <td className="py-3 px-1.5 sm:px-4 text-center text-sm">{formatMRP(3)}</td>
                <td className="py-3 px-1.5 sm:px-4 text-right font-semibold">{formatNumber(3 * MRP)}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-3 px-1.5 sm:px-4 text-sm text-gray-900">{t('notary.powerOfAttorneyExample')}</td>
                <td className="py-3 px-1.5 sm:px-4 text-center text-sm">{formatMRP(2.5)}</td>
                <td className="py-3 px-1.5 sm:px-4 text-right font-semibold">{formatNumber(2.5 * MRP)}</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-3 px-1.5 sm:px-4 text-sm text-gray-900">{t('notary.copyExample')}</td>
                <td className="py-3 px-1.5 sm:px-4 text-center text-sm">{formatMRP(0.1)}</td>
                <td className="py-3 px-1.5 sm:px-4 text-right font-semibold">{formatNumber(0.1 * MRP)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-6 p-4 bg-amber-50 rounded-lg">
          <div className="flex items-start space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-amber-900 mb-1">
                {t('notary.importantFeatures')}
              </h3>
              <div className="text-amber-800 text-sm space-y-1">
                <p>• {t('notary.feature1')}</p>
                <p>• {t('notary.feature2')}</p>
                <p>• {t('notary.feature3')}</p>
                <p>• {t('notary.feature4')}</p>
                <p><strong>{t('notary.mrp2026')}</strong> {formatNumber(MRP)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Диаграмма */}
      {results.totalCost > 0 && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: t('notary.stateFeeLabel'), value: results.totalCost },
            ]}
            title={t('notary.serviceCost')}
          />
        </div>
      )}

      {/* Экспорт результатов */}
      {results.totalCost > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('notary.exportDoc.title'),
              subtitle: notaryServices[serviceType as keyof typeof notaryServices]?.name ?? '',
              sections: [
                {
                  title: t('common:exportDoc.parameters'),
                  data: [
                    { label: t('notary.exportDoc.service'), value: notaryServices[serviceType as keyof typeof notaryServices]?.name ?? '' },
                    { label: t('notary.exportDoc.propertyValue'), value: `${parseFloat(propertyValue || '0').toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                  ]
                },
                {
                  title: t('common:exportDoc.results'),
                  data: [
                    { label: t('common:exportDoc.stateFee'), value: `${results.stateFee.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('notary.exportDoc.technical'), value: `${results.technicalServiceFee.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('common:exportDoc.total'), value: `${results.totalCost.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                  ]
                }
              ],
              footer: t('common:buttons.calculatedOn')
            }}
            filename="notary-services-calculation"
          />
        </div>
      )}

      <PageGuide guide={notaryGuide} />

      {/* FAQ */}
      <FAQSection
        items={[
          { question: t('notary.faq.q1'), answer: t('notary.faq.a1') },
          { question: t('notary.faq.q2'), answer: t('notary.faq.a2') },
          { question: t('notary.faq.q3'), answer: t('notary.faq.a3') },
          { question: t('notary.faq.q4'), answer: t('notary.faq.a4') },
          { question: t('notary.faq.q5'), answer: t('notary.faq.a5') }
        ]}
        sources={[
          { title: i18n.language === 'kk' ? 'ҚР Нотариаттық палатасы' : 'Нотариальная палата РК', url: 'https://notariat.kz/' },
          { title: i18n.language === 'kk' ? 'Нотариат туралы заң' : 'Закон о нотариате', url: 'https://adilet.zan.kz/rus/docs/Z970000155_' },
        ]}
      />

      <LegalDisclaimer type="legal" />
      <ExpertBlock />

      {/* Виджет для встраивания */}
      <EmbedWidget
        calculatorId="notary"
        calculatorTitle={t('notary.heading')}
      />
      <LastUpdated calculatorId="notary" />
    </div>
  );
}
