import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CalendarClock, CheckCircle2, Crown } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { ExportButtons } from '../ui/ExportButtons';
import { LastUpdated } from '../ui/LastUpdated';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { RangeSlider } from '../ui/RangeSlider';
import { getSources } from '../../data/calculatorSources';
import { luxuryTaxGuide } from '../../data/guides/luxury-tax';
import {
  AIRCRAFT_AGE, type AircraftAge, aircraftTax, type Asset, BUY_YEAR, BUY_YEARS, type BuyYear, type CarAge, carTax, excise, importExcise,
  limitOf, LIMIT_MRP, MRP, type Origin, PROPERTY_BASE, PROPERTY_LIMIT, propertyTax, SAMPLE, TAX_YEAR, type Vehicle, yachtMrp,
} from '../../data/luxuryTax';
import { NUMBER_LOCALE } from '../../utils/localeFormat';

// Пороги, ставки и сроки — в data/luxuryTax.ts, общие с разбором на странице.

const ASSETS: { id: Asset; icon: string }[] = [
  { id: 'car', icon: '🚗' }, { id: 'property', icon: '🏠' }, { id: 'yacht', icon: '🛥️' }, { id: 'aircraft', icon: '✈️' },
];
const ORIGINS: Origin[] = ['kz', 'eaeu', 'abroad'];
const AGES: CarAge[] = ['new', 'mid', 'old'];

const num = (n: number) => Math.round(n).toLocaleString(NUMBER_LOCALE);
const money = (n: number) => `${num(n)}\u00A0₸`;
const amount = (s: string) => Math.max(0, parseFloat(s) || 0);
const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-amber-500 focus:border-transparent';

export default function LuxuryTaxCalculator() {
  const { t } = useTranslation('calculators');
  const tr = (key: string, vars?: Record<string, string | number>): string => t(`luxury-tax.${key}`, vars) as string;

  const [asset, setAsset] = useState<Asset>('car');
  const [prices, setPrices] = useState<Record<Vehicle, string>>({
    car: String(SAMPLE.car.price), yacht: String(SAMPLE.yacht.price), aircraft: String(SAMPLE.aircraft.price),
  });
  const [year, setYear] = useState<BuyYear>(BUY_YEAR);
  const [origin, setOrigin] = useState<Origin>('kz');
  const [volume, setVolume] = useState(String(SAMPLE.car.volume));
  const [age, setAge] = useState<CarAge>('new');
  const [hp, setHp] = useState(String(SAMPLE.yacht.hp));
  const [kw, setKw] = useState(String(SAMPLE.aircraft.kw));
  const [airAge, setAirAge] = useState<AircraftAge>('new');
  const [total, setTotal] = useState(String(SAMPLE.property.total));
  const [countInput, setCount] = useState(String(SAMPLE.property.count));

  const isProperty = asset === 'property';
  const vehicle: Vehicle = isProperty ? 'car' : asset;
  const price = amount(prices[vehicle]);
  const limit = limitOf(vehicle, year);
  const tax = excise(vehicle, price, year);
  const cc = amount(volume);
  const yearMrp = MRP[year];
  const car = carTax(cc, age, yearMrp);
  const mrp = yachtMrp(amount(hp));
  const imported = origin !== 'kz';
  // Коэффициент возраста у самолётов — только для купленных за границей
  const airFactor = imported ? AIRCRAFT_AGE[airAge] : 1;
  const usual = asset === 'car' && origin === 'abroad' && tax > 0 ? Math.min(tax, importExcise(cc)) : 0;
  const yearly = asset === 'car' ? car.tax : asset === 'yacht' ? mrp * yearMrp : aircraftTax(amount(kw), airFactor, yearMrp);

  const value = amount(total);
  const count = Math.max(1, Math.floor(amount(countInput)));
  const over = value > PROPERTY_LIMIT;
  const property = propertyTax(value, count);

  const factor = age === 'mid' ? ' × 0,7' : age === 'old' ? ' × 0,5' : '';
  const base = `${car.mrp} ${tr('mrp')} × ${num(yearMrp)}\u00A0₸${car.extra > 0 ? ` + ${num(cc - car.over)} × 7\u00A0₸` : ''}`;
  const yearlyHow = asset === 'car'
    ? (cc <= 0 ? tr('electric') : factor && car.extra > 0 ? `(${base})${factor}` : `${base}${factor}`)
    : asset === 'yacht'
      ? `${mrp} ${tr('mrp')} × ${num(yearMrp)}\u00A0₸`
      : `${num(amount(kw))} ${tr('kwUnit')} × 4% × ${num(yearMrp)}\u00A0₸${airFactor > 1 ? ` × ${airFactor}` : ''}`;

  const propertyHow = over
    ? `${money(PROPERTY_BASE)} + 2% × ${money(value - PROPERTY_LIMIT)}`
    : tr(count > 1 ? 'propertyEach' : 'propertyScale', { n: count, amount: money(value / count) });

  const deadlines = isProperty
    ? [tr('dates.property', { year: TAX_YEAR, next: TAX_YEAR + 1 })]
    : [...(tax > 0 ? [tr(`dates.${origin}`)] : []), tr('dates.transport', { year, next: year + 1 })];

  const choice = <T extends string | number>(label: string, items: T[], current: T, set: (v: T) => void, text: (v: T) => string, hint?: string) => (
    <div role="group" aria-label={label}>
      <div className="text-sm font-medium text-gray-700 mb-2">{label}</div>
      <div className="flex flex-wrap gap-2">
        {items.map((v) => (
          <button key={v} type="button" aria-pressed={current === v} onClick={() => set(v)}
            className={`min-h-[44px] px-4 py-2 rounded-lg border text-sm ${current === v ? 'border-amber-700 bg-amber-50 text-amber-900 font-medium ring-1 ring-amber-700' : 'border-gray-300 bg-white text-gray-800'}`}>
            {text(v)}
          </button>
        ))}
      </div>
      {hint && <p className="mt-2 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const field = (id: string, label: string, val: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <input id={id} type="number" inputMode="numeric" min="0" value={val} onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const priceField = (id: string, label: string, val: string, set: (v: string) => void, max: number, step: number, hint?: string) => (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <RangeSlider ariaLabel={label} value={amount(val)} onChange={(v) => set(String(v))} min={0} max={max} step={step} formatValue={money} color="#b45309" />
      <input id={id} type="number" inputMode="numeric" min="0" value={val} onChange={(e) => set(e.target.value)} className={`${inputClass} mt-3`} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );

  const exportRows = isProperty
    ? [
      { label: tr('propertyValue'), value: money(value) },
      { label: tr('count'), value: String(count) },
      { label: tr('propertyResult', { year: TAX_YEAR }), value: money(property) },
    ]
    : [
      { label: tr(`price.${vehicle}`), value: money(price) },
      { label: tr('limit', { year }), value: money(limit) },
      { label: tr('excise'), value: money(tax) },
      { label: tr('yearly', { year }), value: asset === 'car' && cc <= 0 ? '—' : money(yearly) },
    ];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8 flex items-center gap-3">
        <div className="w-10 h-10 bg-amber-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <Crown className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="luxury-tax" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
          <div role="group" aria-label={tr('assetLabel')} className="grid grid-cols-2 gap-2">
            {ASSETS.map((a) => (
              <button key={a.id} type="button" onClick={() => setAsset(a.id)} aria-pressed={asset === a.id}
                className={`min-h-[44px] p-3 rounded-lg border text-left flex flex-col items-start gap-1 ${asset === a.id ? 'bg-amber-700 text-white border-amber-700' : 'bg-white border-gray-300 text-gray-900'}`}>
                <span aria-hidden="true">{a.icon}</span><span className="text-sm sm:text-base">{tr(`assets.${a.id}`)}</span>
              </button>
            ))}
          </div>

          {isProperty ? (
            <>
              {priceField('lux-total', tr('propertyValue'), total, setTotal, 2_000_000_000, 10_000_000, tr('propertyHint'))}
              {field('lux-count', tr('count'), countInput, setCount, tr('countHint'))}
            </>
          ) : (
            <>
              {priceField('lux-price', tr(`price.${vehicle}`), prices[vehicle], (v) => setPrices({ ...prices, [vehicle]: v }),
                vehicle === 'car' ? 300_000_000 : 1_000_000_000, vehicle === 'car' ? 500_000 : 1_000_000, origin === 'abroad' ? tr('customsHint') : undefined)}
              {choice(tr('year'), BUY_YEARS, year, setYear, String, tr('yearHint', { mrp: num(LIMIT_MRP[vehicle]), limit: money(limit) }))}
              {choice(tr('origin'), ORIGINS, origin, setOrigin, (o) => tr(`origins.${o}`))}
              {vehicle === 'car' && (
                <>
                  {field('lux-volume', tr('volume'), volume, setVolume, tr('volumeHint'))}
                  {choice(tr('age'), AGES, age, setAge, (a) => tr(`ages.${a}`))}
                </>
              )}
              {vehicle === 'yacht' && field('lux-hp', tr('hp'), hp, setHp)}
              {vehicle === 'aircraft' && (
                <>
                  {field('lux-kw', tr('kw'), kw, setKw)}
                  {imported && choice(tr('airAge'), AGES, airAge, setAirAge, (a) => tr(`airAges.${a}`))}
                </>
              )}
            </>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('results')}</h2>

          {isProperty ? (
            <div className={`rounded-lg p-5 border ${over ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200'}`}>
              <div className="text-sm text-gray-700">{tr('propertyResult', { year: TAX_YEAR })}</div>
              <div className={`text-3xl font-bold my-1 ${over ? 'text-amber-800' : 'text-green-800'}`}>{money(property)}</div>
              <div className="text-sm text-gray-700">{propertyHow}</div>
              <p className="text-sm text-gray-900 mt-3">
                {over ? tr('propertyOver') : tr('propertyUnder', { rest: money(PROPERTY_LIMIT - value) })}
              </p>
            </div>
          ) : (
            <>
              <div className={`rounded-lg p-5 border flex items-start gap-3 ${tax > 0 ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200'}`}>
                {tax > 0
                  ? <AlertCircle className="w-6 h-6 text-amber-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  : <CheckCircle2 className="w-6 h-6 text-green-700 flex-shrink-0 mt-0.5" aria-hidden="true" />}
                <div className="min-w-0">
                  <div className="text-sm text-gray-700">{tr('excise')}</div>
                  <div className={`text-3xl font-bold my-1 ${tax > 0 ? 'text-amber-800' : 'text-green-800'}`}>{money(tax)}</div>
                  <div className="text-sm text-gray-700">
                    {tax > 0 ? `10% × ${money(price)}` : tr('noExcise', { limit: money(limit), rest: money(limit - price) })}
                  </div>
                  {usual > 0 && <p className="text-sm text-gray-700 mt-2">{tr('usualExcise', { amount: money(usual) })}</p>}
                </div>
              </div>
              <div className="rounded-lg p-5 bg-gray-50">
                <div className="text-sm text-gray-700">{tr('yearly', { year })}</div>
                <div className="text-2xl font-bold text-gray-900 my-1">{asset === 'car' && cc <= 0 ? '—' : money(yearly)}</div>
                <div className="text-sm text-gray-600">{yearlyHow}</div>
              </div>
            </>
          )}

          <div className="bg-blue-50 rounded-lg p-4 flex items-start gap-3 text-sm text-blue-900">
            <CalendarClock className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              {deadlines.map((d) => <p key={d}>{d}</p>)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons
          data={{ title: tr('title'), subtitle: tr(`assets.${asset}`), sections: [{ title: tr('results'), data: exportRows }], footer: 'Calk.kz' }}
          filename="luxury-tax"
        />
      </div>

      <NextSteps calculatorId="luxury-tax" />
      <PageGuide guide={luxuryTaxGuide} />
      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="luxury-tax" />
      <MethodologySection calculatorId="luxury-tax" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('luxury-tax')}
      />
      <EmbedWidget calculatorId="luxury-tax" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="luxury-tax" />
    </div>
  );
}
