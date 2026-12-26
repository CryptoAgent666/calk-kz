import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TopNote } from '../ui/TopNote';
import { TrendingDown, Calculator, BarChart3, Info, Calendar } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { QuickAnswer } from '../ui/QuickAnswer';
import { NUMBER_LOCALE, formatFixed } from '../../utils/localeFormat';
import { MRP_BY_YEAR } from '../../data/budgetConstants';

// Накопленный ИПЦ (база 2015 = 100) по ОФИЦИАЛЬНЫМ СРЕДНЕГОДОВЫМ индексам БНС
// (stat.gov.kz, таблица «ИПЦ по основным группам», ряд «янв–дек к янв–дек пред. года»):
// 2016 +14.6, 2017 +7.4, 2018 +6.0, 2019 +5.3, 2020 +6.8, 2021 +8.0, 2022 +15.0,
// 2023 +14.5, 2024 +8.7, 2025 +11.4 (факт; дек/дек 2025 = 12.3%).
// 2026 — ОЦЕНКА среднегодового индекса: среднее годовой инфляции января–ноября 2026 (от 12% в начале
// года до 9,2% в октябре–ноябре) ≈ +10,3%. Коридор НБРК 9–11% — прогноз «декабрь к декабрю», другая
// величина. Заменить фактом БНС «янв–дек 2026 к янв–дек 2025» в январе 2027. Сверено 02.12.2026; НЕ брать ряды bankchart (расходятся с БНС на 0.1–0.7 п.п.).
const CPI_DATA: Record<number, number> = {
  2015: 100.0,
  2016: 114.6,
  2017: 123.1,
  2018: 130.5,
  2019: 137.4,
  2020: 146.7,
  2021: 158.5,
  2022: 182.2,
  2023: 208.7,
  2024: 226.8,
  2025: 252.7,
  2026: 278.7
};

// МРП по годам — из закона о бюджете (data/budgetConstants). В 2020 и 2022 МРП меняли
// в середине года (поправки к бюджету), в таблице показываем оба значения.
const MRP_MIDYEAR: Record<number, number> = { 2020: 2778, 2022: 3180 };
const formatMrpCell = (year: number): string => {
  const base = MRP_BY_YEAR[year];
  if (base == null) return '—';
  const fmt = (v: number) => v.toLocaleString(NUMBER_LOCALE);
  return MRP_MIDYEAR[year] ? `${fmt(base)} / ${fmt(MRP_MIDYEAR[year])}` : fmt(base);
};

const YEARS = Object.keys(CPI_DATA).map(Number);
const MIN_YEAR = YEARS[0];
const MAX_YEAR = YEARS[YEARS.length - 1];
// Таблица МРП идёт дальше ряда ИПЦ: МРП на следующий год известен из закона о бюджете,
// а ИПЦ за него ещё нет (в ячейке ИПЦ — прочерк).
const MRP_TABLE_YEARS = Object.keys(MRP_BY_YEAR).map(Number).filter((y) => y >= MIN_YEAR).sort((a, b) => a - b);

export default function InflationCalculator() {
  const { t } = useTranslation('calculators');
  const locale = NUMBER_LOCALE; // не 'kk-KZ': ICU браузера → разный текст, см. utils/localeFormat

  const [amount, setAmount] = useState<number>(100000);
  const [yearFrom, setYearFrom] = useState<number>(2015);
  const [yearTo, setYearTo] = useState<number>(MAX_YEAR); // последний год ряда ИПЦ (2026; за 2027 данных ещё нет)
  const [showMrpTable, setShowMrpTable] = useState<boolean>(false);

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через useState+useEffect:
  // иначе первый клиентский рендер отдаёт нули и гидратация падает (#418/#425).
  const EMPTY_RESULTS = {
    adjustedAmount: 0,
    purchasingPowerLoss: 0,
    averageAnnualInflation: 0,
    cpiRatio: 0
  };

  const formatCurrency = (value: number) => {
    return value.toLocaleString(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }) + '\u00A0\u20B8';
  };

  const formatPercent = (value: number, digits = 1) => {
    return value.toLocaleString(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    }) + '%';
  };

  const computeResults = () => {
    if (amount <= 0 || yearFrom === yearTo) {
      return {
        adjustedAmount: amount,
        purchasingPowerLoss: 0,
        averageAnnualInflation: 0,
        cpiRatio: 1
      };
    }

    const cpiSource = CPI_DATA[yearFrom];
    const cpiTarget = CPI_DATA[yearTo];

    if (!cpiSource || !cpiTarget) return EMPTY_RESULTS;

    const cpiRatio = cpiTarget / cpiSource;
    const adjustedAmount = amount * cpiRatio;

    // Purchasing power loss (how much value was lost)
    const purchasingPowerLoss = yearTo > yearFrom
      ? (1 - cpiSource / cpiTarget) * 100
      : (cpiSource / cpiTarget - 1) * 100;

    // Average annual inflation between years
    const yearDiff = Math.abs(yearTo - yearFrom);
    const averageAnnualInflation = yearDiff > 0
      ? (Math.pow(cpiRatio, 1 / yearDiff) - 1) * 100
      : 0;

    return {
      adjustedAmount: Math.round(adjustedAmount),
      purchasingPowerLoss: Math.abs(purchasingPowerLoss),
      averageAnnualInflation: Math.abs(averageAnnualInflation),
      cpiRatio
    };
  };

  // Синхронный расчёт: значения готовы уже на ПЕРВОМ рендере, поэтому
  // клиентская разметка совпадает с пререндеренной и гидратация проходит.
  const results = useMemo(
    computeResults,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [amount, yearFrom, yearTo]
  );

  const erosionPercent = Math.min(results.purchasingPowerLoss, 100);
  const isForward = yearTo > yearFrom;

  const generateExportData = () => ({
    title: t('inflation.title'),
    subtitle: `${yearFrom} \u2192 ${yearTo}`,
    sections: [
      {
        title: t('inflation.export.inputTitle'),
        data: [
          { label: t('inflation.amount'), value: formatCurrency(amount) },
          { label: t('inflation.yearFrom'), value: String(yearFrom) },
          { label: t('inflation.yearTo'), value: String(yearTo) }
        ]
      },
      {
        title: t('inflation.export.resultTitle'),
        data: [
          { label: t('inflation.result.equivalentAmount'), value: formatCurrency(results.adjustedAmount) },
          { label: t('inflation.result.purchasingPowerLoss'), value: formatPercent(results.purchasingPowerLoss) },
          { label: t('inflation.result.averageAnnualInflation'), value: formatPercent(results.averageAnnualInflation) },
          { label: t('inflation.result.cpiRatio'), value: formatFixed(results.cpiRatio, 3) }
        ]
      }
    ],
    footer: t('inflation.export.footer')
  });

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-red-500 to-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <TrendingDown className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('inflation.title')}</h1>
            <p className="text-gray-600">{t('inflation.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="inflation" />

      {/* Warning banner */}
      <TopNote className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-amber-800 text-sm">
          {t('inflation.warning')}
        </p>
      </TopNote>

      {/* Main layout */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Left: Inputs */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-6 flex items-center space-x-2">
              <Calculator className="w-5 h-5 text-gray-500" />
              <span>{t('inflation.inputTitle')}</span>
            </h2>

            {/* Amount */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('inflation.amount')}
              </label>
              <RangeSlider
                ariaLabel={t('inflation.amount')}
                value={amount}
                onChange={setAmount}
                min={10000}
                max={10000000}
                step={10000}
                formatValue={(v) => formatCurrency(v)}
                color="#ef4444"
              />
            </div>

            {/* Year From */}
            <div className="mb-6">
              <label htmlFor="inflation-f1" className="block text-sm font-medium text-gray-700 mb-2">
                {t('inflation.yearFrom')}
              </label>
              <select id="inflation-f1"
                value={yearFrom}
                onChange={(e) => setYearFrom(Number(e.target.value))}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 bg-white text-gray-900"
              >
                {YEARS.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>

            {/* Year To */}
            <div className="mb-6">
              <label htmlFor="inflation-f2" className="block text-sm font-medium text-gray-700 mb-2">
                {t('inflation.yearTo')}
              </label>
              <select id="inflation-f2"
                value={yearTo}
                onChange={(e) => setYearTo(Number(e.target.value))}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 bg-white text-gray-900"
              >
                {YEARS.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>

            {/* Info block */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-800">
                  <p>{t('inflation.infoBlock')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Results */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-6 flex items-center space-x-2">
              <BarChart3 className="w-5 h-5 text-gray-500" />
              <span>{t('inflation.resultTitle')}</span>
            </h2>

            {/* Equivalent amount */}
            <div className="mb-6 p-4 bg-gradient-to-r from-red-50 to-orange-50 rounded-xl border border-red-100">
              <p className="text-sm text-gray-600 mb-1">{t('inflation.result.equivalentAmount')}</p>
              <p className="text-3xl font-bold text-red-700">{formatCurrency(results.adjustedAmount)}</p>
              <p className="text-xs text-gray-500 mt-1">
                {t('inflation.result.equivalentDescription', { yearFrom, yearTo })}
              </p>
            </div>

            {/* Loss percent */}
            <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div className="flex justify-between items-center mb-2">
                <p className="text-sm text-gray-600">
                  {isForward
                    ? t('inflation.result.purchasingPowerLoss')
                    : t('inflation.result.purchasingPowerGain')}
                </p>
                <p className="text-xl font-bold text-red-600">{formatPercent(results.purchasingPowerLoss)}</p>
              </div>

              {/* Erosion bar */}
              <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-red-400 to-red-600 transition-all duration-500"
                  style={{ width: `${erosionPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0%</span>
                <span>100%</span>
              </div>
            </div>

            {/* Average annual inflation */}
            <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div className="flex justify-between items-center">
                <p className="text-sm text-gray-600">{t('inflation.result.averageAnnualInflation')}</p>
                <p className="text-xl font-bold text-orange-600">
                  {formatPercent(results.averageAnnualInflation)}
                </p>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {t('inflation.result.averageAnnualDescription', {
                  years: Math.abs(yearTo - yearFrom)
                })}
              </p>
            </div>

            {/* CPI ratio */}
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div className="flex justify-between items-center">
                <p className="text-sm text-gray-600">{t('inflation.result.cpiRatio')}</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatFixed(results.cpiRatio, 3)}
                </p>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {t('inflation.result.cpiRatioDescription', { yearFrom, yearTo })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* MRP Reference Table */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100">
        <button
          onClick={() => setShowMrpTable(!showMrpTable)}
          className="w-full flex items-center justify-between p-6 text-left hover:bg-gray-50 transition-colors rounded-xl"
        >
          <div className="flex items-center space-x-3">
            <Calendar className="w-5 h-5 text-gray-500" />
            <span className="text-lg font-semibold text-gray-900">
              {t('inflation.mrpTable.title')}
            </span>
          </div>
          <svg
            className={`w-5 h-5 text-gray-400 transition-transform ${showMrpTable ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {showMrpTable && (
          <div className="px-6 pb-6">
            <p className="text-sm text-gray-500 mb-4">{t('inflation.mrpTable.description')}</p>
            <div className="table-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 pr-4 font-medium text-gray-600">{t('inflation.mrpTable.year')}</th>
                    <th className="text-right py-2 pr-4 font-medium text-gray-600">{t('inflation.mrpTable.mrp')}</th>
                    <th className="text-right py-2 font-medium text-gray-600">{t('inflation.mrpTable.cpi')}</th>
                  </tr>
                </thead>
                <tbody>
                  {MRP_TABLE_YEARS.map((year) => (
                    <tr key={year} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-2 pr-4 font-medium text-gray-900">{year}</td>
                      <td className="py-2 pr-4 text-right text-gray-700">{formatMrpCell(year)}&nbsp;₸</td>
                      <td className="py-2 text-right text-gray-700">{CPI_DATA[year] != null ? formatFixed(CPI_DATA[year], 1) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Export */}
      <div className="mt-8">
        <ExportButtons
          data={generateExportData()}
          filename="inflation-calculation"
        />
      </div>

      {/* FAQ */}
      <CalculatorExamples calculatorId="inflation" />
      <MethodologySection calculatorId="inflation" />
      <FAQSection
        items={[
          { question: t('inflation.faq.q1'), answer: t('inflation.faq.a1') },
          { question: t('inflation.faq.q2'), answer: t('inflation.faq.a2') },
          { question: t('inflation.faq.q3'), answer: t('inflation.faq.a3') },
          { question: t('inflation.faq.q4'), answer: t('inflation.faq.a4') },
          { question: t('inflation.faq.q5'), answer: t('inflation.faq.a5') }
        ]}
        sources={[
          { title: 'stat.gov.kz', url: 'https://stat.gov.kz/' },
          { title: 'nationalbank.kz', url: 'https://nationalbank.kz/' }
        ]}
      />

      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <EmbedWidget
        calculatorId="inflation"
        calculatorTitle={t('inflation.title')}
      />
      <LastUpdated calculatorId="inflation" />
    </div>
  );
}
