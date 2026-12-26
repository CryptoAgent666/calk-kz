import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CalendarClock, CheckCircle2, FileText, Home, Info } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { propertySaleTaxGuide } from '../../data/guides/property-sale-tax';
import { BASE_DEDUCTION_MRP, budgetOf, DEAL, deadlines, freeFrom, LIMIT_MRP, saleTax, type SaleKind } from '../../data/propertySaleTax';
import { pluralize } from '../../utils/pluralize';
import { formatFixed, formatLongDate, NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';

// Сроки, шкала и даты — в data/propertySaleTax.ts, общие с разбором.
// Единственное жильё льготы не даёт: в НК-2026 важен только срок владения (ст. 382 п. 5).
// Наследство — тоже: срок идёт с регистрации права наследника, меняется первоначальная стоимость (ст. 383 п. 5).

type TypeId = 'apartment' | 'house' | 'dacha' | 'garage' | 'land' | 'car' | 'commercial' | 'assignment';
type Origin = 'bought' | 'inherited' | 'gift' | 'built' | 'nodocs';

const TYPES: Record<TypeId, { kind: SaleKind; label: string; ddu?: boolean; origins: Origin[] }> = {
  apartment: { kind: 'home', label: 'typeApartment', ddu: true, origins: ['bought', 'inherited', 'gift', 'nodocs'] },
  house: { kind: 'home', label: 'typeHouse', ddu: true, origins: ['bought', 'built', 'inherited', 'gift', 'nodocs'] },
  dacha: { kind: 'home', label: 'typeDacha', origins: ['bought', 'built', 'inherited', 'gift', 'nodocs'] },
  garage: { kind: 'home', label: 'typeGarage', ddu: true, origins: ['bought', 'built', 'inherited', 'gift', 'nodocs'] },
  land: { kind: 'land', label: 'typeLand', origins: ['bought', 'inherited', 'gift', 'nodocs'] },
  car: { kind: 'car', label: 'typeCar', origins: ['bought', 'inherited', 'gift'] },
  commercial: { kind: 'commercial', label: 'typeCommercial', origins: ['bought', 'built', 'inherited', 'gift', 'nodocs'] },
  assignment: { kind: 'assignment', label: 'typeAssignment', origins: ['bought'] },
};
const SOCIAL = [0, 882, 5000];

const formatTenge = (n: number) => `${Math.round(n).toLocaleString(NUMBER_LOCALE)}\u00A0₸`;
const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent';

export default function PropertySaleTaxCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`property-sale-tax.${key}`, options) as string;

  const [typeId, setTypeId] = useState<TypeId>('apartment');
  const [originChoice, setOrigin] = useState<Origin>('bought');
  const [salePrice, setSalePrice] = useState(String(DEAL.sale));
  const [purchasePrice, setPurchasePrice] = useState(String(DEAL.purchase));
  const [registered, setRegistered] = useState<string>(DEAL.registered);
  const [sold, setSold] = useState<string>(DEAL.sold);
  const [dduChoice, setDdu] = useState(false);
  const [contract, setContract] = useState('');
  const [salary, setSalary] = useState('');
  const [ownBase, setOwnBase] = useState(false);
  const [socialMrp, setSocialMrp] = useState(0);

  const type = TYPES[typeId];
  const origin = type.origins.includes(originChoice) ? originChoice : 'bought';
  const ddu = Boolean(type.ddu) && origin === 'bought' && dduChoice;
  const zeroCost = typeId === 'car' && origin === 'gift';

  const results = useMemo(() => {
    const amount = (s: string) => Math.max(0, parseFloat(s) || 0);
    const soldYear = Number(sold.slice(0, 4)) || Number(DEAL.sold.slice(0, 4));
    const sale = amount(salePrice);
    const purchase = zeroCost ? 0 : amount(purchasePrice);
    const gain = Math.max(0, sale - purchase);
    const free = freeFrom(type.kind, registered, ddu || type.kind === 'assignment' ? contract : '', sold || DEAL.sold);
    const exempt = gain > 0 && free !== null && (sold || DEAL.sold) >= free.date;
    const calc = saleTax({ gain: exempt ? 0 : gain, year: soldYear, salary: amount(salary), ownBase, socialMrp });
    return {
      sale, purchase, gain, free, exempt, ...calc,
      limit: LIMIT_MRP * budgetOf(soldYear).mrp,
      baseDeduction: BASE_DEDUCTION_MRP * budgetOf(soldYear).mrp,
      dates: deadlines(soldYear),
      profit: sale - purchase - calc.tax,
      share: sale > 0 ? (calc.tax / sale) * 100 : 0,
    };
  }, [type.kind, zeroCost, ddu, salePrice, purchasePrice, registered, contract, sold, salary, ownBase, socialMrp]);

  const { free, gain, tax, exempt } = results;
  const date = (d: string) => formatLongDate(d, lang);
  const years = (n: number) => `${n} ${pluralize(i18n.language, n, 'год', 'года', 'лет')}`;
  const taxable = gain > 0 && !exempt;

  const reason = gain <= 0
    ? tr('exemptNoGain')
    : type.kind === 'commercial'
      ? tr('taxableCommercial')
      : !free
        ? tr('datesMissing')
        : exempt
          ? tr('exemptOwnershipPeriod', { term: years(free.years), date: date(free.date) })
          : tr('taxableShortOwnership', { term: years(free.years) });

  const costKey = ddu || type.kind === 'assignment'
    ? 'ddu'
    : origin === 'built' && typeId !== 'house'
      ? 'builtOther'
      : origin === 'gift' && (typeId === 'land' || typeId === 'car')
        ? (typeId === 'land' ? 'giftLand' : 'giftCar')
        : origin === 'bought' && typeId === 'car'
          ? 'boughtCar'
          : origin;
  const costLabel = tr(`cost.${zeroCost ? 'zero' : origin === 'bought' ? 'bought' : costKey}`);

  const row = (label: string, value: string, hint?: string) => (
    <div className="bg-gray-50 rounded-lg p-4 flex justify-between items-center gap-3">
      <div>
        <div className="text-sm text-gray-700">{label}</div>
        {hint && <div className="text-xs text-gray-600">{hint}</div>}
      </div>
      <span className="text-lg font-bold text-gray-900 whitespace-nowrap">{value}</span>
    </div>
  );
  const priceField = (id: string, label: string, value: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <RangeSlider ariaLabel={label} value={parseFloat(value) || 0} onChange={(v) => set(String(v))}
        min={0} max={200000000} step={100000} formatValue={formatTenge} color="#3b82f6" />
      <input id={id} type="number" inputMode="numeric" min="0" value={value} onChange={(e) => set(e.target.value)}
        className={`${inputClass} mt-3`} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const dateField = (id: string, label: string, value: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <input id={id} type="date" value={value} onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );

  const exportRows = [
    { label: tr('salePrice'), value: formatTenge(results.sale) },
    { label: costLabel, value: formatTenge(results.purchase) },
    { label: tr('gain'), value: formatTenge(gain) },
    { label: tr('taxStatus'), value: reason },
    { label: tr('taxAmount'), value: formatTenge(tax) },
    ...(taxable && free ? [{ label: tr('freeFrom'), value: date(free.date) }] : []),
    ...(taxable && tax > 0 ? [
      { label: tr('declareBy'), value: date(results.dates.declare) },
      { label: tr('payBy'), value: date(results.dates.pay) },
    ] : []),
    { label: tr('netProfit'), value: formatTenge(results.profit) },
  ];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <Home className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="property-sale-tax" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div>
            <div className="block text-sm font-medium text-gray-700 mb-3">{tr('propertyType')}</div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(TYPES) as TypeId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={typeId === id}
                  onClick={() => setTypeId(id)}
                  className={`px-4 py-2 rounded-lg border-2 text-sm font-medium text-left transition-colors ${
                    typeId === id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300 text-gray-700'
                  }`}
                >
                  {tr(TYPES[id].label)}
                </button>
              ))}
            </div>
            {typeId === 'assignment' && <p className="mt-2 text-xs text-gray-600">{tr('assignmentHint')}</p>}
            {typeId === 'commercial' && <p className="mt-2 text-xs text-gray-600">{tr('commercialHint')}</p>}
          </div>

          {type.origins.length > 1 && (
            <div>
              <label htmlFor="pst-origin" className="block text-sm font-medium text-gray-700 mb-2">{tr('origin')}</label>
              <select id="pst-origin" value={origin} onChange={(e) => setOrigin(e.target.value as Origin)} className={inputClass}>
                {type.origins.map((o) => <option key={o} value={o}>{tr(`origins.${o}`)}</option>)}
              </select>
            </div>
          )}

          {priceField('pst-sale', tr('salePrice'), salePrice, setSalePrice)}
          {zeroCost
            ? <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{tr('costHint.giftCar')}</p>
            : priceField('pst-cost', costLabel, purchasePrice, setPurchasePrice, tr(`costHint.${costKey}`))}

          {type.ddu && origin === 'bought' && (
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" checked={dduChoice} onChange={(e) => setDdu(e.target.checked)}
                className="w-5 h-5 mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 flex-shrink-0" />
              <span className="text-sm text-gray-700">{tr('ddu')}</span>
            </label>
          )}
          {(ddu || type.kind === 'assignment') && dateField('pst-contract', tr('contractDate'), contract, setContract, tr('contractDateHint'))}
          {type.kind !== 'commercial' && type.kind !== 'assignment' &&
            dateField('pst-registered', tr(typeId === 'car' ? 'registeredCar' : 'registered'), registered, setRegistered,
              typeId === 'car' ? undefined : tr(origin === 'inherited' ? 'registeredInherited' : 'registeredHint'))}
          {dateField('pst-sold', tr('soldDate'), sold, setSold)}

          <details className="border border-gray-200 rounded-lg p-4">
            <summary className="cursor-pointer text-sm font-medium text-gray-800">{tr('incomeTitle')}</summary>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="pst-salary" className="block text-sm font-medium text-gray-700 mb-2">{tr('salary')}</label>
                <input id="pst-salary" type="number" inputMode="numeric" min="0" placeholder="0" value={salary}
                  onChange={(e) => setSalary(e.target.value)} className={inputClass} />
                <p className="mt-1 text-xs text-gray-600">{tr('salaryHint', { limit: formatTenge(results.limit) })}</p>
              </div>
              <div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={ownBase} onChange={(e) => setOwnBase(e.target.checked)}
                    className="w-5 h-5 mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 flex-shrink-0" />
                  <span className="text-sm text-gray-700">{t('rental-income-tax.selfBaseDeduction')}</span>
                </label>
                <p className="text-xs text-gray-600 pl-8 mt-1">{t('rental-income-tax.selfBaseDeductionHint', { amount: formatTenge(results.baseDeduction) })}</p>
              </div>
              <div>
                <label htmlFor="pst-social" className="block text-sm font-medium text-gray-700 mb-2">{tr('social')}</label>
                <select id="pst-social" value={socialMrp} onChange={(e) => setSocialMrp(Number(e.target.value))} className={inputClass}>
                  {SOCIAL.map((n) => <option key={n} value={n}>{tr(`socialOptions.${n}`)}</option>)}
                </select>
                <p className="mt-1 text-xs text-gray-600">{tr('socialHint')}</p>
              </div>
            </div>
          </details>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {taxable ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-5">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-6 h-6 text-yellow-700 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-lg font-bold text-yellow-900">{tr('statusTaxable')}</div>
                  <div className="text-sm text-yellow-900 mt-1">{reason}</div>
                </div>
              </div>
              <div className="bg-white rounded-lg p-4 mt-3">
                <div className="text-sm text-gray-600">{tr('taxAmount')}</div>
                <div className="text-3xl font-bold text-yellow-800">{formatTenge(tax)}</div>
                <div className="text-xs text-gray-600 mt-1 space-y-0.5">
                  <div>10% × {formatTenge(results.low)}</div>
                  {results.high > 0 && <div>15% × {formatTenge(results.high)}</div>}
                  {results.deduction > 0 && <div>{tr('deductionLine', { amount: formatTenge(results.deduction) })}</div>}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-green-50 border border-green-200 rounded-lg p-5 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-green-700 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-lg font-bold text-green-900">{tr('statusExempt')}</div>
                <div className="text-sm text-green-900 mt-1">{reason}</div>
              </div>
            </div>
          )}

          {taxable && free && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
              <CalendarClock className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" />
              <div className="text-blue-900">
                <div className="text-sm">{tr('freeFrom')}</div>
                <div className="text-lg font-bold">{date(free.date)}</div>
                <div className="text-sm mt-1">{tr('waitSaves', { amount: formatTenge(tax) })}</div>
              </div>
            </div>
          )}
          {gain > 0 && type.kind === 'home' && free?.basis === 'contract' && (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{tr('contractNote')}</p>
          )}

          {row(tr('gain'), formatTenge(gain), tr('gainFormula'))}
          {row(tr('netProfit'), formatTenge(results.profit), tr('netProfitFormula'))}
          {taxable && row(tr('effectiveRate'), `${formatFixed(results.share, 2)}%`)}

          {taxable && tax > 0 ? (
            <div className="bg-blue-50 rounded-lg p-4 flex items-start gap-3 text-sm text-blue-900">
              <FileText className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <div className="flex justify-between gap-3"><span>{tr('declareBy')}</span><span className="font-semibold text-right">{date(results.dates.declare)}</span></div>
                <div className="flex justify-between gap-3"><span>{tr('payBy')}</span><span className="font-semibold text-right">{date(results.dates.pay)}</span></div>
                <p className="text-xs pt-1">{tr('declarationForm')}</p>
              </div>
            </div>
          ) : !taxable && (
            <p className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700">{tr('noDeclaration')}</p>
          )}

          <p className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700">
            <Info className="w-4 h-4 inline mr-1" />
            {tr('infoNote')}
          </p>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons
          data={{ title: tr('title'), subtitle: tr(type.label), sections: [{ title: tr('resultsTitle'), data: exportRows }], footer: 'Calk.kz' }}
          filename="property-sale-tax"
        />
      </div>

      <NextSteps calculatorId="property-sale-tax" />
      <PageGuide guide={propertySaleTaxGuide} />
      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="property-sale-tax" />
      <MethodologySection calculatorId="property-sale-tax" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('property-sale-tax')}
      />
      <EmbedWidget calculatorId="property-sale-tax" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="property-sale-tax" />
    </div>
  );
}
