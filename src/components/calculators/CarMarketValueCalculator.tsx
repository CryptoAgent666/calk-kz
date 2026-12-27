import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Car } from 'lucide-react';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { LastUpdated } from '../ui/LastUpdated';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import {
  CAR_DATE, carAds, carEstimate, carOf, carPrice, CARS, carYears, LEVELS, NEWEST_YEAR, OLDEST_YEAR, typicalKm, yearIndex,
  type Drive, type Gear, type Level,
} from '../../data/carPrices';
import { carMarketValueGuide } from '../../data/guides/car-market-value';
import { formatLongDate, NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { pluralize } from '../../utils/pluralize';

const inputClass = 'w-full h-12 px-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-slate-500 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-slate-700 text-white border-slate-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const plain = (n: number, digits = 0) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
/** Оценка не точнее 10 000 ₸ */
const about = (n: number) => `${plain(Math.round(n / 10000) * 10000)}\u00A0₸`;
const change = (n: number) => `${n > 0 ? '+' : '−'}${about(Math.abs(n))}`;

const OTHER = 'other';
const BRANDS = [...new Set(CARS.map((c) => c.brand))];
const ALL_YEARS = Array.from({ length: NEWEST_YEAR - OLDEST_YEAR + 1 }, (_, i) => NEWEST_YEAR - i);

export default function CarMarketValueCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`car-market-value.${key}`, options) as string;

  const [modelId, setModelId] = useState('toyota-camry');
  const [year, setYear] = useState(2020);
  // null — пробег не трогали: стоит обычный для этого года
  const [km, setKm] = useState<string | null>(null);
  const [gear, setGear] = useState<Gear | null>(null);
  const [drive, setDrive] = useState<Drive | null>(null);
  const [level, setLevel] = useState<Level>('usual');
  const [repair, setRepair] = useState('0');
  const [refPrice, setRefPrice] = useState('12000000');
  const [refYear, setRefYear] = useState(NEWEST_YEAR);

  const car = carOf(modelId);
  const years = car ? carYears(car) : ALL_YEARS;
  const usualKm = typicalKm(year);
  const kmText = km ?? String(usualKm);
  const base = car ? carPrice(car, year) ?? 0 : (toNumber(refPrice) * yearIndex(year)) / yearIndex(refYear);
  const chosenGear = car?.gear && (gear ?? car.gear);
  const chosenDrive = car?.drive && (drive ?? car.drive);
  const r = carEstimate({ base, year, km: toNumber(kmText), car, gear: chosenGear, drive: chosenDrive, level, repair: toNumber(repair) });
  const ready = base > 0 && r.price > 0;
  const ads = car ? carAds(car, year) : 0;
  const carName = car ? `${car.brand} ${car.name}` : tr('otherName');

  const chooseModel = (id: string) => {
    setModelId(id);
    setGear(null);
    setDrive(null);
    const list = carOf(id);
    if (list) {
      const available = carYears(list);
      setYear((y) => Math.max(available[available.length - 1], Math.min(available[0], y)));
    }
  };

  interface Line { label: string; value: string; long?: boolean }
  const steps: Line[] = [{ label: car ? tr('lines.base', { year }) : tr('lines.otherBase', { year }), value: about(base) }];
  const add = (label: string, diff: number) => { if (Math.abs(diff) >= 5000) steps.push({ label, value: change(diff) }); };
  add(tr('lines.km', { km: plain(toNumber(kmText)) }), r.kmDiff);
  if (chosenGear) add(tr(`lines.gear.${chosenGear}`), r.gearDiff);
  if (chosenDrive) add(tr(`lines.drive.${chosenDrive}`), r.driveDiff);
  add(tr(`lines.level.${level}`), r.levelDiff);
  add(tr('lines.repair'), -toNumber(repair));
  const range = (a: number, b: number) => `${about(a)} – ${about(b)}`;
  const deals: Line[] = [
    { label: tr('lines.trade'), value: range(r.tradeLow, r.tradeHigh), long: true },
    { label: tr('lines.nextYear', { percent: plain(r.loss * 100, 1) }), value: about(r.nextYear) },
    { label: tr('lines.per10k'), value: `−${plain(Math.round(r.per10k / 1000) * 1000)}\u00A0₸` },
    { label: tr('lines.totalLoss'), value: about(r.totalLoss) },
  ];

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string) => (
    <div>
      <label htmlFor={`car-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`car-${id}`} type="number" inputMode="numeric" min="0" step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const chips = <T extends string>(id: string, label: string, options: readonly T[], value: T, set: (v: T) => void, text: (v: T) => string, grid: string, hint?: string) => (
    <div role="group" aria-labelledby={`car-${id}`}>
      <div id={`car-${id}`} className="block text-sm font-medium text-gray-700 mb-2">{label}</div>
      <div className={`grid gap-2 ${grid}`}>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => set(o)} className={chip(value === o)}>{text(o)}</button>
        ))}
      </div>
      {hint && <p className="mt-2 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const yearSelect = (id: string, label: string, value: number, set: (y: number) => void, list: number[]) => (
    <div>
      <label htmlFor={`car-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <select id={`car-${id}`} value={value} onChange={(e) => set(Number(e.target.value))} className={inputClass}>
        {list.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  );
  const rows = (lines: Line[]) => (
    <div className="divide-y divide-gray-100 text-sm">
      {lines.map((l) => (
        <div key={l.label} className={`flex justify-between items-baseline gap-x-3 py-2 text-gray-800 ${l.long ? 'flex-wrap' : ''}`}>
          <span className="min-w-0">{l.label}</span>
          <span className="text-right whitespace-nowrap">{l.value}</span>
        </div>
      ))}
    </div>
  );

  const exportData = {
    title: tr('heading'),
    subtitle: `${carName}, ${year}`,
    sections: ready ? [{
      title: tr('resultsTitle'),
      data: [{ label: tr('main'), value: about(r.price) }, { label: tr('range'), value: range(r.low, r.high) }, ...steps, ...deals].map(({ label, value }) => ({ label, value })),
    }] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-slate-600 to-slate-800 rounded-lg flex items-center justify-center">
          <Car className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="car-market-value" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div>
            <label htmlFor="car-model" className="block text-sm font-medium text-gray-700 mb-1">{tr('model')}</label>
            <select id="car-model" value={modelId} onChange={(e) => chooseModel(e.target.value)} className={inputClass}>
              <option value={OTHER}>{tr('other')}</option>
              {BRANDS.map((brand) => (
                <optgroup key={brand} label={brand}>
                  {CARS.filter((c) => c.brand === brand).map((c) => <option key={c.id} value={c.id}>{`${brand} ${c.name}`}</option>)}
                </optgroup>
              ))}
            </select>
          </div>

          {!car && (
            <div>
              <div className="grid grid-cols-2 gap-4 items-end">
                {field('ref-price', tr('refPrice'), refPrice, setRefPrice)}
                {yearSelect('ref-year', tr('refYear'), refYear, setRefYear, ALL_YEARS)}
              </div>
              <p className="mt-1 text-xs text-gray-600">{tr('refHint')}</p>
            </div>
          )}

          <div>
            <div className="grid grid-cols-2 gap-4 items-end">
              {yearSelect('year', tr('year'), year, setYear, years)}
              {field('km', tr('km'), kmText, setKm)}
            </div>
            <p className="mt-1 text-xs text-gray-600">{tr('kmHint', { year, km: plain(usualKm) })}</p>
          </div>

          {car?.gear && chosenGear && chips('gear', tr('gear'), ['auto', 'manual'] as const, chosenGear, setGear, (g) => tr(`gears.${g}`), 'grid-cols-2')}
          {car?.drive && chosenDrive && chips('drive', tr('drive'), ['two', 'awd'] as const, chosenDrive, setDrive, (d) => tr(`drives.${d}`), 'grid-cols-2')}

          {chips('level', tr('level'), LEVELS, level, setLevel, (l) => tr(`levels.${l}`), 'grid-cols-3', tr(`levelHints.${level}`))}
          {field('repair', tr('repair'), repair, setRepair, tr('repairHint'))}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!ready ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr(base > 0 ? 'repairTooBig' : 'emptyNote')}</p>
          ) : (
            <>
              <div className="bg-slate-50 rounded-lg p-5 border border-slate-200">
                <div className="text-sm text-gray-700">{tr('main')}</div>
                <div className="text-3xl font-bold text-slate-800">{about(r.price)}</div>
                <div className="text-sm text-gray-700 mt-1">{tr('range')}: <span className="whitespace-nowrap">{range(r.low, r.high)}</span></div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-900">{tr('stepsTitle')}</h3>
                {rows(steps)}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900">{tr('dealsTitle')}</h3>
                {rows(deals)}
              </div>

              <p className="text-xs text-gray-600">
                {car
                  ? ads > 0
                    ? tr('adsNote', { name: carName, year, date: formatLongDate(CAR_DATE, lang), ads: `${ads}\u00A0${pluralize(lang, ads, tr('adsForms.one'), tr('adsForms.many'), tr('adsForms.many'))}` })
                    : tr('adsNone', { name: carName, year })
                  : tr('otherNote')}
              </p>
            </>
          )}
        </div>
      </div>

      {ready && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="car-price" />
        </div>
      )}

      <NextSteps calculatorId="car-market-value" />
      <PageGuide guide={carMarketValueGuide} />
      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="car-market-value" />
      <MethodologySection calculatorId="car-market-value" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('car-market-value')}
      />
      <EmbedWidget calculatorId="car-market-value" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="car-market-value" />
    </div>
  );
}
