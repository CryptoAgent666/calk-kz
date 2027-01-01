import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { clampInput } from '../../utils/clampInput';
import { Home, Calculator, TrendingUp, TrendingDown, DollarSign, PieChart, BarChart3, Info, AlertTriangle, Building, Key, Percent } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { TaxPieChart, ComparisonBarChart, TrendLineChart } from '../ui/ChartComponents';
import { ScenarioComparison } from '../ui/ScenarioComparison';
import { pluralize } from '../../utils/pluralize';
import { NUMBER_LOCALE, formatFixed } from '../../utils/localeFormat';

export default function RentOrBuyCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [propertyPrice, setPropertyPrice] = useState<string>('25000000');
  const [downPaymentPercent, setDownPaymentPercent] = useState<string>('20');
  // Дефолты приведены к рынку 2026: рыночная ипотека ~21% номинал (вторичка,
  // сверено 07.2026; льготные 7-20-25/Наурыз — ниже, меняется в поле),
  // альтернативная доходность ~14% (типичный тенговый депозит 2026).
  const [mortgageRate, setMortgageRate] = useState<string>('21');
  const [mortgageTermYears, setMortgageTermYears] = useState<string>('20');
  const [monthlyRent, setMonthlyRent] = useState<string>('150000');
  const [rentIncrease, setRentIncrease] = useState<string>('5');
  const [propertyAppreciation, setPropertyAppreciation] = useState<string>('3');
  const [analysisYears, setAnalysisYears] = useState<string>('10');

  const [annualPropertyTax, setAnnualPropertyTax] = useState<string>('');
  const [annualInsurance, setAnnualInsurance] = useState<string>('');
  const [annualMaintenance, setAnnualMaintenance] = useState<string>('');
  const [opportunityCostRate, setOpportunityCostRate] = useState<string>('14');

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через
  // useState(нули) + useEffect: пререндер сохраняет страницу уже с числами, и
  // если первый клиентский рендер отдаёт нули — React валит гидратацию (#418/#425).
  const EMPTY_RESULTS = {
    loanAmount: 0,
    downPayment: 0,
    monthlyMortgagePayment: 0,
    totalMortgagePayments: 0,
    totalInterestPaid: 0,
    totalOwnershipCosts: 0,
    propertyValueAtEnd: 0,
    equityBuilt: 0,
    remainingBalance: 0,
    netOwnershipCost: 0,

    totalRentPaid: 0,
    opportunityCostOfDownPayment: 0,
    totalRentingCost: 0,

    difference: 0,
    isRentingBetter: false,
    breakEvenYear: 0,
    breakEvenMonth: 0,

    yearlyData: [] as Array<{
      year: number,
      cumulativeOwnership: number,
      cumulativeRenting: number,
      difference: number,
      propertyValue: number,
      equity: number,
      rentPaid: number
    }>
  };

  const calculateComparison = () => {
    const price = parseFloat(propertyPrice) || 0;
    // Взнос считаем прямо из цены и процента: раньше он жил в отдельном состоянии, которое эффект обновлял
    // только при проценте > 0 — при 0% на экране «0 ₸», а в расчёте оставались прежние 5 млн.
    const downPay = price * Math.max(0, parseFloat(downPaymentPercent) || 0) / 100;
    const mortgageRateDecimal = (parseFloat(mortgageRate) || 0) / 100;
    const termYears = parseInt(mortgageTermYears) || 20;
    const rent = parseFloat(monthlyRent) || 0;
    const rentIncreaseRate = (parseFloat(rentIncrease) || 0) / 100;
    const propertyGrowthRate = (parseFloat(propertyAppreciation) || 0) / 100;
    const years = parseInt(analysisYears) || 10;
    const annualTax = parseFloat(annualPropertyTax) || 0;
    const annualIns = parseFloat(annualInsurance) || 0;
    const annualMaint = parseFloat(annualMaintenance) || 0;
    const opportunityRate = (parseFloat(opportunityCostRate) || 0) / 100;

    if (price <= 0 || downPay < 0 || rent <= 0 || years <= 0) {
      return EMPTY_RESULTS;
    }

    const loanAmount = price - downPay;

    const monthlyRate = mortgageRateDecimal / 12;
    const numberOfPayments = termYears * 12;
    const monthlyMortgagePayment = loanAmount <= 0 ? 0
      : monthlyRate === 0 ? loanAmount / numberOfPayments // ставка 0: без ветки 0/0 = NaN
      : loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, numberOfPayments)) /
        (Math.pow(1 + monthlyRate, numberOfPayments) - 1);

    const monthsInAnalysis = Math.min(years * 12, numberOfPayments);
    const totalMortgagePayments = monthlyMortgagePayment * monthsInAnalysis;

    let remainingBalance = loanAmount;
    let totalInterestPaid = 0;

    for (let month = 1; month <= monthsInAnalysis; month++) {
      const interestPayment = remainingBalance * monthlyRate;
      const principalPayment = monthlyMortgagePayment - interestPayment;
      totalInterestPaid += interestPayment;
      remainingBalance = Math.max(0, remainingBalance - principalPayment);
    }

    const equityBuilt = loanAmount - remainingBalance;

    const totalAdditionalCosts = (annualTax + annualIns + annualMaint) * years;

    const totalOwnershipCosts = downPay + totalMortgagePayments + totalAdditionalCosts;

    const propertyValueAtEnd = price * Math.pow(1 + propertyGrowthRate, years);

    // Упущенный доход от первоначального взноса — издержка ПОКУПАТЕЛЯ: эти деньги он вложил в квартиру,
    // а арендатор держит их на вкладе. До 26.10.2026 доход прибавлялся к стоимости аренды, и чем выше
    // доходность, тем «выгоднее» выглядела покупка: по умолчанию «покупка выгоднее на 4,3 млн» вместо
    // «аренда выгоднее на 22,7 млн».
    // С 02.12.2026 арендатор кладёт на вклад не только взнос, но и каждый месяц разницу «платёж по ипотеке
    // + налог/страховка/обслуживание − аренда» (если аренда дороже — снимает). Упущенный доход покупателя —
    // проценты на весь этот поток. Раньше учитывался только взнос: по умолчанию 23,5 млн дохода за 10 лет
    // выпадали, и при росте цен 10% вывод «покупка выгоднее на 8,5 млн» был перевёрнут.
    const horizon = Math.max(years, 15);
    const monthlyOppRate = Math.pow(1 + opportunityRate, 1 / 12) - 1;
    const monthlyExtras = (annualTax + annualIns + annualMaint) / 12;
    const opportunityByYear: number[] = [0];
    {
      let fund = downPay;
      let contributed = downPay;
      let bal = loanAmount;
      let rentNow = rent;
      for (let y = 1; y <= horizon; y++) {
        for (let m = 1; m <= 12; m++) {
          let payment = 0;
          if (bal > 0) {
            const interest = bal * monthlyRate;
            const principal = Math.min(monthlyMortgagePayment - interest, bal);
            payment = interest + principal;
            bal -= principal;
          }
          const delta = payment + monthlyExtras - rentNow;
          fund = fund * (1 + monthlyOppRate) + delta;
          contributed += delta;
        }
        opportunityByYear.push(fund - contributed);
        rentNow *= 1 + rentIncreaseRate;
      }
    }
    const opportunityCostOfDownPayment = opportunityByYear[years];
    const netOwnershipCost = totalOwnershipCosts + opportunityCostOfDownPayment - (propertyValueAtEnd - remainingBalance);

    let totalRentPaid = 0;
    let currentMonthlyRent = rent;

    for (let year = 1; year <= years; year++) {
      totalRentPaid += currentMonthlyRent * 12;
      currentMonthlyRent *= (1 + rentIncreaseRate);
    }

    const totalRentingCost = totalRentPaid;

    const difference = totalRentingCost - netOwnershipCost;
    const isRentingBetter = difference < 0;

    let breakEvenYear = 0;
    let breakEvenMonth = 0;
    let cumulativeOwnership = downPay;
    let cumulativeRenting = 0;
    let currentRent = rent;
    let currentBalance = loanAmount;

    const yearlyData = [];

    for (let year = 1; year <= Math.max(years, 15); year++) {
      const yearlyMortgagePayments = Math.min(monthlyMortgagePayment * 12,
        currentBalance > 0 ? monthlyMortgagePayment * 12 : 0);

      let yearlyPrincipalPaid = 0;
      for (let month = 1; month <= 12 && currentBalance > 0; month++) {
        const interestPayment = currentBalance * monthlyRate;
        const principalPayment = Math.min(monthlyMortgagePayment - interestPayment, currentBalance);
        yearlyPrincipalPaid += principalPayment;
        currentBalance -= principalPayment;
      }

      const yearlyAdditionalCosts = annualTax + annualIns + annualMaint;

      cumulativeOwnership += yearlyMortgagePayments + yearlyAdditionalCosts;

      cumulativeRenting += currentRent * 12;

      const propertyValueThisYear = price * Math.pow(1 + propertyGrowthRate, year);

      const equityThisYear = propertyValueThisYear - Math.max(0, loanAmount - (loanAmount - currentBalance));

      const opportunityCostThisYear = opportunityByYear[year];
      const netOwnershipCostThisYear = cumulativeOwnership + opportunityCostThisYear - equityThisYear;
      const totalRentingCostThisYear = cumulativeRenting;

      const yearDifference = totalRentingCostThisYear - netOwnershipCostThisYear;

      if (breakEvenYear === 0 && netOwnershipCostThisYear < totalRentingCostThisYear) {
        breakEvenYear = year;
        for (let month = 1; month <= 12; month++) {
          const monthlyOwnershipCost = netOwnershipCostThisYear * (month / 12);
          const monthlyRentingCost = totalRentingCostThisYear * (month / 12);
          if (monthlyOwnershipCost < monthlyRentingCost && breakEvenMonth === 0) {
            breakEvenMonth = month;
            break;
          }
        }
      }

      yearlyData.push({
        year,
        cumulativeOwnership: Math.round(netOwnershipCostThisYear),
        cumulativeRenting: Math.round(totalRentingCostThisYear),
        difference: Math.round(yearDifference),
        propertyValue: Math.round(propertyValueThisYear),
        equity: Math.round(equityThisYear),
        rentPaid: Math.round(cumulativeRenting)
      });

      currentRent *= (1 + rentIncreaseRate);
    }

    return {
      loanAmount: Math.round(loanAmount),
      downPayment: Math.round(downPay),
      monthlyMortgagePayment: Math.round(monthlyMortgagePayment),
      totalMortgagePayments: Math.round(totalMortgagePayments),
      totalInterestPaid: Math.round(totalInterestPaid),
      totalOwnershipCosts: Math.round(totalOwnershipCosts),
      propertyValueAtEnd: Math.round(propertyValueAtEnd),
      equityBuilt: Math.round(equityBuilt),
      remainingBalance: Math.round(remainingBalance),
      netOwnershipCost: Math.round(netOwnershipCost),
      totalRentPaid: Math.round(totalRentPaid),
      opportunityCostOfDownPayment: Math.round(opportunityCostOfDownPayment),
      totalRentingCost: Math.round(totalRentingCost),
      difference: Math.round(difference),
      isRentingBetter,
      breakEvenYear,
      breakEvenMonth,
      yearlyData: yearlyData.slice(0, years)
    };
  };

  // Синхронный расчёт (не useState+useEffect): пререндер сохраняет страницу с
  // числами, и первый клиентский рендер обязан выдать те же числа — иначе
  // гидратация падает (#418/#425). См. эталонный рефакторинг BMICalculator.
  const results = useMemo(
    calculateComparison,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [propertyPrice, downPaymentPercent, mortgageRate, mortgageTermYears,
      monthlyRent, rentIncrease, propertyAppreciation, analysisYears,
      annualPropertyTax, annualInsurance, annualMaintenance, opportunityCostRate]
  );

  const formatNumber = (num: number) => {
    return num.toLocaleString('ru-KZ') + '\u00A0₸';
  };

  const formatPercent = (num: number) => {
    return formatFixed(num, 1) + '%';
  };

  const renderComparisonChart = () => {
    if (results.yearlyData.length === 0) return null;

    const maxValue = Math.max(
      ...results.yearlyData.map(d => Math.max(d.cumulativeOwnership, d.cumulativeRenting))
    );

    return (
      <div className="bg-gray-50 rounded-lg p-4">
        <h3 className="text-sm font-medium text-gray-700 mb-3">{t('rent-vs-buy.comparisonChart.title')}</h3>
        <div className="space-y-2">
          {results.yearlyData.map((data, index) => {
            const ownershipWidth = (data.cumulativeOwnership / maxValue) * 100;
            const rentingWidth = (data.cumulativeRenting / maxValue) * 100;

            return (
              <div key={index} className="text-xs">
                <div className="flex justify-between mb-1">
                  <span>{t('rent-vs-buy.comparisonChart.year')} {data.year}</span>
                  <span className={data.difference > 0 ? 'text-green-600' : 'text-red-600'}>
                    {data.difference > 0 ? t('rent-vs-buy.comparisonChart.rentMoreExpensive') : t('rent-vs-buy.comparisonChart.buyMoreExpensive')}
                    {formatNumber(Math.abs(data.difference))}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center">
                    <div className="w-16 text-xs text-blue-600">{t('rent-vs-buy.comparisonChart.buying')}:</div>
                    <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full transition-all"
                        style={{ width: `${ownershipWidth}%` }}
                      ></div>
                    </div>
                    <div className="w-24 text-right text-xs">{formatNumber(data.cumulativeOwnership)}</div>
                  </div>
                  <div className="flex items-center">
                    <div className="w-16 text-xs text-green-600">{t('rent-vs-buy.comparisonChart.renting')}:</div>
                    <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                      <div
                        className="bg-green-500 h-2 rounded-full transition-all"
                        style={{ width: `${rentingWidth}%` }}
                      ></div>
                    </div>
                    <div className="w-24 text-right text-xs">{formatNumber(data.cumulativeRenting)}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Building className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('rent-vs-buy.title')}</h1>
            <p className="text-gray-600">{t('rent-vs-buy.description')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="rent-vs-buy" />

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Input Section */}
        <div className="lg:col-span-2 space-y-8">
          {/* Property Details */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('rent-vs-buy.propertyDetails.title')}</h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('rent-vs-buy.propertyDetails.propertyPrice')}
                </label>
                <RangeSlider
                ariaLabel={t('rent-vs-buy.propertyDetails.propertyPrice')}
                  value={parseFloat(propertyPrice) || 0}
                  onChange={(val) => setPropertyPrice(String(val))}
                  min={10000000}
                  max={200000000}
                  step={5000000}
                  formatValue={(v) => `${v.toLocaleString(NUMBER_LOCALE)}\u00A0₸`}
                  color="#3b82f6"
                />
                <div className="relative mt-3">
                  <input
                    type="number"
                    id="propertyPrice"
                    value={propertyPrice}
                    onChange={(e) => setPropertyPrice(e.target.value)}
                    placeholder={t('rent-vs-buy.propertyDetails.propertyPricePlaceholder')}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">₸</span>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="monthlyRent" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('rent-vs-buy.propertyDetails.monthlyRent')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="monthlyRent"
                    value={monthlyRent}
                    onChange={(e) => setMonthlyRent(e.target.value)}
                    placeholder={t('rent-vs-buy.propertyDetails.monthlyRentPlaceholder')}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">₸/{t('rent-vs-buy.units.month')}</span>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="downPaymentPercent" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('rent-vs-buy.propertyDetails.downPaymentPercent')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="downPaymentPercent"
                    value={downPaymentPercent}
                    onChange={(e) => setDownPaymentPercent(e.target.value)}
                    placeholder={t('rent-vs-buy.propertyDetails.downPaymentPercentPlaceholder')}
                    min="0"
                    max="100"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">%</span>
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t('rent-vs-buy.propertyDetails.downPaymentAmount')}: {formatNumber(results.downPayment)}
                </p>
              </div>

              <div>
                <label htmlFor="analysisYears" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('rent-vs-buy.propertyDetails.analysisPeriod')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="analysisYears"
                    value={analysisYears}
                    onChange={(e) => setAnalysisYears(clampInput(e.target.value, 100))}
                    placeholder={t('rent-vs-buy.propertyDetails.analysisPeriodPlaceholder')}
                    min="1"
                    max="30"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">{t('rent-vs-buy.units.years')}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mortgage Conditions */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('rent-vs-buy.mortgageConditions.title')}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              <div>
                <label htmlFor="mortgageRate" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('rent-vs-buy.mortgageConditions.interestRate')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="mortgageRate"
                    value={mortgageRate}
                    onChange={(e) => setMortgageRate(e.target.value)}
                    placeholder={t('rent-vs-buy.mortgageConditions.interestRatePlaceholder')}
                    step="0.1"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">%</span>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="mortgageTermYears" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('rent-vs-buy.mortgageConditions.loanTerm')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="mortgageTermYears"
                    value={mortgageTermYears}
                    onChange={(e) => setMortgageTermYears(clampInput(e.target.value, 100))}
                    placeholder={t('rent-vs-buy.mortgageConditions.loanTermPlaceholder')}
                    min="1"
                    max="30"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">{t('rent-vs-buy.units.years')}</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('rent-vs-buy.mortgageConditions.monthlyPayment')}
                </label>
                <div className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="text-lg font-bold text-blue-600">
                    {formatNumber(results.monthlyMortgagePayment)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Additional Parameters */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('rent-vs-buy.additionalParams.title')}</h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-800">{t('rent-vs-buy.additionalParams.ownershipCosts')}</h3>

                <div>
                  <label htmlFor="annualPropertyTax" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('rent-vs-buy.additionalParams.propertyTax')}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id="annualPropertyTax"
                      value={annualPropertyTax}
                      onChange={(e) => setAnnualPropertyTax(e.target.value)}
                      placeholder={t('rent-vs-buy.additionalParams.annualAmountPlaceholder')}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 text-sm">₸</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="annualInsurance" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('rent-vs-buy.additionalParams.insurance')}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id="annualInsurance"
                      value={annualInsurance}
                      onChange={(e) => setAnnualInsurance(e.target.value)}
                      placeholder={t('rent-vs-buy.additionalParams.annualAmountPlaceholder')}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 text-sm">₸</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="annualMaintenance" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('rent-vs-buy.additionalParams.maintenance')}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id="annualMaintenance"
                      value={annualMaintenance}
                      onChange={(e) => setAnnualMaintenance(e.target.value)}
                      placeholder={t('rent-vs-buy.additionalParams.annualAmountPlaceholder')}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 text-sm">₸</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-gray-800">{t('rent-vs-buy.additionalParams.economicParams')}</h3>

                <div>
                  <label htmlFor="rentIncrease" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('rent-vs-buy.additionalParams.rentIncrease')}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id="rentIncrease"
                      value={rentIncrease}
                      onChange={(e) => setRentIncrease(e.target.value)}
                      placeholder={t('rent-vs-buy.additionalParams.percentPerYearPlaceholder')}
                      step="0.1"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 text-sm">%</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="propertyAppreciation" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('rent-vs-buy.additionalParams.propertyAppreciation')}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id="propertyAppreciation"
                      value={propertyAppreciation}
                      onChange={(e) => setPropertyAppreciation(e.target.value)}
                      placeholder={t('rent-vs-buy.additionalParams.percentPerYearPlaceholder')}
                      step="0.1"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 text-sm">%</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="opportunityCostRate" className="block text-sm font-medium text-gray-700 mb-2">
                    {t('rent-vs-buy.additionalParams.opportunityCost')}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      id="opportunityCostRate"
                      value={opportunityCostRate}
                      onChange={(e) => setOpportunityCostRate(e.target.value)}
                      placeholder={t('rent-vs-buy.additionalParams.investmentReturnPlaceholder')}
                      step="0.1"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                    />
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-gray-500 text-sm">%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Results Section */}
        <div className="space-y-6">
          {/* Main Recommendation */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('rent-vs-buy.recommendation.title')}</h2>

            {results.difference !== 0 ? (
              <div className={`bg-gradient-to-r rounded-lg p-6 ${
                results.isRentingBetter
                  ? 'from-green-50 to-emerald-50 border border-green-200'
                  : 'from-blue-50 to-cyan-50 border border-blue-200'
              }`}>
                <div className="flex items-center space-x-3 mb-4">
                  {results.isRentingBetter ? (
                    <Key className="w-8 h-8 text-green-600" />
                  ) : (
                    <Home className="w-8 h-8 text-blue-600" />
                  )}
                  <div>
                    <h3 className={`text-xl font-bold ${
                      results.isRentingBetter ? 'text-green-700' : 'text-blue-700'
                    }`}>
                      {results.isRentingBetter ? t('rent-vs-buy.recommendation.betterToRent') : t('rent-vs-buy.recommendation.betterToBuy')}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {t('rent-vs-buy.recommendation.forYears', { years: `${analysisYears} ${pluralize(i18n.language, parseInt(analysisYears) || 0, 'год', 'года', 'лет')}` })}
                    </p>
                  </div>
                </div>

                <div className={`text-lg font-semibold ${
                  results.isRentingBetter ? 'text-green-800' : 'text-blue-800'
                }`}>
                  {t('rent-vs-buy.recommendation.savings')}: {formatNumber(Math.abs(results.difference))}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                {t('rent-vs-buy.recommendation.enterParameters')}
              </div>
            )}

            {/* Break-even Point */}
            {results.breakEvenYear > 0 && (
              <div className="mt-6 bg-teal-50 border border-teal-200 rounded-lg p-4">
                <h3 className="font-semibold text-teal-900 mb-2">{t('rent-vs-buy.recommendation.breakEvenPoint')}</h3>
                <div className="text-teal-800">
                  {t('rent-vs-buy.recommendation.breakEvenDescription', { years: results.breakEvenYear })}
                </div>
              </div>
            )}
          </div>

          {/* Financial Summary */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('rent-vs-buy.financialSummary.title')}</h2>

            <div className="space-y-4">
              <div className="bg-blue-50 rounded-lg p-4">
                <h3 className="font-semibold text-blue-900 mb-3 flex items-center space-x-2">
                  <Home className="w-5 h-5" />
                  <span>{t('rent-vs-buy.financialSummary.buyingScenario')}:</span>
                </h3>
                <div className="space-y-2 text-sm text-blue-800">
                  <div className="flex justify-between">
                    <span>{t('rent-vs-buy.financialSummary.downPayment')}:</span>
                    <span className="font-semibold">{formatNumber(results.downPayment)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('rent-vs-buy.financialSummary.mortgagePayments')}:</span>
                    <span className="font-semibold">{formatNumber(results.totalMortgagePayments)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('rent-vs-buy.financialSummary.additionalCosts')}:</span>
                    <span className="font-semibold">{formatNumber(((parseFloat(annualPropertyTax) || 0) + (parseFloat(annualInsurance) || 0) + (parseFloat(annualMaintenance) || 0)) * (parseInt(analysisYears) || 0))}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('rent-vs-buy.financialSummary.opportunityCost')}:</span>
                    <span className="font-semibold">+{formatNumber(results.opportunityCostOfDownPayment)}</span>
                  </div>
                  <div className="flex justify-between border-t border-blue-200 pt-2">
                    <span>{t('rent-vs-buy.financialSummary.propertyValueAtEnd')}:</span>
                    <span className="font-semibold text-green-600">+{formatNumber(results.propertyValueAtEnd)}</span>
                  </div>
                  {/* Без этой строки сводка не сходилась: «Чистые затраты» вычитают
                      собственный капитал (стоимость − остаток долга), а не полную
                      стоимость жилья, и читатель не мог свести цифры глазами. */}
                  <div className="flex justify-between">
                    <span>{t('rent-vs-buy.financialSummary.remainingBalance')}:</span>
                    <span className="font-semibold text-red-600">−{formatNumber(results.remainingBalance)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lg">
                    <span>{t('rent-vs-buy.financialSummary.netCost')}:</span>
                    <span>{formatNumber(results.netOwnershipCost)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 rounded-lg p-4">
                <h3 className="font-semibold text-green-900 mb-3 flex items-center space-x-2">
                  <Key className="w-5 h-5" />
                  <span>{t('rent-vs-buy.financialSummary.rentingScenario')}:</span>
                </h3>
                <div className="space-y-2 text-sm text-green-800">
                  <div className="flex justify-between">
                    <span>{t('rent-vs-buy.financialSummary.rentPayments')}:</span>
                    <span className="font-semibold">{formatNumber(results.totalRentPaid)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lg border-t border-green-200 pt-2">
                    <span>{t('rent-vs-buy.financialSummary.totalCost')}:</span>
                    <span>{formatNumber(results.totalRentingCost)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Comparison Chart */}
      {results.yearlyData.length > 0 && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('rent-vs-buy.costDynamics.title')}</h2>
          {renderComparisonChart()}
        </div>
      )}

      {/* Key Factors */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('rent-vs-buy.keyFactors.title')}</h2>

        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2">
              <Home className="w-5 h-5 text-blue-600" />
              <span>{t('rent-vs-buy.keyFactors.buyingArguments')}:</span>
            </h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.buyingArg1')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.buyingArg2')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.buyingArg3')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.buyingArg4')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.buyingArg5')}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2">
              <Key className="w-5 h-5 text-green-600" />
              <span>{t('rent-vs-buy.keyFactors.rentingArguments')}:</span>
            </h3>
            <div className="space-y-2 text-sm text-gray-700">
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.rentingArg1')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.rentingArg2')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.rentingArg3')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.rentingArg4')}</span>
              </div>
              <div className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
                <span>{t('rent-vs-buy.keyFactors.rentingArg5')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Important Considerations */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-start space-x-3 mb-4">
          <Info className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-3">{t('rent-vs-buy.considerations.title')}</h3>
            <div className="grid md:grid-cols-2 gap-6 text-sm text-gray-700">
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">{t('rent-vs-buy.considerations.notIncluded')}</h4>
                <ul className="space-y-1 list-disc list-inside">
                  <li>{t('rent-vs-buy.considerations.notIncludedItem1')}</li>
                  <li>{t('rent-vs-buy.considerations.notIncludedItem2')}</li>
                  <li>{t('rent-vs-buy.considerations.notIncludedItem3')}</li>
                  <li>{t('rent-vs-buy.considerations.notIncludedItem4')}</li>
                  <li>{t('rent-vs-buy.considerations.notIncludedItem5')}</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">{t('rent-vs-buy.considerations.recommendations')}</h4>
                <ul className="space-y-1 list-disc list-inside">
                  <li>{t('rent-vs-buy.considerations.recommendationItem1')}</li>
                  <li>{t('rent-vs-buy.considerations.recommendationItem2')}</li>
                  <li>{t('rent-vs-buy.considerations.recommendationItem3')}</li>
                  <li>{t('rent-vs-buy.considerations.recommendationItem4')}</li>
                  <li>{t('rent-vs-buy.considerations.recommendationItem5')}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-amber-50 rounded-lg p-4 mt-4">
          <div className="flex items-start space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-amber-900 mb-1">
                {t('rent-vs-buy.considerations.limitations')}
              </h3>
              <p className="text-amber-800 text-sm">
                {t('rent-vs-buy.considerations.limitationsText')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Market Context */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('rent-vs-buy.marketContext.title')}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          <div className="text-center p-6 bg-blue-50 rounded-lg">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <BarChart3 className="w-8 h-8 text-blue-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('rent-vs-buy.marketContext.mortgageRates')}</h3>
            <div className="text-gray-600 text-sm space-y-1">
              <div>{t('rent-vs-buy.marketContext.program720')}: <strong>7%</strong></div>
              {/* Вторичка: ~21% номинала, ГЭСВ 23–25%, как на mortgage-compare (26.10.2026). Предел ГЭСВ по ипотеке с 01.01.2027 —
                  25% при КЗЗ > 0,7 и 20% при КЗЗ ≤ 0,7 (взнос от 30%): у дефолтного взноса 20% рыночные 23–25% в пределе. */}
              <div>{t('rent-vs-buy.marketContext.standardMortgage')}: <strong>23–25%</strong></div>
              <div>{t('rent-vs-buy.marketContext.partnerPrograms')}: <strong>7–9%</strong></div>
            </div>
          </div>

          <div className="text-center p-6 bg-green-50 rounded-lg">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <TrendingUp className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('rent-vs-buy.marketContext.propertyGrowth')}</h3>
            <div className="text-gray-600 text-sm space-y-1">
              <div>{t('rent-vs-buy.marketContext.almaty')}: <strong>2-5%</strong> {t('rent-vs-buy.marketContext.perYear')}</div>
              <div>{t('rent-vs-buy.marketContext.astana')}: <strong>3-6%</strong> {t('rent-vs-buy.marketContext.perYear')}</div>
              <div>{t('rent-vs-buy.marketContext.regions')}: <strong>1-3%</strong> {t('rent-vs-buy.marketContext.perYear')}</div>
            </div>
          </div>

          <div className="text-center p-6 bg-teal-50 rounded-lg">
            <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-4 flex-shrink-0">
              <Percent className="w-8 h-8 text-teal-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{t('rent-vs-buy.marketContext.rentGrowth')}</h3>
            <div className="text-gray-600 text-sm space-y-1">
              <div>{t('rent-vs-buy.marketContext.largeCities')}: <strong>3-8%</strong> {t('rent-vs-buy.marketContext.perYear')}</div>
              <div>{t('rent-vs-buy.marketContext.mediumCities')}: <strong>2-5%</strong> {t('rent-vs-buy.marketContext.perYear')}</div>
              <div>{t('rent-vs-buy.marketContext.regions')}: <strong>1-3%</strong> {t('rent-vs-buy.marketContext.perYear')}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>{t('rent-vs-buy.marketContext.recommendedParams')}:</strong> {t('rent-vs-buy.marketContext.recommendedParamsText')}
          </p>
        </div>
      </div>

      {/* Диаграмма сравнения */}
      {results && results.netOwnershipCost > 0 && (
        <div className="mt-8">
          <TaxPieChart
            data={[
              { name: i18n.language === 'kk' ? 'Сатып алу' : 'Покупка', value: results.netOwnershipCost },
              { name: i18n.language === 'kk' ? 'Жалдау' : 'Аренда', value: results.totalRentingCost },
            ]}
            title={i18n.language === 'kk' ? 'Шығындарды салыстыру' : 'Сравнение расходов'}
          />
        </div>
      )}

      {/* Экспорт результатов */}
      {results && results.netOwnershipCost > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('rent-vs-buy.title'),
              subtitle: `${t('rent-vs-buy.recommendation.title')}: ${!results.isRentingBetter ? t('rent-vs-buy.recommendation.betterToBuy') : t('rent-vs-buy.recommendation.betterToRent')}`,
              sections: [
                {
                  title: t('rent-vs-buy.propertyDetails.title'),
                  data: [
                    { label: t('rent-vs-buy.propertyDetails.propertyPrice'), value: `${parseFloat(propertyPrice).toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('rent-vs-buy.propertyDetails.monthlyRent'), value: `${parseFloat(monthlyRent).toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('rent-vs-buy.propertyDetails.analysisPeriod'), value: `${analysisYears} ${pluralize(i18n.language, parseInt(analysisYears) || 0, 'год', 'года', 'лет')}` },
                  ]
                },
                {
                  title: t('rent-vs-buy.financialSummary.title'),
                  data: [
                    { label: `${t('rent-vs-buy.financialSummary.buyingScenario')}: ${t('rent-vs-buy.financialSummary.netCost')}`, value: `${results.netOwnershipCost.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: `${t('rent-vs-buy.financialSummary.rentingScenario')}: ${t('rent-vs-buy.financialSummary.totalCost')}`, value: `${results.totalRentingCost.toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                    { label: t('rent-vs-buy.recommendation.savings'), value: `${Math.round(Math.abs(results.difference)).toLocaleString(NUMBER_LOCALE)}\u00A0₸` },
                  ]
                }
              ],
              footer: 'Calk.kz'
            }}
            filename="rent-or-buy-analysis"
          />
        </div>
      )}

      {/* FAQ */}
      <CalculatorExamples calculatorId="rent-vs-buy" />
      <MethodologySection calculatorId="rent-vs-buy" />
      <FAQSection
        items={[
          { question: t('rent-vs-buy.faq.q1'), answer: t('rent-vs-buy.faq.a1') },
          { question: t('rent-vs-buy.faq.q2'), answer: t('rent-vs-buy.faq.a2') },
          { question: t('rent-vs-buy.faq.q3'), answer: t('rent-vs-buy.faq.a3') },
          { question: t('rent-vs-buy.faq.q4'), answer: t('rent-vs-buy.faq.a4') },
          { question: t('rent-vs-buy.faq.q5'), answer: t('rent-vs-buy.faq.a5') }
        ]}
        sources={[
          { title: i18n.language === 'kk' ? 'Krisha.kz — жылжымайтын мүлік нарығы' : 'Krisha.kz — рынок недвижимости', url: 'https://krisha.kz/' },
          { title: i18n.language === 'kk' ? 'ҚР ҰБ — Баға статистикасы' : 'Статистика цен НБ РК', url: 'https://nationalbank.kz/' },
        ]}
      />

      {/* Виджет для встраивания */}
      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <EmbedWidget
        calculatorId="rent-vs-buy"
        calculatorTitle={t('rent-vs-buy.title')}
      />
      <LastUpdated calculatorId="rent-vs-buy" />
    </div>
  );
}
