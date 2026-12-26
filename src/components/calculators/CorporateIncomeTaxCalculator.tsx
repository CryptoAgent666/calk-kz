import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TopNote } from '../ui/TopNote';
import { Building2, Calculator, TrendingUp, Info, Percent, Wallet, Coins } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { PageGuide } from '../ui/PageGuide';
import { corporateIncomeTaxGuide } from '../../data/guides/corporate-income-tax';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { MRP, MRP_BY_YEAR, BUDGET_YEAR } from '../../data/budgetConstants';

type ActivityType = 'standard' | 'agricultural' | 'social';

interface ActivityOption {
  id: ActivityType;
  labelKey: string;
  rate: number;
}

export default function CorporateIncomeTaxCalculator() {
  const { t } = useTranslation('calculators');

  const activities: ActivityOption[] = [
    { id: 'standard', labelKey: 'corporate-income-tax.activityStandard', rate: 20 },
    // С 01.01.2026 (новый НК РК): льготная ставка КПН для сельхозтоваропроизводителей снижена с 10% до 3%.
    { id: 'agricultural', labelKey: 'corporate-income-tax.activityAgricultural', rate: 3 },
    // С 01.01.2026 освобождение (0%) для организаций социальной сферы (НК ст. 15: медицина, образование, наука, спорт,
    // культура и др. при доле таких доходов ≥ 90%) отменено: 5% за 2026 год, 10% с 01.01.2027 (ст. 357 п. 2 пп. 3).
    { id: 'social', labelKey: 'corporate-income-tax.activitySocial', rate: 10 },
  ];

  const WITHHOLDING_RATE = 15; // у источника при выплате нерезиденту (ст. 357 п. 1, ст. 682 НК РК)
  const DIVIDEND_THRESHOLD_MRP = 230000; // порог шкалы для владельца ≥ 25% (ст. 682 п. 1 пп. 6), МРП на 1 января
  // Авансовые платежи не платят компании с совокупным годовым доходом за позапрошлый год
  // не больше 600 000 МРП (ст. 348 п. 1 пп. 1 НК РК 2026); порог «КПН > 100 МРП» — из старого НК.
  // МРП берётся тоже позапрошлого года: для авансов 2026 — 3 692 ₸ (2024), порог 2 215 200 000 ₸;
  // для авансов 2027 — 3 932 ₸ (2025), порог 2 359 200 000 ₸.
  // До 20.10.2026 стоял МРП 2026 — порог 2,595 млрд, и компании с доходом 2,2–2,6 млрд выпадали из авансов.
  const ADVANCE_EXEMPT_INCOME_MRP = 600000;
  const MRP_ADVANCE_BASE_YEAR = MRP_BY_YEAR[BUDGET_YEAR - 2];

  const [activity, setActivity] = useState<ActivityType>('standard');
  const [grossIncome, setGrossIncome] = useState<string>('50000000');
  const [deductions, setDeductions] = useState<string>('30000000');
  const [pastLosses, setPastLosses] = useState<string>('0');
  const [hasDividends, setHasDividends] = useState<boolean>(false);
  const [dividends, setDividends] = useState<string>('0');
  const [royalties, setRoyalties] = useState<string>('0');
  // Нерезидент прямо или косвенно владеет не менее 25% капитала — дивиденды по шкале 5% / 15% с порогом
  // 230 000 МРП (НК ст. 682 п. 1 пп. 6), иначе 15%.
  const [owns25, setOwns25] = useState<boolean>(false);

  // Синхронный расчёт (не useState+useEffect): пререндер сохраняет страницу с
  // числами, и первый клиентский рендер обязан выдать те же числа — иначе
  // гидратация падает (#418/#425). См. эталонный рефакторинг BMICalculator.
  const computeResults = () => {
    const income = parseFloat(grossIncome) || 0;
    const deduct = parseFloat(deductions) || 0;
    const losses = parseFloat(pastLosses) || 0;
    const divs = hasDividends ? (parseFloat(dividends) || 0) : 0;
    // Роялти облагаются у источника только при выплате нерезиденту: у юрлица-резидента у источника
    // облагаются лишь выигрыши и вознаграждение (ст. 351 п. 1). Раньше поле стояло вне блока и 15% брались всегда.
    const roy = hasDividends ? (parseFloat(royalties) || 0) : 0;

    const activityOption = activities.find((a) => a.id === activity) || activities[0];
    const rate = activityOption.rate;

    const taxableIncome = Math.max(0, income - deduct - losses);
    const mainTax = Math.round((taxableIncome * rate) / 100);
    const divThreshold = DIVIDEND_THRESHOLD_MRP * MRP;
    const dividendTax = owns25
      ? Math.min(divs, divThreshold) * 0.05 + Math.max(0, divs - divThreshold) * 0.15
      : (divs * WITHHOLDING_RATE) / 100;
    const withholdingTax = Math.round(dividendTax + (roy * WITHHOLDING_RATE) / 100);
    const totalTax = mainTax + withholdingTax;
    const effectiveRate = income > 0 ? (totalTax / income) * 100 : 0;
    const monthlyAdvance = income > ADVANCE_EXEMPT_INCOME_MRP * MRP_ADVANCE_BASE_YEAR ? Math.round(mainTax / 12) : 0;
    // Чистая прибыль — доход минус расходы минус КПН. Перенос убытков прошлых лет уменьшает только базу КПН
    // (ст. 339, 345), расходом текущего года не является. Раньше: 50 − 30 − убытки 10 млн → 8 млн вместо 18 млн.
    const netProfit = income - deduct - mainTax;

    return {
      taxableIncome: Math.round(taxableIncome),
      mainTax,
      withholdingTax,
      totalTax,
      effectiveRate: Number(effectiveRate.toFixed(2)),
      monthlyAdvance,
      netProfit: Math.round(netProfit),
      rate,
    };
  };

  const results = useMemo(
    computeResults,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grossIncome, deductions, pastLosses, activity, hasDividends, dividends, royalties, owns25]
  );

  const formatCurrency = (num: number) => {
    return num.toLocaleString('ru-KZ') + '\u00A0₸';
  };

  const generateExportData = () => {
    if (results.totalTax === 0 && results.taxableIncome === 0) return null;

    const activityOption = activities.find((a) => a.id === activity);

    return `${t('corporate-income-tax.exportTitle')}
─────────────────────────────
${t('corporate-income-tax.activityType')}: ${activityOption ? t(activityOption.labelKey) : ''}
${t('corporate-income-tax.grossIncome')}: ${formatCurrency(parseFloat(grossIncome) || 0)}
${t('corporate-income-tax.deductions')}: ${formatCurrency(parseFloat(deductions) || 0)}
${t('corporate-income-tax.pastLosses')}: ${formatCurrency(parseFloat(pastLosses) || 0)}
${t('corporate-income-tax.dividends')}: ${formatCurrency(hasDividends ? (parseFloat(dividends) || 0) : 0)}
${t('corporate-income-tax.royalties')}: ${formatCurrency(parseFloat(royalties) || 0)}

${t('corporate-income-tax.resultsTitle')}
─────────────────────────────
${t('corporate-income-tax.taxableIncome')}: ${formatCurrency(results.taxableIncome)}
${t('corporate-income-tax.mainTax')} (${results.rate}%): ${formatCurrency(results.mainTax)}
${t('corporate-income-tax.withholdingTax')}: ${formatCurrency(results.withholdingTax)}
${t('corporate-income-tax.totalTax')}: ${formatCurrency(results.totalTax)}
${t('corporate-income-tax.effectiveRate')}: ${results.effectiveRate.toLocaleString(NUMBER_LOCALE)}%
${t('corporate-income-tax.monthlyAdvance')}: ${formatCurrency(results.monthlyAdvance)}
${t('corporate-income-tax.netProfit')}: ${formatCurrency(results.netProfit)}
─────────────────────────────
calk.kz`;
  };

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('corporate-income-tax.heading')}</h1>
            <p className="text-gray-600">{t('corporate-income-tax.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="corporate-income-tax" />

      {/* Warning banner */}
      <TopNote className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-amber-800 text-sm">
          {t('corporate-income-tax.warning')}
        </p>
      </TopNote>

      {/* Two-column layout */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Left: inputs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <Calculator className="w-5 h-5 inline mr-2" />
            {t('corporate-income-tax.parameters')}
          </h2>

          <div className="space-y-6">
            {/* Activity type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                <Building2 className="w-4 h-4 inline mr-1" />
                {t('corporate-income-tax.activityType')}
              </label>
              <div className="flex flex-wrap gap-2">
                {activities.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setActivity(opt.id)}
                    className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition-all ${
                      activity === opt.id
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    {t(opt.labelKey)} — {opt.rate}%
                  </button>
                ))}
              </div>
            </div>

            {/* Gross income */}
            <div>
              <label htmlFor="corporate-income-tax-f1" className="block text-sm font-medium text-gray-700 mb-2">
                <Wallet className="w-4 h-4 inline mr-1" />
                {t('corporate-income-tax.grossIncome')}
              </label>
              <RangeSlider ariaLabel={t('corporate-income-tax.grossIncome')}
                value={parseFloat(grossIncome) || 0}
                onChange={(val) => setGrossIncome(String(val))}
                min={0}
                max={500000000}
                step={500000}
                formatValue={(v) => formatCurrency(v)}
                color="#6366f1"
              />
              <div className="relative mt-3">
                <input id="corporate-income-tax-f1"
                  type="number"
                  value={grossIncome}
                  onChange={(e) => setGrossIncome(e.target.value)}
                  placeholder={t('corporate-income-tax.enterGrossIncome')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸</span>
                </div>
              </div>
            </div>

            {/* Deductions */}
            <div>
              <label htmlFor="corporate-income-tax-f2" className="block text-sm font-medium text-gray-700 mb-2">
                <Coins className="w-4 h-4 inline mr-1" />
                {t('corporate-income-tax.deductions')}
              </label>
              <RangeSlider ariaLabel={t('corporate-income-tax.deductions')}
                value={parseFloat(deductions) || 0}
                onChange={(val) => setDeductions(String(val))}
                min={0}
                max={500000000}
                step={500000}
                formatValue={(v) => formatCurrency(v)}
                color="#6366f1"
              />
              <div className="relative mt-3">
                <input id="corporate-income-tax-f2"
                  type="number"
                  value={deductions}
                  onChange={(e) => setDeductions(e.target.value)}
                  placeholder={t('corporate-income-tax.enterDeductions')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸</span>
                </div>
              </div>
            </div>

            {/* Past losses */}
            <div>
              <label htmlFor="corporate-income-tax-f3" className="block text-sm font-medium text-gray-700 mb-2">
                <TrendingUp className="w-4 h-4 inline mr-1" />
                {t('corporate-income-tax.pastLosses')}
              </label>
              <RangeSlider ariaLabel={t('corporate-income-tax.pastLosses')}
                value={parseFloat(pastLosses) || 0}
                onChange={(val) => setPastLosses(String(val))}
                min={0}
                max={100000000}
                step={100000}
                formatValue={(v) => formatCurrency(v)}
                color="#6366f1"
              />
              <div className="relative mt-3">
                <input id="corporate-income-tax-f3"
                  type="number"
                  value={pastLosses}
                  onChange={(e) => setPastLosses(e.target.value)}
                  placeholder={t('corporate-income-tax.enterPastLosses')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸</span>
                </div>
              </div>
            </div>

            {/* Dividends to non-residents */}
            <div className="bg-indigo-50 rounded-lg p-4">
              <label className="flex items-center space-x-3 mb-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasDividends}
                  onChange={(e) => setHasDividends(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                />
                <span className="text-sm font-medium text-indigo-900">
                  {t('corporate-income-tax.hasDividends')}
                </span>
              </label>
              {hasDividends && (
                <>
                <div className="relative">
                  <input
                    type="number"
                    aria-label={t('corporate-income-tax.enterDividends')}
                    value={dividends}
                    onChange={(e) => setDividends(e.target.value)}
                    placeholder={t('corporate-income-tax.enterDividends')}
                    className="w-full px-4 py-3 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors bg-white"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">₸</span>
                  </div>
                </div>
                <label className="flex items-center space-x-3 mt-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={owns25}
                    onChange={(e) => setOwns25(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                  <span className="text-sm text-indigo-900">{t('corporate-income-tax.owns25')}</span>
                </label>
                </>
              )}
            </div>

            {/* Royalties — налог у источника только при выплате нерезиденту */}
            {hasDividends && (
            <div>
              <label htmlFor="corporate-income-tax-f4" className="block text-sm font-medium text-gray-700 mb-2">
                {t('corporate-income-tax.royalties')}
              </label>
              <div className="relative">
                <input id="corporate-income-tax-f4"
                  type="number"
                  value={royalties}
                  onChange={(e) => setRoyalties(e.target.value)}
                  placeholder={t('corporate-income-tax.enterRoyalties')}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸</span>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1">{t('corporate-income-tax.royaltiesHint')}</p>
            </div>
            )}
          </div>
        </div>

        {/* Right: results */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <TrendingUp className="w-5 h-5 inline mr-2" />
            {t('corporate-income-tax.resultsTitle')}
          </h2>

          <div className="space-y-6">
            {/* Total tax — main result */}
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg p-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-lg font-semibold text-gray-900">{t('corporate-income-tax.totalTax')}</span>
                <div className="flex items-center space-x-2">
                  <Building2 className="w-6 h-6 text-indigo-600" />
                  <span className="text-2xl font-bold text-indigo-700">{formatCurrency(results.totalTax)}</span>
                </div>
              </div>
              <div className="text-sm text-gray-600">
                {t('corporate-income-tax.effectiveRate')}: {results.effectiveRate.toLocaleString(NUMBER_LOCALE)}%
              </div>
            </div>

            {/* Taxable income */}
            <div className="bg-gray-50 rounded-lg p-4 flex justify-between items-center">
              <div>
                <div className="text-sm text-gray-600">{t('corporate-income-tax.taxableIncome')}</div>
                <div className="text-lg font-bold text-gray-900">{formatCurrency(results.taxableIncome)}</div>
              </div>
              <Wallet className="w-8 h-8 text-gray-400" />
            </div>

            {/* Main tax */}
            <div className="bg-gray-50 rounded-lg p-4 flex justify-between items-center">
              <div>
                <div className="text-sm text-gray-600">
                  {t('corporate-income-tax.mainTax')} ({results.rate}%)
                </div>
                <div className="text-lg font-bold text-gray-900">{formatCurrency(results.mainTax)}</div>
              </div>
              <Percent className="w-8 h-8 text-gray-400" />
            </div>

            {/* Withholding tax */}
            {results.withholdingTax > 0 && (
              <div className="bg-amber-50 rounded-lg p-4 flex justify-between items-center">
                <div>
                  <div className="text-sm text-amber-700">
                    {t('corporate-income-tax.withholdingTax')}
                  </div>
                  <div className="text-lg font-bold text-amber-900">{formatCurrency(results.withholdingTax)}</div>
                </div>
                <Percent className="w-8 h-8 text-amber-400" />
              </div>
            )}

            {/* Monthly advance */}
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-sm text-blue-600">{t('corporate-income-tax.monthlyAdvance')}</div>
                  <div className="text-xs text-blue-600">{t('corporate-income-tax.monthlyAdvanceHint')}</div>
                </div>
                <span className="text-xl font-bold text-blue-700">{formatCurrency(results.monthlyAdvance)}</span>
              </div>
            </div>

            {/* Net profit */}
            <div className="bg-green-50 rounded-lg p-4">
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-sm text-green-600">{t('corporate-income-tax.netProfit')}</div>
                  <div className="text-xs text-green-600">{t('corporate-income-tax.netProfitHint')}</div>
                </div>
                <span className="text-xl font-bold text-green-700">{formatCurrency(results.netProfit)}</span>
              </div>
            </div>

            {/* Info block */}
            <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
              <Info className="w-4 h-4 inline mr-1" />
              {t('corporate-income-tax.infoNote')}
            </div>
          </div>
        </div>
      </div>

      {/* Export buttons */}
      <div className="mt-8">
        <ExportButtons
          data={generateExportData()}
          filename={t('corporate-income-tax.exportFilename')}
        />
      </div>

      {/* FAQ */}
      <PageGuide guide={corporateIncomeTaxGuide} />
      <CalculatorExamples calculatorId="corporate-income-tax" />
      <MethodologySection calculatorId="corporate-income-tax" />
      <FAQSection
        items={[
          { question: t('corporate-income-tax.faq.q1'), answer: t('corporate-income-tax.faq.a1') },
          { question: t('corporate-income-tax.faq.q2'), answer: t('corporate-income-tax.faq.a2') },
          { question: t('corporate-income-tax.faq.q3'), answer: t('corporate-income-tax.faq.a3') },
          { question: t('corporate-income-tax.faq.q4'), answer: t('corporate-income-tax.faq.a4') },
          { question: t('corporate-income-tax.faq.q5'), answer: t('corporate-income-tax.faq.a5') }
        ]}
      
          sources={getSources('corporate-income-tax')}
        />

      {/* Expert block */}
      <LegalDisclaimer type="tax" />
      <ExpertBlock />

      {/* Embed widget */}
      <EmbedWidget calculatorId="corporate-income-tax" calculatorTitle={t('corporate-income-tax.heading')} />
      <LastUpdated calculatorId="corporate-income-tax" />
    </div>
  );
}
