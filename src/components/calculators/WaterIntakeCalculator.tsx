import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Droplets } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { MedicalDisclaimer } from '../ui/MedicalDisclaimer';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { PageGuide } from '../ui/PageGuide';
import { RangeSlider } from '../ui/RangeSlider';
import { QuickAnswer } from '../ui/QuickAnswer';
import { waterIntakeGuide } from '../../data/guides/water-intake';
import { toMinutes } from '../../data/sleepNorms';
import {
  adultWater, CHILD_AGES, childAge, childDrink, DEFAULT_CHILD, drinkTimes, EFSA_ADULT, FOOD_ML, GLASSES,
  litres, MAX_COUNTED_WEIGHT, MIN_ADULT_WEIGHT, PER_KG, PER_KG_OPTIONS, portions, STATE_ML, TRAINING_OPTIONS,
} from '../../data/waterNorms';
import type { WaterState, WaterWho } from '../../data/waterNorms';
import { clampInput } from '../../utils/clampInput';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';

const WHO: WaterWho[] = ['woman', 'man', 'child'];
const STATES: WaterState[] = ['none', 'pregnant', 'breastfeeding'];
const MAX_WEIGHT = 250;

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-sky-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-3 py-2 min-h-[44px] rounded-lg border text-sm ${active ? 'bg-sky-700 text-white border-sky-700' : 'bg-white text-gray-800 border-gray-300'}`;
const num = (n: number, digits = 0) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });

export default function WaterIntakeCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`water-intake.${key}`, options) as string;
  const kk = i18n.language === 'kk';

  const [who, setWho] = useState<WaterWho>('woman');
  const [weight, setWeight] = useState('70');
  const [perKg, setPerKg] = useState(PER_KG);
  const [hot, setHot] = useState(false);
  const [training, setTraining] = useState(0);
  const [state, setState] = useState<WaterState>('none');
  const [ageId, setAgeId] = useState(DEFAULT_CHILD);
  const [glass, setGlass] = useState(250);
  const [wake, setWake] = useState('07:00');
  const [bed, setBed] = useState('23:00');

  const ml = (n: number) => `${num(n)}\u00A0мл`;
  const l = (n: number) => `${num(litres(n), 2)}\u00A0л`;

  const pickWho = (w: WaterWho) => {
    if ((w === 'child') !== (who === 'child')) {
      setGlass(w === 'child' ? 200 : 250);
      setBed(w === 'child' ? '21:00' : '23:00');
    }
    setWho(w);
  };

  const child = who === 'child';
  const age = childAge(ageId);
  const infant = child && ageId === 'm6';
  const w = Math.max(0, parseFloat(weight.replace(',', '.')) || 0);
  const adult = adultWater(w, { perKg, training, hot, state: who === 'woman' ? state : 'none' });
  const childTotal = (age.total[0] + age.total[1]) / 2;
  const drink = child ? childDrink(age) : adult.drink;
  const ready = child || w >= MIN_ADULT_WEIGHT;

  const count = portions(drink, glass);
  const glasses = `${num(count)}\u00A0${kk ? 'стақан' : pluralizeRu(count, 'стакан', 'стакана', 'стаканов')}`;
  const times = drinkTimes(count, glass, toMinutes(wake) ?? 420, toMinutes(bed) ?? 1380);

  const totalText = child && age.total[0] !== age.total[1]
    ? `${num(litres(age.total[0]), 2)}–${l(age.total[1])}`
    : l(child ? childTotal : adult.total);
  const norm = who === 'man' ? EFSA_ADULT.man : EFSA_ADULT.woman + (who === 'woman' ? STATE_ML[state] : 0);
  // Формула считает от веса: у лёгких занижает, а вес больше 100 кг считаем как 100
  const note = child ? '' : adult.base + adult.state < norm * 0.9 ? tr(perKg === 40 ? 'lowNoteMax' : 'lowNote', { norm: l(norm) }) : w > MAX_COUNTED_WEIGHT ? tr('heavyNote') : '';

  const rows = child ? [
    { label: tr('rows.efsaChild'), value: totalText },
    ...(infant ? [] : [{ label: tr('rows.food'), value: `−${ml(Math.round((childTotal - drink) / 10) * 10)}` }]),
  ] : [
    { label: tr('rows.base', { perKg, weight: num(Math.min(w, MAX_COUNTED_WEIGHT), 1) }), value: ml(adult.base) },
    ...(adult.training ? [{ label: tr('rows.training'), value: `+${ml(adult.training)}` }] : []),
    ...(adult.heat ? [{ label: tr('rows.heat'), value: `+${ml(adult.heat)}` }] : []),
    ...(adult.state ? [{ label: tr(`states.${state}`), value: `+${ml(adult.state)}` }] : []),
    { label: tr('rows.food'), value: `−${ml(Math.min(FOOD_ML, adult.total))}` },
    { label: tr(`rows.efsa.${who === 'man' ? 'man' : state === 'none' ? 'woman' : state}`), value: l(norm) },
  ];

  const selectField = (id: string, label: string, value: string | number, set: (v: string) => void, items: { value: string | number; text: string }[]) => (
    <div>
      <label htmlFor={`water-intake-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <select id={`water-intake-${id}`} value={value} onChange={(e) => set(e.target.value)} className={inputClass}>
        {items.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
      </select>
    </div>
  );
  const timeField = (id: string, label: string, value: string, set: (v: string) => void) => (
    <div>
      <label htmlFor={`water-intake-${id}`} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input id={`water-intake-${id}`} type="time" value={value} onChange={(e) => e.target.value && set(e.target.value)} className={inputClass} />
    </div>
  );

  const exportData = {
    title: tr('title'),
    subtitle: child ? (kk ? age.kk : age.ru) : `${tr(`who.${who}`)}, ${num(w, 1)} кг`,
    sections: [
      { title: tr('resultsTitle'), data: [
        { label: tr('totalLabel'), value: totalText },
        ...(infant ? [] : [{ label: tr('drinkLabel'), value: `${l(drink)} (${glasses}, ${ml(glass)})` }]),
        ...rows,
      ] },
      ...(infant || !times.length ? [] : [{ title: tr('planTitle'), data: times.map((time) => ({ label: time, value: ml(glass) })) }]),
    ],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-sky-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <Droplets className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="water-intake" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div role="group" aria-label={tr('whoLabel')} className="grid grid-cols-3 gap-2">
            {WHO.map((x) => (
              <button key={x} type="button" aria-pressed={who === x} onClick={() => pickWho(x)} className={chip(who === x)}>
                {tr(`who.${x}`)}
              </button>
            ))}
          </div>

          {child ? selectField('age', tr('age'), ageId, setAgeId, CHILD_AGES.map((a) => ({ value: a.id, text: kk ? a.kk : a.ru }))) : (
            <>
              <div>
                <label htmlFor="water-intake-weight" className="block text-sm font-medium text-gray-700 mb-1">{tr('weight')}</label>
                <input id="water-intake-weight" type="number" inputMode="decimal" min="1" max={MAX_WEIGHT} step="any" value={weight}
                  onChange={(e) => setWeight(clampInput(e.target.value, MAX_WEIGHT))} className={`${inputClass} mb-5`} />
                <RangeSlider ariaLabel={tr('weight')} value={w} onChange={(v) => setWeight(String(v))} min={40} max={150} step={1}
                  showValue={false} formatValue={(v) => `${v}\u00A0кг`} color="#0369a1" />
              </div>

              <div role="group" aria-label={tr('perKg')}>
                <div className="block text-sm font-medium text-gray-700 mb-1">{tr('perKg')}</div>
                <div className="grid grid-cols-3 gap-2">
                  {PER_KG_OPTIONS.map((x) => (
                    <button key={x} type="button" aria-pressed={perKg === x} onClick={() => setPerKg(x)} className={chip(perKg === x)}>
                      {ml(x)}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-gray-600">{tr('perKgHint')}</p>
              </div>

              <div role="group" aria-label={tr('weather')}>
                <div className="block text-sm font-medium text-gray-700 mb-1">{tr('weather')}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" aria-pressed={!hot} onClick={() => setHot(false)} className={chip(!hot)}>{tr('normal')}</button>
                  <button type="button" aria-pressed={hot} onClick={() => setHot(true)} className={chip(hot)}>{tr('hot')}</button>
                </div>
              </div>

              {selectField('training', tr('training'), training, (v) => setTraining(Number(v)),
                TRAINING_OPTIONS.map((m) => ({ value: m, text: m ? `${m} мин` : tr('noTraining') })))}
              {who === 'woman' && selectField('state', tr('stateLabel'), state, (v) => setState(v as WaterState),
                STATES.map((s) => ({ value: s, text: tr(`states.${s}`) })))}
            </>
          )}

          {!infant && (
            <>
              {selectField('glass', tr('glass'), glass, (v) => setGlass(Number(v)), GLASSES.map((g) => ({ value: g, text: ml(g) })))}
              <div className="grid grid-cols-2 gap-3">
                {timeField('wake', tr('wake'), wake, setWake)}
                {timeField('bed', tr('bed'), bed, setBed)}
              </div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          {!ready ? <p className="text-gray-700">{tr(w > 0 ? 'tooLight' : 'empty')}</p> : (
            <>
              <div className="bg-sky-50 rounded-lg p-5 border border-sky-200">
                {infant ? (
                  <>
                    <div className="text-sm text-gray-700">{tr('totalLabel')}</div>
                    <div className="text-4xl font-bold text-sky-800">{totalText}</div>
                    <p className="text-sm text-gray-700 mt-1">{tr('infantHint')}</p>
                  </>
                ) : (
                  <>
                    <div className="text-sm text-gray-700">{tr('drinkLabel')}</div>
                    <div className="text-4xl font-bold text-sky-800">{l(drink)}</div>
                    <p className="text-sm text-gray-700 mt-1">{tr(child ? 'drinkHintChild' : 'drinkHint', { glasses, glass: ml(glass) })}</p>
                    <p className="text-sm text-gray-700 mt-3 pt-3 border-t border-sky-200">{tr('totalHint', { total: totalText })}</p>
                  </>
                )}
              </div>

              {note && <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">{note}</p>}

              <div>
                <h3 className="font-semibold text-gray-900">{tr('breakdown')}</h3>
                <div className="divide-y divide-gray-100 text-sm">
                  {rows.map((r) => (
                    <div key={r.label} className="flex justify-between items-baseline gap-3 py-2 text-gray-800">
                      <span className="min-w-0">{r.label}</span>
                      <span className="text-right whitespace-nowrap font-medium text-gray-900">{r.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {!infant && (
                <div>
                  <h3 className="font-semibold text-gray-900">{tr('planTitle')}</h3>
                  {times.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-2 text-sm">
                      {times.map((time) => (
                        <li key={time} className="rounded-lg bg-sky-50 px-3 py-2 font-medium text-sky-900 tabular-nums">{time}</li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 text-xs text-gray-600">{tr(times.length ? 'planNote' : 'planMany', { glass: ml(glass) })}</p>
                </div>
              )}

              <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">{tr(child ? 'childWarning' : 'warning')}</p>
            </>
          )}
        </div>
      </div>

      {ready && (
        <div className="mt-8">
          <ExportButtons data={exportData} filename="water-intake" />
        </div>
      )}

      <PageGuide guide={waterIntakeGuide} />

      <ExpertBlock />

      {/* Medical sources (Apple App Store Guideline 1.4.1 compliance) */}
      <MedicalDisclaimer
        sources={[
          { title: tr('sources.moh'), url: 'https://adilet.zan.kz/kaz/docs/D23RRA00069', description: tr('sources.mohText') },
          { title: tr('sources.ncoz'), url: 'https://hls.kz/ru/archives/46965', description: tr('sources.ncozText') },
          { title: 'EFSA — Dietary Reference Values for water (2010)', url: 'https://www.efsa.europa.eu/en/efsajournal/pub/1459', description: tr('sources.efsaText') },
          { title: 'NICE CG32 — Nutrition support for adults', url: 'https://www.nice.org.uk/guidance/cg32/chapter/Recommendations', description: tr('sources.niceText') },
        ]}
      />

      <CalculatorExamples calculatorId="water-intake" />

      <MethodologySection calculatorId="water-intake" />

      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={[
          { title: tr('sources.moh'), url: 'https://adilet.zan.kz/kaz/docs/D23RRA00069' },
          { title: tr('sources.ncoz'), url: 'https://hls.kz/ru/archives/46965' },
          { title: 'EFSA DRV for water (2010)', url: 'https://www.efsa.europa.eu/en/efsajournal/pub/1459' },
        ]}
      />
      <EmbedWidget calculatorId="water-intake" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="water-intake" />
    </div>
  );
}
