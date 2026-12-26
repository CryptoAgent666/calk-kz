import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TopNote } from '../ui/TopNote';
import {
  OGPO_BASE_PREMIUM_MRP,
  OGPO_REGIONS,
  OGPO_VEHICLE_TYPES,
  findOgpoRegion,
  ogpoAgeExperienceCoeff,
  ogpoTerritoryCoeff,
  OGPO_EXPLOITATION_THRESHOLD_YEARS,
  OGPO_EXPLOITATION_OVER_7Y_COEFF
} from '../../data/ogpoCoefficients';
import { Car, Calculator, FileCheck, Users, AlertTriangle, Info, ShieldCheck, Receipt } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { RangeSlider } from '../ui/RangeSlider';
import { TaxPieChart } from '../ui/ChartComponents';
import { QuickAnswer } from '../ui/QuickAnswer';

type Region =
  | 'kyzylorda-region' | 'zhambyl-region' | 'turkestan-region' | 'shymkent-city'
  | 'astana-city' | 'almaty-region' | 'zhetysu-region' | 'west-kazakhstan'
  | 'karaganda-region' | 'kostanay-region' | 'akmola-region' | 'aktobe-region'
  | 'ulytau-region' | 'pavlodar-region' | 'abay-region' | 'mangystau-region'
  | 'east-kazakhstan' | 'almaty-city' | 'north-kazakhstan' | 'atyrau-region';
type NotaryParty = 'egov' | 'relatives' | 'others' | 'legal';

export default function CarTransferCalculator() {
  const { t, i18n } = useTranslation('calculators');

  // Константы 2026
  const MRP_2026 = 4325;
  // Год расчёта: возраст авто для ОГПО (ст. 19 п. 9). Обновлять вместе с МРП при переходе на 2027.
  const CURRENT_YEAR = 2026;
  const REGISTRATION_FEE_MRP = 0.25;
  const CERTIFICATE_FEE_MRP = 1.25;
  const PLATES_FEE_MRP = 2.8;
  // Нотариальный тариф за удостоверение договора отчуждения авто (с 01.01.2026):
  // ставка зависит от СТОРОН сделки, а не от цены ТС.
  // Приказ Министра юстиции РК от 27.09.2025 № 533 (рег. № 36957, adilet.zan.kz V2500036957).
  // Договор можно подписать ЭЦП обеих сторон через eGov — тогда нотариус не нужен
  // (Правила госрегистрации ТС, п. 16 пп. 7). Раньше нотариус всегда входил в итог.
  const NOTARY_MRP: Record<NotaryParty, number> = {
    egov: 0,
    relatives: 4,  // близкие родственники (дети, супруг, родители, братья/сёстры, внуки)
    others: 10,    // прочие физлица
    legal: 12,     // одна из сторон — юридическое лицо
  };
  const INSPECTION_COST = 7000;

  // Территориальная часть ОГПО — два коэффициента ст. 19 Закона № 446-II:
  // п. 3 (по территории регистрации, в самом Законе) и п. 3-1 (поправочный,
  // пост. Правления АРРФР № 72 от 13.11.2025). Справочник общий с
  // InsuranceCalculator — src/data/ogpoCoefficients.ts.
  const TERRITORY_COEFFICIENTS = OGPO_REGIONS;
  const regionCoef = (r: Region) => {
    const found = findOgpoRegion(r);
    return found ? ogpoTerritoryCoeff(found) : 1;
  };
  const regionLabelKey = (r: Region) => findOgpoRegion(r)?.labelKey ?? '';

  // Входные параметры
  const [salePrice, setSalePrice] = useState<string>('5000000');
  const [purchasePrice, setPurchasePrice] = useState<string>('4500000');
  const [ownershipYears, setOwnershipYears] = useState<string>('2');
  const [ownershipMonths, setOwnershipMonths] = useState<string>('0');
  const [carYear, setCarYear] = useState<string>('2020');
  const [needInspection, setNeedInspection] = useState<boolean>(false);
  const [region, setRegion] = useState<Region>('almaty-city');
  const [notaryParty, setNotaryParty] = useState<NotaryParty>('others');
  const [buyerAge, setBuyerAge] = useState<string>('35');
  const [buyerExperience, setBuyerExperience] = useState<string>('10');

  const computeResults = () => {
    const sale = parseFloat(salePrice) || 0;
    const purchase = parseFloat(purchasePrice) || 0;
    const years = parseInt(ownershipYears) || 0;
    const months = parseInt(ownershipMonths) || 0;
    const age = parseInt(buyerAge) || 30;
    // Стаж 0 — законное значение (новичок, коэффициент «менее 2 лет»): `|| 2` превращал его в 2
    const experience = Number.isNaN(parseInt(buyerExperience)) ? 2 : parseInt(buyerExperience);

    // Регистрационные расходы
    const registrationFee = Math.round(REGISTRATION_FEE_MRP * MRP_2026);
    const certificateFee = Math.round(CERTIFICATE_FEE_MRP * MRP_2026);
    // Номера: покупателю-не родственнику старые знаки не передают (Правила, п. 30) — он получает новые за 2,8 МРП;
    // близкий родственник может оставить старые по заявлению продавца, но платит пошлину за дубликат — те же
    // 2,8 МРП (п. 29–30). Продавец свои знаки может сдать на хранение до 30 дней и бесплатно поставить на новую
    // машину (п. 27–28). Раньше флажок «сохранить номера» обнулял эту строку, а подсказка обещала «~10 МРП».
    const platesFee = Math.round(PLATES_FEE_MRP * MRP_2026);

    // Нотариус — зависит от сторон сделки (родственники/прочие/юрлицо), не от цены авто
    const notaryMRP = NOTARY_MRP[notaryParty];
    const notaryFee = Math.round(notaryMRP * MRP_2026);

    // ОГПО: базовая 1,9 МРП × территориальный (п. 3 × п. 3-1) × тип ТС × возраст/стаж.
    // Возраст и стаж — ОДНА комбинированная таблица п. 7, а не два множителя;
    // отдельной надбавки для водителей старше 65 лет в Законе нет.
    // Калькулятор про переоформление легкового авто, поэтому тип ТС — «В» (2,09):
    // без него строка ОГПО расходилась бы с калькулятором ОГПО в 2 раза.
    const ageExpCoef = ogpoAgeExperienceCoeff(age, experience);
    const vehicleTypeCoef = OGPO_VEHICLE_TYPES.find((v) => v.id === 'passenger-car')!.coefficient;

    // Срок эксплуатации (ст. 19 п. 9): старше 7 лет — ×1,1. Раньше не учитывался.
    const carAge = Math.max(0, CURRENT_YEAR - (parseInt(carYear) || CURRENT_YEAR));
    const exploitationCoef = carAge > OGPO_EXPLOITATION_THRESHOLD_YEARS ? OGPO_EXPLOITATION_OVER_7Y_COEFF : 1;
    const ogpoFee = Math.round(
      OGPO_BASE_PREMIUM_MRP * MRP_2026 * regionCoef(region) * vehicleTypeCoef * ageExpCoef * exploitationCoef
    );

    // Техосмотр
    const inspectionFee = needInspection ? INSPECTION_COST : 0;

    // Налог с продажи (ИПН 10%) — только если владение < 1 года И есть прирост
    const totalMonths = years * 12 + months;
    let salesTax = 0;
    let taxReason = '';
    if (totalMonths >= 12) {
      taxReason = t('car-transfer.taxExplanationLongOwnership');
    } else if (sale <= purchase) {
      taxReason = t('car-transfer.taxExplanationNoProfit');
    } else {
      const profit = sale - purchase;
      salesTax = Math.round(profit * 0.1);
      taxReason = t('car-transfer.taxExplanationProfit', {
        profit: profit.toLocaleString('ru-KZ') + '\u00A0₸',
      });
    }

    // Распределение: покупатель платит регистрацию + номера + СТС + ОГПО + ТО + половину нотариуса
    // Продавец платит: половину нотариуса + налог с продажи
    const notaryHalf = Math.round(notaryFee / 2);
    const buyerPays = registrationFee + platesFee + certificateFee + ogpoFee + inspectionFee + notaryHalf;
    const sellerPays = (notaryFee - notaryHalf) + salesTax;
    const total = buyerPays + sellerPays;

    return {
      registrationFee,
      platesFee,
      certificateFee,
      notaryFee,
      ogpoFee,
      inspectionFee,
      salesTax,
      taxReason,
      total,
      sellerPays,
      buyerPays,
    };
  };

  // Синхронный расчёт (не useState+useEffect): пререндер сохраняет страницу с
  // числами, и первый клиентский рендер обязан выдать те же числа — иначе
  // гидратация падает (#418/#425). См. эталонный рефакторинг BMICalculator.
  const results = useMemo(
    computeResults,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [salePrice, purchasePrice, ownershipYears, ownershipMonths, carYear, needInspection, region, notaryParty, buyerAge, buyerExperience, t, i18n.language]
  );

  const fmt = (n: number) => n.toLocaleString('ru-KZ') + '\u00A0₸';

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-amber-500 to-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Car className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('car-transfer.heading')}</h1>
            <p className="text-gray-600">{t('car-transfer.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="car-transfer" />

      {/* Warning banner */}
      <TopNote className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <div className="flex items-start space-x-2">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-amber-800 text-sm">{t('car-transfer.warning')}</p>
        </div>
      </TopNote>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Inputs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <Calculator className="w-5 h-5 inline mr-2" />
            {t('car-transfer.parameters')}
          </h2>

          <div className="space-y-6">
            {/* Sale price */}
            <div>
              <label htmlFor="car-transfer-f1" className="block text-sm font-medium text-gray-700 mb-2">
                {t('car-transfer.salePrice')}
              </label>
              <RangeSlider
                ariaLabel={t('car-transfer.salePrice')}
                value={parseFloat(salePrice) || 0}
                onChange={(v) => setSalePrice(String(v))}
                min={500000}
                max={30000000}
                step={100000}
                formatValue={(v) => fmt(v)}
                color="#f59e0b"
              />
              <input id="car-transfer-f1"
                type="number"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                className="w-full mt-3 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
            </div>

            {/* Purchase price */}
            <div>
              <label htmlFor="car-transfer-f2" className="block text-sm font-medium text-gray-700 mb-2">
                {t('car-transfer.purchasePrice')}
              </label>
              <input id="car-transfer-f2"
                type="number"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
            </div>

            {/* Ownership period */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="car-transfer-f3" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('car-transfer.ownershipYears')}
                </label>
                <input id="car-transfer-f3"
                  type="number"
                  min="0"
                  max="30"
                  value={ownershipYears}
                  onChange={(e) => setOwnershipYears(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label htmlFor="car-transfer-f4" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('car-transfer.ownershipMonths')}
                </label>
                <input id="car-transfer-f4"
                  type="number"
                  min="0"
                  max="11"
                  value={ownershipMonths}
                  onChange={(e) => setOwnershipMonths(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Region */}
            <div>
              <label htmlFor="car-transfer-f5" className="block text-sm font-medium text-gray-700 mb-3">
                {t('car-transfer.region')}
              </label>
              <select id="car-transfer-f5"
                value={region}
                onChange={(e) => setRegion(e.target.value as Region)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-colors"
              >
                {TERRITORY_COEFFICIENTS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {t(r.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            {/* Notary party (relationship between seller and buyer) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                {t('car-transfer.notaryParty')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['egov', 'relatives', 'others', 'legal'] as NotaryParty[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => setNotaryParty(p)}
                    className={`px-3 py-2 rounded-lg border-2 text-sm font-medium transition-all ${
                      notaryParty === p
                        ? 'border-amber-500 bg-amber-50 text-amber-700'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    {t(`car-transfer.notaryParty${p.charAt(0).toUpperCase() + p.slice(1)}`)}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-2">{t('car-transfer.notaryPartyHint')}</p>
            </div>

            {/* Buyer age */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('car-transfer.buyerAge')}
              </label>
              <RangeSlider
                ariaLabel={t('car-transfer.buyerAge')}
                value={parseInt(buyerAge) || 30}
                onChange={(v) => setBuyerAge(String(v))}
                min={18}
                max={80}
                step={1}
                formatValue={(v) => `${v}`}
                color="#f59e0b"
              />
            </div>

            {/* Buyer experience */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('car-transfer.buyerExperience')}
              </label>
              <RangeSlider
                ariaLabel={t('car-transfer.buyerExperience')}
                value={Number.isNaN(parseInt(buyerExperience)) ? 2 : parseInt(buyerExperience)}
                onChange={(v) => setBuyerExperience(String(v))}
                min={0}
                max={50}
                step={1}
                formatValue={(v) => `${v}`}
                color="#f59e0b"
              />
            </div>

            {/* Checkboxes */}
            <div className="space-y-3 pt-2">
              <div>
                <label htmlFor="carTransferYear" className="block text-sm font-medium text-gray-700 mb-1">{t('car-transfer.carYear')}</label>
                <input
                  id="carTransferYear"
                  type="number"
                  min={1980}
                  max={2026}
                  value={carYear}
                  onChange={(e) => setCarYear(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">{t('car-transfer.carYearHint')}</p>
              </div>

              <p className="text-xs text-gray-600 p-3 rounded-lg bg-amber-50 border border-amber-100">{t('car-transfer.platesNote')}</p>

              <label className="flex items-start space-x-3 cursor-pointer p-3 rounded-lg bg-amber-50 border border-amber-100 hover:bg-amber-100 transition-colors">
                <input
                  type="checkbox"
                  checked={needInspection}
                  onChange={(e) => setNeedInspection(e.target.checked)}
                  className="mt-1 w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                />
                <div className="flex-1">
                  <div className="text-sm font-medium text-gray-900">{t('car-transfer.needInspection')}</div>
                  <div className="text-xs text-gray-600 mt-0.5">{t('car-transfer.needInspectionHint')}</div>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <Receipt className="w-5 h-5 inline mr-2" />
            {t('car-transfer.results')}
          </h2>

          <div className="space-y-2">
            <div className="flex justify-between items-center py-3 border-b border-gray-100">
              <span className="text-gray-600 text-sm flex items-center"><FileCheck className="w-4 h-4 mr-2 text-amber-600" />{t('car-transfer.registrationFee')}</span>
              <span className="font-semibold text-gray-900">{fmt(results.registrationFee)}</span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-gray-100">
              <span className="text-gray-600 text-sm flex items-center"><Car className="w-4 h-4 mr-2 text-amber-600" />{t('car-transfer.plates')}</span>
              <span className="font-semibold text-gray-900">
                {fmt(results.platesFee)}
              </span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-gray-100">
              <span className="text-gray-600 text-sm flex items-center"><FileCheck className="w-4 h-4 mr-2 text-amber-600" />{t('car-transfer.certificate')}</span>
              <span className="font-semibold text-gray-900">{fmt(results.certificateFee)}</span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-gray-100">
              <span className="text-gray-600 text-sm flex items-center"><Users className="w-4 h-4 mr-2 text-amber-600" />{t('car-transfer.notary')}</span>
              <span className="font-semibold text-gray-900">{fmt(results.notaryFee)}</span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-gray-100">
              <span className="text-gray-600 text-sm flex items-center"><ShieldCheck className="w-4 h-4 mr-2 text-amber-600" />{t('car-transfer.ogpo')}</span>
              <span className="font-semibold text-gray-900">{fmt(results.ogpoFee)}</span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-gray-100">
              <span className="text-gray-600 text-sm flex items-center"><Car className="w-4 h-4 mr-2 text-amber-600" />{t('car-transfer.inspection')}</span>
              <span className="font-semibold text-gray-900">
                {needInspection ? fmt(results.inspectionFee) : <span className="text-gray-500 text-xs">{t('car-transfer.inspectionNotNeeded')}</span>}
              </span>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-gray-100">
              <div className="flex-1">
                <span className="text-gray-600 text-sm flex items-center"><Receipt className="w-4 h-4 mr-2 text-amber-600" />{t('car-transfer.salesTax')}</span>
                <span className="text-xs text-gray-500 ml-6">{results.taxReason}</span>
              </div>
              <span className="font-semibold text-gray-900">
                {results.salesTax > 0 ? fmt(results.salesTax) : <span className="text-green-600 text-xs">{t('car-transfer.noSalesTax')}</span>}
              </span>
            </div>
          </div>

          {/* Total */}
          <div className="flex justify-between items-center py-4 bg-gradient-to-r from-amber-50 to-orange-50 rounded-lg px-4 mt-4">
            <span className="text-lg font-semibold text-gray-900">{t('car-transfer.totalCost')}</span>
            <span className="text-2xl font-bold text-amber-700">{fmt(results.total)}</span>
          </div>

          {/* Split */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            <div className="bg-blue-50 rounded-lg p-4 text-center">
              <div className="text-xs text-blue-600 mb-1">{t('car-transfer.sellerPays')}</div>
              <div className="text-lg font-bold text-blue-700">{fmt(results.sellerPays)}</div>
            </div>
            <div className="bg-purple-50 rounded-lg p-4 text-center">
              <div className="text-xs text-purple-600 mb-1">{t('car-transfer.buyerPays')}</div>
              <div className="text-lg font-bold text-purple-700">{fmt(results.buyerPays)}</div>
            </div>
          </div>

          {/* Recommendation */}
          <div className="mt-4 bg-gray-50 rounded-lg p-4">
            <div className="flex items-start space-x-2">
              <Info className="w-4 h-4 text-gray-500 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-gray-900 mb-1">{t('car-transfer.recommendation')}</div>
                <div className="text-xs text-gray-600">{t('car-transfer.recommendationText')}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chart */}
      {results.total > 0 && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: t('car-transfer.registrationFee'), value: results.registrationFee },
              { name: t('car-transfer.plates'), value: results.platesFee },
              { name: t('car-transfer.certificate'), value: results.certificateFee },
              { name: t('car-transfer.notary'), value: results.notaryFee },
              { name: t('car-transfer.ogpo'), value: results.ogpoFee },
              { name: t('car-transfer.inspection'), value: results.inspectionFee },
              { name: t('car-transfer.salesTax'), value: results.salesTax },
            ].filter((i) => i.value > 0)}
            title={t('car-transfer.results')}
          />
        </div>
      )}

      {/* Export */}
      {results.total > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('car-transfer.heading'),
              subtitle: t('car-transfer.subtitle'),
              sections: [
                {
                  title: t('car-transfer.parameters'),
                  data: [
                    { label: t('car-transfer.salePrice'), value: fmt(parseFloat(salePrice) || 0) },
                    { label: t('car-transfer.purchasePrice'), value: fmt(parseFloat(purchasePrice) || 0) },
                    { label: t('car-transfer.ownershipYears'), value: `${ownershipYears} / ${ownershipMonths}` },
                    { label: t('car-transfer.region'), value: t(regionLabelKey(region)) },
                    { label: t('car-transfer.notaryParty'), value: t(`car-transfer.notaryParty${notaryParty.charAt(0).toUpperCase() + notaryParty.slice(1)}`) },
                  ],
                },
                {
                  title: t('car-transfer.results'),
                  data: [
                    { label: t('car-transfer.registrationFee'), value: fmt(results.registrationFee) },
                    { label: t('car-transfer.plates'), value: fmt(results.platesFee) },
                    { label: t('car-transfer.certificate'), value: fmt(results.certificateFee) },
                    { label: t('car-transfer.notary'), value: fmt(results.notaryFee) },
                    { label: t('car-transfer.ogpo'), value: fmt(results.ogpoFee) },
                    { label: t('car-transfer.inspection'), value: fmt(results.inspectionFee) },
                    { label: t('car-transfer.salesTax'), value: fmt(results.salesTax) },
                    { label: t('car-transfer.totalCost'), value: fmt(results.total) },
                    { label: t('car-transfer.sellerPays'), value: fmt(results.sellerPays) },
                    { label: t('car-transfer.buyerPays'), value: fmt(results.buyerPays) },
                  ],
                },
              ],
              footer: 'calk.kz',
            }}
            filename="car-transfer-calculation"
          />
        </div>
      )}

      {/* FAQ */}
      <FAQSection
        items={[
          { question: t('car-transfer.faq.q1'), answer: t('car-transfer.faq.a1') },
          { question: t('car-transfer.faq.q2'), answer: t('car-transfer.faq.a2') },
          { question: t('car-transfer.faq.q3'), answer: t('car-transfer.faq.a3') },
          { question: t('car-transfer.faq.q4'), answer: t('car-transfer.faq.a4') },
          { question: t('car-transfer.faq.q5'), answer: t('car-transfer.faq.a5') },
        ]}
        sources={[
          { title: i18n.language === 'kk' ? 'ҚР Салық кодексі — КҚ сатудан ЖТС' : 'Налоговый кодекс РК — ИПН с продажи ТС', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
          { title: i18n.language === 'kk' ? 'Көлік құралдарын мемлекеттік тіркеу қағидалары (ІІМ № 862 бұйрығы)' : 'Правила государственной регистрации транспортных средств (приказ МВД № 862)', url: `https://adilet.zan.kz/${i18n.language === 'kk' ? 'kaz' : 'rus'}/docs/V14C0010056` },
        ]}
      />

      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <EmbedWidget
        calculatorId="car-transfer"
        calculatorTitle={t('car-transfer.title')}
      />
      <LastUpdated calculatorId="car-transfer" />
    </div>
  );
}
