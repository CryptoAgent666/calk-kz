import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unitWord } from '../../utils/pluralize';
import { Wheat } from 'lucide-react';
import LocalizedLink from '../LocalizedLink';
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
import { getSources } from '../../data/calculatorSources';
import { farmLandTaxGuide } from '../../data/guides/farm-land-tax';
import {
  CENTRES, cityRate, correctable, decisionOf, DEFAULT_YEAR, DUE, farmTax, FARM_PENALTY, GARDEN, gardenTax, houseTax, industryRate,
  LAND_TYPES, PLOT_PENALTY, plotTax, REGIME_LIMITS, REGIME_RATE, SETTLEMENTS, settlementOf, USES, YARD, YEARS,
  type LandType, type Use, type Zone,
} from '../../data/landTax';
import { formatFixed, formatLongDate, NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-green-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-2 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-green-700 text-white border-green-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const plain = (n: number, digits = 2) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
/** Крупные суммы — в целых тенге, мелкие — с тиынами */
const tenge = (n: number) => `${n < 1000 && Math.abs(n - Math.round(n)) > 0.004 ? formatFixed(n, 2) : plain(n, 0)}\u00A0₸`;
const rateText = (n: number) => `${Number.isInteger(n) ? plain(n, 0) : formatFixed(n, 2)}\u00A0₸`;
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${plain(Math.abs(n), 1)}%`;

type Payer = 'general' | 'regime' | 'citizen';
const PAYERS: Payer[] = ['general', 'regime', 'citizen'];
type Benefit = 'none' | 'full' | 'home';
const BENEFITS: Benefit[] = ['none', 'full', 'home'];
const MONTHS = Array.from({ length: 12 }, (_, i) => 12 - i);
const CUSTOM = 'custom';

export default function FarmLandTaxCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const kk = lang === 'kk';
  const tr = (key: string, options?: Record<string, unknown>) => t(`farm-land-tax.${key}`, options) as string;
  const name = (id: string) => settlementOf(id)[lang];
  const day = (iso: string) => formatLongDate(iso, lang);

  const [type, setType] = useState<LandType>('farm');
  const [year, setYear] = useState<string>(String(DEFAULT_YEAR));
  const [months, setMonths] = useState(12);
  const [payer, setPayer] = useState<Payer>('general');
  const [ha, setHa] = useState('100');
  const [score, setScore] = useState('40');
  const [zone, setZone] = useState<Zone>('steppe');
  const [penalty, setPenalty] = useState(false);
  const [penaltyMonths, setPenaltyMonths] = useState(12);
  const [income, setIncome] = useState('40000000');
  const [area, setArea] = useState(1);
  const [place, setPlace] = useState('almaty');
  const [centre, setCentre] = useState(CENTRES[0]);
  const [plot, setPlot] = useState('8');
  const [house, setHouse] = useState('120');
  const [garden, setGarden] = useState('8');
  const [benefit, setBenefit] = useState<Benefit>('none');
  const [m2, setM2] = useState('1000');
  const [use, setUse] = useState<Use>('plain');
  const [zoneIndex, setZoneIndex] = useState('');
  const [percent, setPercent] = useState('0');
  const [plotHa, setPlotHa] = useState('5');
  const [plotScore, setPlotScore] = useState('20');

  const taxYear = YEARS.find((y) => String(y) === year) ?? DEFAULT_YEAR;
  const due = DUE[taxYear];
  const settlement = settlementOf(place);
  const decision = decisionOf(place, taxYear);
  const regime = type === 'farm' && payer === 'regime';
  const citizen = type === 'house' || type === 'garden' || (type === 'farm' && payer === 'citizen');
  const canCorrect = type === 'industry' || (type === 'city' && correctable(use));
  // Повышенные ставки: сельхозземля × 40, участок под строительство × 10 (кроме строк 27–30 ст. 577)
  const canPenalty = (type === 'farm' && payer === 'general') || type === 'industry' || (type === 'city' && correctable(use) && !settlement.noPenalty);
  const times = type === 'farm' ? FARM_PENALTY : PLOT_PENALTY;
  const period = { months, penaltyMonths: canPenalty && penalty ? Math.min(penaltyMonths, months) : 0 };

  const typedPercent = Math.max(-50, Math.min(50, parseFloat(percent) || 0));
  const picked = type === 'city' && decision && zoneIndex !== '' && zoneIndex !== CUSTOM ? decision.zones[Number(zoneIndex)] : undefined;
  const correction = !canCorrect ? 0 : type === 'industry' || zoneIndex === CUSTOM ? typedPercent : picked?.[1] ?? 0;

  interface Line { label: string; value: string; strong?: boolean }
  const lines: Line[] = [];
  let tax = 0;
  let note = '';

  if (regime) {
    tax = toNumber(income) * REGIME_RATE;
    note = tr('notes.regime', { income: tenge(toNumber(income)) });
    lines.push(
      { label: tr('lines.landTax'), value: tenge(0), strong: true },
      { label: tr('lines.limit', { n: area }), value: `${plain(REGIME_LIMITS[area - 1])}\u00A0${tr('ha')}` },
      { label: tr('lines.regimeFirst'), value: day(due.regimeFirst) },
      { label: tr('lines.regimeSecond'), value: day(due.regimeSecond) },
      { label: tr('lines.declaration'), value: day(due.declaration) },
    );
  } else if (type === 'farm' && payer === 'general') {
    const r = farmTax(toNumber(ha), zone, toNumber(score), period);
    const other = farmTax(toNumber(ha), zone === 'steppe' ? 'desert' : 'steppe', toNumber(score), period);
    tax = r.tax;
    note = tr('notes.rate', { rate: rateText(r.rate), area: `${plain(toNumber(ha))}\u00A0${tr('ha')}` });
    lines.push({ label: tr('lines.ratePerHa'), value: rateText(r.rate) });
    if (months < 12) lines.push({ label: tr('lines.fullYear'), value: tenge(r.year) });
    if (r.extra > 0) lines.push({ label: tr('lines.penalty', { times }), value: tenge(r.extra) });
    lines.push({ label: tr(`lines.other.${zone}`), value: tenge(other.tax) });
  } else if (type === 'house') {
    const s = settlement;
    const r = houseTax(s, toNumber(plot) * 100, toNumber(house), months);
    tax = benefit === 'none' ? r.tax : 0;
    note = benefit === 'none' ? tr('notes.house', { place: s[lang] }) : tr('notes.benefit');
    lines.push(
      { label: tr('lines.underHouse', { area: plain(r.under), rate: rateText(s.home) }), value: tenge(r.under * s.home) },
      { label: tr('lines.yard', { area: plain(r.first), rate: rateText(YARD.low) }), value: tenge(r.first * YARD.low) },
    );
    if (r.over > 0) lines.push({ label: tr('lines.yardOver', { area: plain(r.over), rate: rateText(r.rule.high) }), value: tenge(r.over * r.rule.high) });
    if (months < 12) lines.push({ label: tr('lines.fullYear'), value: tenge(r.year) });
  } else if (type === 'garden' || type === 'farm') {
    const sotki = type === 'garden' ? toNumber(garden) : toNumber(ha) * 100;
    const r = gardenTax(sotki, months);
    const free = type === 'garden' && benefit === 'full';
    tax = free ? 0 : r.tax;
    note = free ? tr('notes.benefit') : tr('notes.garden', { ha: plain(sotki / 100, 4) });
    lines.push({ label: tr('lines.gardenFirst', { area: plain(r.first), areaUnit: unitWord(lang, r.first, 'sotka', ''), rate: rateText(GARDEN.low) }), value: tenge(r.first * GARDEN.low) });
    if (r.over > 0) lines.push({ label: tr('lines.gardenOver', { area: plain(r.over), areaUnit: unitWord(lang, r.over, 'sotka', ''), rate: rateText(GARDEN.high) }), value: tenge(r.over * GARDEN.high) });
    if (months < 12) lines.push({ label: tr('lines.fullYear'), value: tenge(r.year) });
  } else {
    const inCity = type === 'city';
    const size = toNumber(inCity ? m2 : plotHa);
    const rate = inCity ? cityRate(settlement, settlementOf(centre), use) : industryRate(toNumber(plotScore));
    const r = plotTax(rate, size, correction, period);
    tax = r.tax;
    const corrected = rate * (1 + correction / 100);
    note = tr('notes.rate', { rate: rateText(corrected), area: `${plain(size)}\u00A0${tr(inCity ? 'sqm' : 'ha')}` });
    lines.push({ label: tr(inCity ? 'lines.ratePerM2' : 'lines.ratePerHa'), value: rateText(rate) });
    if (correction !== 0) lines.push({ label: tr('lines.corrected', { percent: signed(correction) }), value: rateText(corrected) });
    if (months < 12) lines.push({ label: tr('lines.fullYear'), value: tenge(r.year) });
    if (r.extra > 0) lines.push({ label: tr('lines.penalty', { times }), value: tenge(r.extra) });
    if (inCity && canCorrect && decision && zoneIndex === '') {
      const all = decision.zones.map(([, p]) => plotTax(rate, size, p, period).tax);
      const min = Math.min(...all);
      const max = Math.max(...all);
      lines.push({ label: tr('lines.byZones'), value: min === max ? tenge(max) : `${tenge(min)} – ${tenge(max)}` });
    }
  }
  if (!regime) {
    lines.push(...(citizen
      ? [{ label: tr('lines.notice'), value: day(due.notice) }, { label: tr('lines.pay'), value: day(due.citizen) }]
      : [{ label: tr('lines.declaration'), value: day(due.declaration) }, { label: tr('lines.pay'), value: day(due.pay) }]));
  }
  const free = (type === 'house' && benefit !== 'none') || (type === 'garden' && benefit === 'full');
  const ready = tax > 0 || free;
  const overLimit = regime && toNumber(ha) > REGIME_LIMITS[area - 1];
  const mainLabel = tr(regime ? 'main.regime' : citizen ? 'main.citizen' : 'main.land', { year: taxYear });

  const field = (id: string, label: string, text: string, set: (v: string) => void, hint?: string, min = '0') => (
    <div>
      <label htmlFor={`land-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`land-${id}`} type="number" inputMode="decimal" min={min} step="any" value={text}
        onChange={(e) => set(e.target.value)} className={inputClass} />
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const chips = <T extends string>(id: string, label: string, options: readonly T[], value: T, set: (v: T) => void, text: (v: T) => string, grid: string) => (
    <div role="group" aria-labelledby={`land-${id}`}>
      <div id={`land-${id}`} className="block text-sm font-medium text-gray-700 mb-2">{label}</div>
      <div className={`grid gap-2 ${grid}`}>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => set(o)} className={chip(value === o)}>{text(o)}</button>
        ))}
      </div>
    </div>
  );
  const select = (id: string, label: string, value: string, set: (v: string) => void, options: [string, string][], hint?: string) => (
    <div>
      <label htmlFor={`land-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <select id={`land-${id}`} value={value} onChange={(e) => set(e.target.value)} className={inputClass}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
  const monthOptions = (limit: number): [string, string][] => MONTHS.filter((m) => m <= limit).map((m) => [String(m), String(m)]);
  // Зоны у каждого города и года свои: при смене прежний выбор сбрасываем
  const choosePlace = (id: string) => { setPlace(id); setZoneIndex(''); };
  const chooseYear = (y: string) => { setYear(y); setZoneIndex(''); };
  const zoneName = ([zoneId, p]: [string, number]) => `${zoneId ? tr('zoneName', { zone: zoneId }) : tr('wholeCity')}: ${signed(p)}`;

  const placeSelect = select('place', tr('place'), place, choosePlace, SETTLEMENTS.map((s) => [s.id, s[lang]]));
  const benefitSelect = (list: Benefit[]) => select('benefit', tr('benefit'), list.includes(benefit) ? benefit : 'none', (v) => setBenefit(v as Benefit),
    list.map((b) => [b, tr(`benefits.${b}`)]), tr('benefitHint'));
  const percentField = field('percent', tr('percent'), percent, setPercent, tr('percentHint'), '-50');

  const exportData = {
    title: tr('heading'),
    subtitle: tr(`types.${type}`),
    sections: ready ? [{
      title: tr('resultsTitle'),
      data: [{ label: mainLabel, value: tenge(tax) }, ...lines.map(({ label, value }) => ({ label, value }))],
    }] : [],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-green-600 to-lime-700 rounded-lg flex items-center justify-center">
          <Wheat className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="farm-land-tax" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div>
            {chips('type', tr('type'), LAND_TYPES, type, setType, (o) => tr(`types.${o}`), 'grid-cols-2 [&>button:last-child]:col-span-2')}
            <p className="mt-2 text-xs text-gray-600">{tr(`typeHints.${type}`)}</p>
          </div>

          {type === 'farm' && (
            <>
              {chips('payer', tr('payer'), PAYERS, payer, setPayer, (p) => tr(`payers.${p}`), 'grid-cols-1 sm:grid-cols-3 lg:grid-cols-1')}
              {field('ha', tr('haLabel'), ha, setHa)}
              {payer === 'general' && (
                <>
                  {field('score', tr('score'), score, setScore, tr('scoreHint'), '1')}
                  {chips('zone', tr('zone'), ['steppe', 'desert'] as const, zone, setZone, (z) => tr(`zones.${z}`), 'grid-cols-1')}
                </>
              )}
              {regime && (
                <>
                  {field('income', tr('income'), income, setIncome, tr('incomeHint'))}
                  {select('area', tr('area'), String(area), (v) => setArea(Number(v)), REGIME_LIMITS.map((_, i) => [String(i + 1), tr(`areas.${i + 1}`)]))}
                </>
              )}
            </>
          )}

          {type === 'house' && (
            <>
              {placeSelect}
              <div className="grid grid-cols-2 gap-4 items-end">
                {field('plot', tr('plot'), plot, setPlot)}
                {field('house', tr('house'), house, setHouse)}
              </div>
              <p className="text-xs text-gray-600">{tr('houseHint')}</p>
              {benefitSelect(BENEFITS)}
            </>
          )}

          {type === 'garden' && (
            <>
              {field('garden', tr('plot'), garden, setGarden, tr('gardenHint'))}
              {benefitSelect(['none', 'full'])}
            </>
          )}

          {type === 'city' && (
            <>
              {placeSelect}
              {settlement.share && select('centre', tr('centre'), centre, setCentre, CENTRES.map((id) => [id, name(id)]), tr('centreHint', { percent: plain(settlement.rate * 100, 0) }))}
              {field('m2', tr('m2Label'), m2, setM2)}
              {select('use', tr('use'), use, (v) => setUse(v as Use), USES.map((u) => [u, tr(`uses.${u}`)]))}
              {canCorrect && select('zone-city', tr('cityZone'), zoneIndex, setZoneIndex, [
                ['', tr('zoneNone')],
                ...(decision?.zones ?? []).map((z, i): [string, string] => [String(i), zoneName(z)]),
                [CUSTOM, tr('zoneCustom')],
              ], tr(decision ? 'cityZoneHint' : 'cityZoneUnknown'))}
              {canCorrect && zoneIndex === CUSTOM && percentField}
            </>
          )}

          {type === 'industry' && (
            <>
              {field('plot-ha', tr('haLabel'), plotHa, setPlotHa)}
              {field('plot-score', tr('score'), plotScore, setPlotScore, tr('scoreHint'))}
              {percentField}
            </>
          )}

          <div className="grid grid-cols-2 gap-4 items-end">
            {chips('year', tr('year'), YEARS.map(String), year, chooseYear, (y) => y, 'grid-cols-2')}
            {!regime && select('months', tr('months'), String(months), (v) => setMonths(Number(v)), monthOptions(12))}
          </div>

          {canPenalty && (
            <div>
              <label className="flex items-start gap-3 min-h-[44px] text-sm text-gray-800">
                <input type="checkbox" checked={penalty} onChange={(e) => setPenalty(e.target.checked)} className="mt-0.5 w-5 h-5 accent-green-700" />
                <span>{tr(type === 'farm' ? 'penaltyFarm' : 'penaltyPlot', { times })}</span>
              </label>
              {penalty && (
                <div className="mt-2">
                  {select('penalty-months', tr('penaltyMonths'), String(period.penaltyMonths), (v) => setPenaltyMonths(Number(v)), monthOptions(months))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!ready ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">{tr('emptyNote')}</p>
          ) : (
            <>
              <div className="bg-gradient-to-r from-green-50 to-lime-50 rounded-lg p-5 border border-green-200">
                <div className="text-sm text-gray-700">{mainLabel}</div>
                <div className="text-3xl font-bold text-green-800">{tenge(tax)}</div>
                <div className="text-sm text-gray-700 mt-1">{note}</div>
              </div>

              {overLimit && (
                <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">
                  {tr('overLimit', { limit: plain(REGIME_LIMITS[area - 1]) })}
                </p>
              )}

              {!free && (
                <div className="divide-y divide-gray-100 text-sm">
                  {lines.map((l) => (
                    <div key={l.label} className={`flex justify-between items-baseline gap-3 py-2 ${l.strong ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>
                      <span className="min-w-0">{l.label}</span>
                      <span className="text-right">{l.value}</span>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-gray-600">{tr(`resultNotes.${type === 'farm' ? payer : type === 'city' && !canCorrect ? use : type}`)}</p>
              {(type === 'house' || type === 'garden') && (
                <LocalizedLink to="/calculator/property-tax/" className="inline-flex items-center min-h-[44px] text-sm font-medium text-green-800 underline">
                  {tr('propertyLink')}
                </LocalizedLink>
              )}
              {type === 'city' && canCorrect && decision && (
                <a href={`https://adilet.zan.kz/${kk ? 'kaz' : 'rus'}/docs/${decision.doc}`} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center min-h-[44px] text-sm font-medium text-green-800 underline">
                  {tr('decisionLink', { place: name(place) })}
                </a>
              )}
            </>
          )}
        </div>
      </div>

      {ready && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="land-tax" />
        </div>
      )}

      <NextSteps calculatorId="farm-land-tax" />
      <PageGuide guide={farmLandTaxGuide} />
      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="farm-land-tax" />
      <MethodologySection calculatorId="farm-land-tax" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('farm-land-tax')}
      />
      <EmbedWidget calculatorId="farm-land-tax" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="farm-land-tax" />
    </div>
  );
}
