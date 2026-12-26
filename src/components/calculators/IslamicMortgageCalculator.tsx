import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Home, Info } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { RangeSlider } from '../ui/RangeSlider';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { islamicMortgageGuide } from '../../data/guides/islamic-mortgage';
import { CONVENTIONAL_RATE, DEAL, islamicDeal, type MarkupKind } from '../../data/islamicMortgage';
import { pluralize } from '../../utils/pluralize';
import { formatFixed, NUMBER_LOCALE } from '../../utils/localeFormat';

// Исламские операции — глава 7 Закона о банках № 258-VIII (ст. 33–44): их ведут исламские банки
// и банки с универсальной лицензией («исламские окна», ст. 34).
// Мурабаха — банк покупает жильё и продаёт клиенту в рассрочку с наценкой: фиксированной суммой
// или процентом от цены покупки (ст. 40 п. 4).
// Иджара — лизинг/аренда; право выкупа в договор включать нельзя, собственность переходит
// по отдельному соглашению (ст. 43 п. 3).
// Расчёт и числа по умолчанию — в data/islamicMortgage.ts, общие с разбором.

type Product = 'murabaha' | 'ijara';
const KINDS: MarkupKind[] = ['flat', 'balance', 'sum'];
const DEFAULT_SUM = Math.round(DEAL.price * (1 - DEAL.down / 100) * (DEAL.markup / 100) * DEAL.years);

const formatTenge = (n: number) => `${Math.round(n).toLocaleString(NUMBER_LOCALE)}\u00A0₸`;
const formatPct = (n: number) => `${formatFixed(n, 1)}%`;
/** 15 → «15%», 12.5 → «12,5%» */
const formatRate = (n: number) => `${formatFixed(n, n % 1 === 0 ? 0 : 1)}%`;

export default function IslamicMortgageCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`islamic-mortgage.${key}`, options) as string;
  const [product, setProduct] = useState<Product>('murabaha');
  const [price, setPrice] = useState(DEAL.price);
  const [down, setDown] = useState(DEAL.down); // %
  const [years, setYears] = useState(DEAL.years);
  const [markupKind, setMarkupKind] = useState<MarkupKind>('flat');
  const [rate, setRate] = useState(DEAL.markup); // % — для наценки в год, на остаток и аренды
  const [markupSum, setMarkupSum] = useState(String(DEFAULT_SUM));
  const [convRate, setConvRate] = useState(CONVENTIONAL_RATE);

  const kind: MarkupKind = product === 'ijara' ? 'balance' : markupKind;

  const results = useMemo(() => {
    const downAmount = (price * down) / 100;
    const financed = price - downAmount;
    const months = years * 12;
    const sum = parseFloat(markupSum.replace(/\s/g, '').replace(',', '.')) || 0;
    const deal = islamicDeal(financed, months, kind, kind === 'sum' ? Math.max(0, sum) : rate);
    const conv = islamicDeal(financed, months, 'balance', convRate);
    return { downAmount, financed, deal, conv, diff: conv.markup - deal.markup };
  }, [price, down, years, kind, rate, markupSum, convRate]);

  const { deal, conv, diff } = results;
  const markupLabel = tr(product === 'murabaha' ? 'markupTotal' : 'rentTotal');
  const row = (label: string, value: string, strong = false) => (
    <div className="bg-gray-50 rounded-lg p-3 flex justify-between gap-3">
      <span>{label}</span>
      <span className={`text-right whitespace-nowrap ${strong ? 'font-bold' : 'font-semibold'}`}>{value}</span>
    </div>
  );
  const productButton = (id: Product) => (
    <button
      type="button"
      onClick={() => setProduct(id)}
      aria-pressed={product === id}
      className={`w-full p-3 rounded-lg border text-left ${product === id ? 'bg-green-50 border-green-500' : 'bg-white border-gray-300'}`}
    >
      <div className="font-medium">{tr(id)}</div>
      <div className="text-xs text-gray-600">{tr(`${id}Hint`)}</div>
    </button>
  );

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-green-700 to-emerald-800 rounded-lg flex items-center justify-center flex-shrink-0">
          <Home className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="islamic-mortgage" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold">{tr('parameters')}</h2>

          <div>
            <div className="block text-sm font-medium text-gray-700 mb-2">{tr('product')}</div>
            <div className="space-y-2">
              {productButton('murabaha')}
              {productButton('ijara')}
            </div>
          </div>

          <RangeSlider label={tr('propertyPrice')} value={price} onChange={setPrice}
            min={5000000} max={200000000} step={500000} formatValue={formatTenge} />
          <RangeSlider label={tr('downPayment')} value={down} onChange={setDown}
            min={0} max={80} step={5} formatValue={(v) => `${v}%`} />
          <RangeSlider label={tr('term')} value={years} onChange={setYears}
            min={1} max={20} step={1} formatValue={(v) => `${v} ${pluralize(i18n.language, v, 'год', 'года', 'лет')}`} />

          {product === 'murabaha' && (
            <div>
              <label htmlFor="im-kind" className="block text-sm font-medium text-gray-700 mb-2">{tr('markupKind')}</label>
              <select id="im-kind" value={markupKind} onChange={(e) => setMarkupKind(e.target.value as MarkupKind)}
                className="w-full px-3 py-3 border border-gray-300 rounded-lg bg-white">
                {KINDS.map((k) => <option key={k} value={k}>{tr(`kinds.${k}`)}</option>)}
              </select>
            </div>
          )}

          {kind === 'sum' ? (
            <div>
              <label htmlFor="im-sum" className="block text-sm font-medium text-gray-700 mb-2">{tr('markupSum')}</label>
              <input id="im-sum" type="text" inputMode="numeric" value={markupSum} onChange={(e) => setMarkupSum(e.target.value)}
                className="w-full px-3 py-3 border border-gray-300 rounded-lg" />
              <p className="text-xs text-gray-600 mt-1">{tr('markupSumHint')}</p>
            </div>
          ) : (
            <RangeSlider label={tr(product === 'ijara' ? 'rentRate' : kind === 'flat' ? 'markupFlat' : 'markupBalance')} value={rate} onChange={setRate}
              min={0} max={40} step={0.5} formatValue={(v) => formatRate(v)} />
          )}

          <RangeSlider label={tr('convRate')} value={convRate} onChange={setConvRate}
            min={2} max={30} step={0.5} formatValue={(v) => formatRate(v)} color="#2563eb" />

          <p className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-900">{tr('shariaNote')}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold">{tr('resultsTitle')}</h2>

          <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-6 border-2 border-green-300">
            <div className="text-sm text-gray-600">{tr('monthlyPayment')}</div>
            <div className="text-3xl sm:text-4xl font-bold text-green-700">{formatTenge(deal.monthly)}</div>
            <div className="text-sm text-gray-600 mt-1">{tr('effectiveRate')}: {formatPct(deal.effective)}</div>
            <div className="text-xs text-gray-600">{tr('effectiveRateNote')}</div>
          </div>

          <div className="space-y-2 text-sm">
            {row(tr('downAmount'), formatTenge(results.downAmount))}
            {row(tr('financed'), formatTenge(results.financed))}
            {row(markupLabel, formatTenge(deal.markup))}
            {row(tr('totalWithDown'), formatTenge(deal.total + results.downAmount), true)}
          </div>

          <div className="border border-gray-200 rounded-lg p-4 text-sm">
            <h3 className="font-medium text-gray-900 mb-2">{tr('sameDeal')}</h3>
            <div className="flex justify-between gap-3"><span>{tr('kinds.flat')}</span><span className="font-semibold">{formatPct(deal.flatPct)}</span></div>
            <div className="flex justify-between gap-3 mt-1"><span>{tr('kinds.balance')}</span><span className="font-semibold">{formatPct(deal.balancePct)}</span></div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-900 space-y-1">
            <h3 className="font-medium mb-2">{tr('comparison', { rate: formatFixed(convRate, convRate % 1 === 0 ? 0 : 1) })}</h3>
            <div className="flex justify-between gap-3"><span>{tr('convPayment')}</span><span className="font-semibold text-right whitespace-nowrap">{formatTenge(conv.monthly)}</span></div>
            <div className="flex justify-between gap-3"><span>{tr('convOverpayment')}</span><span className="font-semibold text-right whitespace-nowrap">{formatTenge(conv.markup)}</span></div>
            <div className={`flex justify-between gap-3 font-semibold ${diff >= 0 ? 'text-green-800' : 'text-red-800'}`}>
              <span>{tr(diff >= 0 ? 'cheaper' : 'dearer')}</span><span className="text-right whitespace-nowrap">{formatTenge(Math.abs(diff))}</span>
            </div>
            <p className="pt-1">{tr('breakEven', { rate: formatFixed(conv.flatPct, 1) })}</p>
          </div>

          <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700">
            <Info className="w-4 h-4 inline mr-1" />
            {tr('banksNote')}
          </div>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons
          data={{
            title: tr('title'),
            subtitle: tr(product),
            sections: [{ title: tr('resultsTitle'), data: [
              { label: tr('monthlyPayment'), value: formatTenge(deal.monthly) },
              { label: tr('effectiveRate'), value: formatPct(deal.effective) },
              { label: tr('financed'), value: formatTenge(results.financed) },
              { label: markupLabel, value: formatTenge(deal.markup) },
              { label: tr('totalWithDown'), value: formatTenge(deal.total + results.downAmount) },
              { label: tr('convOverpayment'), value: formatTenge(conv.markup) },
            ]}],
            footer: 'Calk.kz'
          }}
          filename="islamic-mortgage"
        />
      </div>

      <NextSteps calculatorId="islamic-mortgage" />
      <PageGuide guide={islamicMortgageGuide} />
      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="islamic-mortgage" />
      <MethodologySection calculatorId="islamic-mortgage" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('islamic-mortgage')}
      />
      <EmbedWidget calculatorId="islamic-mortgage" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="islamic-mortgage" />
    </div>
  );
}
