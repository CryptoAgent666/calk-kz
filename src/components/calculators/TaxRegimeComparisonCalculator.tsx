import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Briefcase, Calculator, TrendingUp, Info, CheckCircle, AlertTriangle } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { RangeSlider } from '../ui/RangeSlider';
import { ComparisonBarChart } from '../ui/ChartComponents';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { calculateIpSelfPayments } from '../../utils/ipSelfPayments2026';
import { formatFixed } from '../../utils/localeFormat';
import { MRP, MZP } from '../../data/budgetConstants';

// Упрощёнка — 4% от дохода (ИПН/КПН) с 2026; социальный налог отменён, маслихат вправе изменить ставку ±50% (2–6%)
// ОУР — ИПН 10%/15% от прибыли; все соцплатежи отдельно
// Розничный налог — с 01.01.2026 УПРАЗДНЁН как отдельный СНР (ст. 696-1 утратила силу) и слит с упрощённой декларацией;
//   ставка 4% сохранена, но уже в составе единого режима упрощёнки, а не самостоятельного «розничного налога»
//   (новый НК РК — Закон РК № 214-VIII от 18.07.2025, действует с 01.01.2026; число СНР сокращено с 7 до 3)

interface RegimeResult {
  regimeKey: string;
  tax: number;
  socialPayments: number;
  total: number;
  effectiveRate: number;
  available: boolean;
  limitNote?: string;
  mergedNote?: string;
}

export default function TaxRegimeComparisonCalculator() {
  const { t } = useTranslation('calculators');

  const [monthlyRevenue, setMonthlyRevenue] = useState<string>('1000000');
  const [monthlyExpenses, setMonthlyExpenses] = useState<string>('400000');
  // Число работников влияет на соцналог ИП на ОУР (+1 МРП за каждого, ст. 557 п. 3); ставку упрощёнки
  // маслихат может менять в пределах 2–6% (ст. 726). Раньше здесь были флажки «есть работники» и
  // «сельская местность», которые в расчёт не входили.
  const [employees, setEmployees] = useState<string>('0');
  const [simplifiedRatePct, setSimplifiedRatePct] = useState<string>('4');

  const results = useMemo((): RegimeResult[] => {
    const revenue = parseFloat(monthlyRevenue) || 0;
    const expenses = parseFloat(monthlyExpenses) || 0;
    const profit = Math.max(0, revenue - expenses);

    if (revenue <= 0) return [];

    const annualRevenue = revenue * 12;

    // ИП — соцплатежи «за себя» с минимальной базы 1 МЗП, тем же расчётом, что в ip-payments:
    // при МЗП 2027 (110 000): ОПВ 10% 11 000 + ОПВР 4,5% 4 950 (ст. 251 п. 1) + СО 5% 5 500
    // + ВОСМС фикс 5% × 1,4 МЗП 7 700 = 29 150 ₸/мес.
    // ООСМС — отчисления работодателя за наёмных работников, «за себя» не платится.
    // ИП, родившиеся до 01.01.1975, ОПВР не платят (2027: 24 200 ₸) — это оговорено в infoNote.
    const selfPayments = calculateIpSelfPayments(MZP);
    const baseSocialMonthly = Math.round(selfPayments.total); // 2027: 29 150
    const staff = Math.max(0, Math.floor(parseFloat(employees) || 0));
    const simplifiedRate = (parseFloat(simplifiedRatePct) || 4) / 100;

    // 1. Упрощёнка (СНР на основе упрощённой декларации)
    const simplifiedLimit = 600_000 * MRP; // 600 000 МРП/год = 2027: ~2.816 млрд ₸ — годовой лимит дохода упрощёнки (НК РК 2026, № 214-VIII); налоговый период — полугодие
    const simplifiedAvailable = annualRevenue <= simplifiedLimit;
    const simplifiedTax = Math.round(revenue * simplifiedRate); // 4% от дохода (2–6% по решению маслихата), соцналога нет (ст. 555 п. 2)
    const simplifiedSocial = baseSocialMonthly;
    const simplifiedTotal = simplifiedTax + simplifiedSocial;

    // 2. ОУР (Общеустановленный режим)
    // Облагаемый доход ИП на ОУР = прибыль − вычет соцплатежей (ОПВ, ВОСМС; ст. 402) − базовый вычет
    // 30 МРП (ст. 403) — ст. 411 п. 2. Шкала ИП — ст. 363 пп. 4: 10% до 230 000 МРП в год, 15% сверх
    // (не 8 500 МРП — это шкала пп. 1 для доходов физлица). Соцналог за себя 2 МРП + 1 МРП за каждого
    // работника (ст. 557 п. 3); на упрощёнке его нет.
    const ourTaxBase = Math.max(0, profit - selfPayments.opv - selfPayments.vosms - 30 * MRP);
    const monthlyThreshold = (230_000 * MRP) / 12;
    let ourIPN: number;
    if (ourTaxBase <= monthlyThreshold) {
      ourIPN = Math.round(ourTaxBase * 0.10);
    } else {
      ourIPN = Math.round(monthlyThreshold * 0.10 + (ourTaxBase - monthlyThreshold) * 0.15);
    }
    const ourSocialTax = (2 + staff) * MRP;
    const ourSocial = baseSocialMonthly + ourSocialTax;
    const ourTotal = ourIPN + ourSocial;

    // 3. Розничный налог — с 01.01.2026 УПРАЗДНЁН как отдельный СНР и слит с упрощённой декларацией.
    // Ставка 4% сохранена, но теперь это та же упрощёнка. Показываем для справки/совместимости,
    // помечаем как недоступный отдельный режим (новый НК РК № 214-VIII от 18.07.2025).
    const retailTax = Math.round(revenue * simplifiedRate);
    const retailSocial = baseSocialMonthly;
    const retailTotal = retailTax + retailSocial;

    return [
      {
        regimeKey: 'simplified',
        tax: simplifiedTax,
        socialPayments: simplifiedSocial,
        total: simplifiedTotal,
        effectiveRate: revenue > 0 ? (simplifiedTotal / revenue) * 100 : 0,
        available: simplifiedAvailable,
        limitNote: !simplifiedAvailable ? t('tax-regime.limitSimplified') : undefined,
      },
      {
        regimeKey: 'general',
        tax: ourIPN,
        socialPayments: ourSocial,
        total: ourTotal,
        effectiveRate: revenue > 0 ? (ourTotal / revenue) * 100 : 0,
        available: true,
      },
      {
        regimeKey: 'retail',
        tax: retailTax,
        socialPayments: retailSocial,
        total: retailTotal,
        effectiveRate: revenue > 0 ? (retailTotal / revenue) * 100 : 0,
        available: false,
        mergedNote: t('tax-regime.retailMerged'),
      },
    ];
  }, [monthlyRevenue, monthlyExpenses, employees, simplifiedRatePct, t]);

  const bestRegime = useMemo(() => {
    const available = results.filter((r) => r.available);
    if (available.length === 0) return null;
    return available.reduce((best, curr) => (curr.total < best.total ? curr : best));
  }, [results]);

  const formatCurrency = (num: number) => num.toLocaleString('ru-KZ') + '\u00A0₸';

  const chartData = useMemo(() => {
    return results.filter((r) => r.regimeKey !== 'retail').map((r) => ({
      name: t(`tax-regime.regimes.${r.regimeKey}`),
      value: r.total,
    }));
  }, [results, t]);

  const generateExportData = () => {
    if (results.length === 0) return null;
    return {
      title: t('tax-regime.exportTitle'),
      sections: [
        {
          title: t('tax-regime.parameters'),
          data: [
            { label: t('tax-regime.monthlyRevenue'), value: formatCurrency(parseFloat(monthlyRevenue) || 0) },
            { label: t('tax-regime.monthlyExpenses'), value: formatCurrency(parseFloat(monthlyExpenses) || 0) },
          ],
        },
        ...results.map((r) => ({
          title: t(`tax-regime.regimes.${r.regimeKey}`),
          data: [
            { label: t('tax-regime.taxAmount'), value: formatCurrency(r.tax) },
            { label: t('tax-regime.socialPayments'), value: formatCurrency(r.socialPayments) },
            { label: t('tax-regime.totalPayments'), value: formatCurrency(r.total) },
            { label: t('tax-regime.effectiveRate'), value: formatFixed(r.effectiveRate, 1) + '%' },
          ],
        })),
      ],
      footer: 'calk.kz',
    };
  };

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Briefcase className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('tax-regime.heading')}</h1>
            <p className="text-gray-600">{t('tax-regime.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="tax-regime-comparison" />

      {/* Warning */}
      <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-amber-800 text-sm">{t('tax-regime.warning')}</p>
      </div>

      {/* Two-column layout */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Left: inputs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <Calculator className="w-5 h-5 inline mr-2" />
            {t('tax-regime.parameters')}
          </h2>

          <div className="space-y-6">
            {/* Monthly revenue */}
            <div>
              <label htmlFor="tax-regime-comparison-f1" className="block text-sm font-medium text-gray-700 mb-2">
                {t('tax-regime.monthlyRevenue')}
              </label>
              <RangeSlider
                ariaLabel={t('tax-regime.monthlyRevenue')}
                value={parseFloat(monthlyRevenue) || 0}
                onChange={(val) => setMonthlyRevenue(String(val))}
                min={100000}
                max={10000000}
                step={100000}
                formatValue={(v) => `${formatFixed(v / 1000000, 1)} ${t('tax-regime.mln')}`}
                color="#6366f1"
              />
              <div className="relative mt-3">
                <input id="tax-regime-comparison-f1"
                  type="number"
                  value={monthlyRevenue}
                  onChange={(e) => setMonthlyRevenue(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸/{t('tax-regime.month')}</span>
                </div>
              </div>
            </div>

            {/* Monthly expenses */}
            <div>
              <label htmlFor="tax-regime-comparison-f2" className="block text-sm font-medium text-gray-700 mb-2">
                {t('tax-regime.monthlyExpenses')}
              </label>
              <RangeSlider
                ariaLabel={t('tax-regime.monthlyExpenses')}
                value={parseFloat(monthlyExpenses) || 0}
                onChange={(val) => setMonthlyExpenses(String(val))}
                min={0}
                max={parseFloat(monthlyRevenue) || 5000000}
                step={50000}
                formatValue={(v) => `${formatFixed(v / 1000000, 1)} ${t('tax-regime.mln')}`}
                color="#6366f1"
              />
              <div className="relative mt-3">
                <input id="tax-regime-comparison-f2"
                  type="number"
                  value={monthlyExpenses}
                  onChange={(e) => setMonthlyExpenses(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">₸/{t('tax-regime.month')}</span>
                </div>
              </div>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="taxRegimeEmployees" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('tax-regime.employeesLabel')}
                </label>
                <input
                  id="taxRegimeEmployees"
                  type="number"
                  min={0}
                  max={100}
                  value={employees}
                  onChange={(e) => setEmployees(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">{t('tax-regime.employeesHint')}</p>
              </div>
              <div>
                <label htmlFor="taxRegimeRate" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('tax-regime.simplifiedRateLabel')}
                </label>
                <select
                  id="taxRegimeRate"
                  value={simplifiedRatePct}
                  onChange={(e) => setSimplifiedRatePct(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  {['2', '3', '4', '5', '6'].map((r) => (
                    <option key={r} value={r}>{r === '4' ? `4% — ${t('tax-regime.baseRateOption')}` : `${r}%`}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">{t('tax-regime.simplifiedRateHint')}</p>
              </div>
            </div>

            {/* Reference rates */}
            <div className="bg-indigo-50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-indigo-900 mb-2">{t('tax-regime.currentRates')}</h3>
              <ul className="text-xs text-indigo-700 space-y-1">
                <li>• {t('tax-regime.rateSimplified')}</li>
                <li>• {t('tax-regime.rateGeneral')}</li>
                <li>• {t('tax-regime.rateRetail')}</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Right: results */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <TrendingUp className="w-5 h-5 inline mr-2" />
            {t('tax-regime.resultsTitle')}
          </h2>

          {results.length > 0 ? (
            <div className="space-y-4">
              {/* Best regime highlight */}
              {bestRegime && (
                <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
                  <div className="flex items-center space-x-2 mb-1">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="text-sm font-semibold text-green-900">{t('tax-regime.bestRegime')}</span>
                  </div>
                  <div className="text-lg font-bold text-green-700">
                    {t(`tax-regime.regimes.${bestRegime.regimeKey}`)}
                  </div>
                  <div className="text-sm text-green-600">
                    {formatCurrency(bestRegime.total)}/{t('tax-regime.month')} ({formatFixed(bestRegime.effectiveRate, 1)}%)
                  </div>
                </div>
              )}

              {/* Regime cards */}
              {results.map((r) => (
                <div
                  key={r.regimeKey}
                  className={`rounded-lg p-4 border-2 ${
                    bestRegime?.regimeKey === r.regimeKey
                      ? 'border-green-300 bg-green-50/50'
                      : r.available
                      ? 'border-gray-100 bg-gray-50'
                      : 'border-dashed border-gray-300 bg-white'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="font-semibold text-gray-900">
                        {t(`tax-regime.regimes.${r.regimeKey}`)}
                        {bestRegime?.regimeKey === r.regimeKey && (
                          <span className="ml-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                            {t('tax-regime.optimal')}
                          </span>
                        )}
                      </div>
                      {!r.available && r.limitNote && (
                        <div className="flex items-center space-x-1 mt-1">
                          <AlertTriangle className="w-3 h-3 text-amber-500" />
                          <span className="text-xs text-amber-600">{r.limitNote}</span>
                        </div>
                      )}
                      {r.mergedNote && (
                        <div className="flex items-start space-x-1 mt-1">
                          <Info className="w-3 h-3 text-indigo-500 mt-0.5 shrink-0" />
                          <span className="text-xs text-indigo-600">{r.mergedNote}</span>
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-gray-900">{formatCurrency(r.total)}</div>
                      <div className="text-xs text-gray-500">{formatFixed(r.effectiveRate, 1)}% {t('tax-regime.ofRevenue')}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                    <div>
                      {t('tax-regime.taxAmount')}: <span className="font-medium">{formatCurrency(r.tax)}</span>
                    </div>
                    <div>
                      {t('tax-regime.socialPayments')}: <span className="font-medium">{formatCurrency(r.socialPayments)}</span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Chart */}
              {chartData.length > 0 && (
                <div className="mt-4">
                  <ComparisonBarChart
                    data={chartData}
                    dataKeys={[{ key: 'value', name: t('tax-regime.chartTitle'), color: '#0ea5e9' }]}
                    title={t('tax-regime.chartTitle')}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="text-center text-gray-500 py-12">
              {t('tax-regime.enterData')}
            </div>
          )}
        </div>
      </div>

      {/* Info */}
      <div className="mt-8 bg-gray-50 rounded-xl p-6 text-sm text-gray-600">
        <Info className="w-4 h-4 inline mr-1" />
        {t('tax-regime.infoNote')}
      </div>

      {/* FAQ */}
      <FAQSection
        items={[
          { question: t('tax-regime.faq.q1'), answer: t('tax-regime.faq.a1') },
          { question: t('tax-regime.faq.q2'), answer: t('tax-regime.faq.a2') },
          { question: t('tax-regime.faq.q3'), answer: t('tax-regime.faq.a3') },
          { question: t('tax-regime.faq.q4'), answer: t('tax-regime.faq.a4') },
          { question: t('tax-regime.faq.q5'), answer: t('tax-regime.faq.a5') },
        ]}
      
          sources={getSources('tax-regime-comparison')}
        />

      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <EmbedWidget calculatorId="tax-regime-comparison" calculatorTitle={t('tax-regime.heading')} />
      <LastUpdated calculatorId="tax-regime-comparison" />
    </div>
  );
}
