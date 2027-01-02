import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle, ChevronDown, FileQuestion, HandCoins, Layers, ShieldCheck, Users, Wrench, XCircle } from 'lucide-react';
import LocalizedLink from '../LocalizedLink';
import SharePrintButtons from '../SharePrintButtons';
import { FAQSection } from '../ui/FAQSection';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExportButtons } from '../ui/ExportButtons';
import { MoneyInput } from '../ui/MoneyInput';
import { QuickAnswer } from '../ui/QuickAnswer';
import { NextSteps } from '../ui/NextSteps';
import { CHOICE, Checkbox, FIELD, FieldLabel, fieldBorder } from '../ui/PayBasis';
import { getSources } from '../../data/calculatorSources';
import {
  AREA, BUSINESSES, CARS, HOMES, LANDS, ROWS, familyLevel,
  type Business, type Car, type FamilyInput, type Homes, type Land, type Row, type Sign,
} from '../../utils/familyLevel';
import { NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';

const ID = 'family-wellbeing';
const MAX_MEMBERS = 15;
/** Девять цифр для такой семьи — опечатка, и на узком экране они не помещаются в поле */
const MAX_INCOME = 99_999_999;
const QUARTER_MONTHS = 3;

const LEVELS = ['a', 'b', 'c', 'd', 'e'] as const;
const LEVEL_COLOR: Record<(typeof LEVELS)[number], string> = {
  a: 'bg-rose-700', b: 'bg-amber-700', c: 'bg-emerald-700', d: 'bg-sky-700', e: 'bg-slate-700',
};
const BENEFITS = ['birth', 'care', 'many', 'mothers', 'disability', 'survivor', 'special', 'care1', 'child', 'funeral'] as const;
const FREE = ['fund', 'pension', 'disability', 'orphans', 'asp'] as const;
const STEPS = ['sms', 'consent', 'refuse', 'level'] as const;
const FAMILY = ['children', 'adults', 'relatives', 'income'] as const;
const NOT_COUNTED = ['benefits', 'old', 'savings'] as const;
const LOWERS = ['people', 'loans', 'pledge'] as const;
const FIX = ['look', 'where', 'help', 'term'] as const;
const UNKNOWN = ['text', 'points', 'metres', 'pm'] as const;

const PRESS = [
  { name: '«Заң газеті»', url: 'https://zanmedia.kz/komu-polozhena-podderzhka/167526/' },
  { name: 'The Tenge', url: 'https://the-tenge.kz/articles/kak-izmenili-metodiku-opredeleniya-blagopoluchiya' },
  { name: 'BAQ.KZ', url: 'https://rus.baq.kz/posobiya-po-novomu-kto-sohranit-vyplaty-i-kak-budut-otsenivat-blagosostoyanie-semi-s-2027-goda-320057182/' },
] as const;

const NOTHING = { homes: 'none', area: 0, car: 'none', business: 'none', commercial: false, land: 'none', cattle: false, machinery: false } as const;
/** Первый пример — семья, которую министр разобрал на брифинге 16.10.2026 */
const EXAMPLES: { id: string; input: FamilyInput }[] = [
  { id: 'minister', input: { ...NOTHING, members: 6, monthIncome: 6 * 458_000, homes: 'many', area: 780, car: 'luxury', commercial: true } },
  { id: 'couple', input: { ...NOTHING, members: 2, monthIncome: 1_050_000 + 900_000, homes: 'one', area: 60 } },
  { id: 'flats', input: { ...NOTHING, members: 5, monthIncome: 900_000, homes: 'many', area: 330, car: 'premium' } },
  { id: 'four', input: { ...NOTHING, members: 4, monthIncome: 800_000, homes: 'one', area: 80 } },
];

/** Округляем вниз: «6,0 минимума» без признака B выглядело бы ошибкой */
const number = (n: number) => (Math.floor(n * 10 + 1e-6) / 10).toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 1 });
const tenge = (n: number) => `${Math.round(n).toLocaleString(NUMBER_LOCALE)}\u00A0₸`;

const LINK = 'font-medium text-emerald-800 underline';
const CARD = 'rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6';

function Points({ items, no = false }: { items: string[]; no?: boolean }) {
  const Icon = no ? XCircle : CheckCircle;
  return (
    <ul className="space-y-2 text-sm text-gray-700">
      {items.map((text) => (
        <li key={text} className="flex items-start gap-2">
          <Icon className={`mt-0.5 h-4 w-4 flex-shrink-0 ${no ? 'text-gray-400' : 'text-emerald-600'}`} aria-hidden="true" />
          <span className="min-w-0">{text}</span>
        </li>
      ))}
    </ul>
  );
}

function Heading({ icon: Icon, color, children }: { icon: typeof Users; color: string; children: ReactNode }) {
  return (
    <h2 className="mb-3 flex items-start gap-2 text-xl font-semibold text-gray-900">
      <Icon className={`mt-1 h-5 w-5 flex-shrink-0 ${color}`} aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </h2>
  );
}

export default function FamilyWellbeingCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`${ID}.${key}`, options) as string;

  const [members, setMembers] = useState(4);
  const [income, setIncome] = useState('800000');
  const [perQuarter, setPerQuarter] = useState(false);
  const [homes, setHomes] = useState<Homes>('one');
  const [area, setArea] = useState('80');
  const [car, setCar] = useState<Car>('none');
  const [business, setBusiness] = useState<Business>('none');
  const [commercial, setCommercial] = useState(false);
  const [land, setLand] = useState<Land>('none');
  const [cattle, setCattle] = useState(false);
  const [machinery, setMachinery] = useState(false);

  const sum = Number(income);
  const filled = income !== '' && Number.isFinite(sum);
  const tooLarge = filled && sum > MAX_INCOME;
  const ready = filled && !tooLarge;

  const result = useMemo(
    () => familyLevel({
      members, monthIncome: ready ? sum / (perQuarter ? QUARTER_MONTHS : 1) : 0,
      homes, area: Number(area) || 0, car, business, commercial, land, cattle, machinery,
    }),
    [members, ready, sum, perQuarter, homes, area, car, business, commercial, land, cattle, machinery],
  );
  const { signs, total, enough } = result;

  const rowValue: Record<Row, string> = {
    income: tenge(result.perCapita),
    homes: homes === 'none' ? tr('homesNone') : !Number(area) ? tr('homesNoArea') : tr(homes === 'one' ? 'homesOne' : 'homesMany', { area: number(result.areaPerPerson) }),
    car: tr(`carOpt.${car}`),
    business: tr(`businessOpt.${business}`),
    commercial: tr('yes'),
    land: tr(`landOpt.${land}`),
    cattle: tr('cattleValue'),
    machinery: tr('yes'),
  };
  // Доход, жильё, машина и бизнес видны всегда, остальное — если семья это отметила
  const rows = ROWS.filter((row, i) => i < 4 || signs[row]);
  const mark = (sign: Sign | null) => tr(`mark.${sign ?? 'no'}`);
  const stateText = enough ? tr('state.many', { a: result.a, b: result.b }) : tr(total ? 'state.one' : 'state.none');
  const headline = `${tr('count')}: ${total}`;
  const pmText = tr('rowPm', { n: number(result.pmShare) });

  const inputLines = [
    { label: tr('members'), value: String(members) },
    { label: `${tr('income')}, ${tr(perQuarter ? 'perQuarter' : 'perMonth')}`, value: tenge(sum) },
    { label: tr('homes'), value: `${tr(`homesOpt.${homes}`)}${homes !== 'none' && Number(area) ? `, ${area}\u00A0м²` : ''}` },
  ];
  const signLines = rows.map((row) => ({ label: tr(`row.${row}`), value: `${rowValue[row]}${row === 'income' ? ` (${pmText})` : ''} — ${mark(signs[row])}` }));
  const asText = (lines: { label: string; value: string }[]) => lines.map(({ label, value }) => `${label}: ${value}`).join('\n');

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-emerald-600 to-teal-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <Users className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('description')}</p>
        </div>
      </div>

      {/* Форма и ответ — сразу под заголовком. На телефоне карточки идут подряд, на компьютере ответ справа. */}
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
        <div className={`${CARD} lg:self-start`}>
          <h2 className="sr-only">{tr('inputData')}</h2>

          <FieldLabel htmlFor="fwIncome">{tr('income')}</FieldLabel>
          <div className="grid grid-cols-[5fr_4fr] gap-3">
            <MoneyInput compact id="fwIncome" value={income} onChange={setIncome} invalid={tooLarge} placeholder="0" />
            <select id="fwPeriod" aria-label={tr('period')} value={perQuarter ? 'quarter' : 'month'} onChange={(e) => setPerQuarter(e.target.value === 'quarter')} className={`${FIELD} ${fieldBorder(false)}`}>
              <option value="month">{tr('perMonth')}</option>
              <option value="quarter">{tr('perQuarter')}</option>
            </select>
          </div>
          {tooLarge && <p role="alert" className="mt-1.5 text-sm text-red-700">{tr('tooLarge')}</p>}
          <p className="mt-1.5 text-xs text-gray-600">
            {tr(perQuarter ? 'incomeHintQuarter' : 'incomeHint')}{' '}
            <a href="#fw-family" className={LINK}>{tr('incomeLink')}</a>
          </p>

          <div className="mt-4 grid grid-cols-2 items-end gap-3">
            <div>
              <FieldLabel htmlFor="fwMembers">{tr('members')}</FieldLabel>
              <select id="fwMembers" value={members} onChange={(e) => setMembers(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                {Array.from({ length: MAX_MEMBERS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="fwHomes">{tr('homes')}</FieldLabel>
              <select id="fwHomes" value={homes} onChange={(e) => setHomes(e.target.value as Homes)} className={`${FIELD} ${fieldBorder(false)}`}>
                {HOMES.map((v) => <option key={v} value={v}>{tr(`homesOpt.${v}`)}</option>)}
              </select>
            </div>
            {homes !== 'none' && (
              <div>
                <FieldLabel htmlFor="fwArea">{tr('area')}</FieldLabel>
                <input
                  id="fwArea" type="text" inputMode="numeric" autoComplete="off" placeholder="0" value={area} aria-describedby="fwAreaHint"
                  onChange={(e) => setArea(e.target.value.replace(/\D/g, '').slice(0, 5))}
                  className={`${FIELD} ${fieldBorder(false)}`}
                />
              </div>
            )}
            {homes !== 'none' && <p id="fwAreaHint" className="self-center pt-6 text-xs text-gray-600">{tr('areaHint')}</p>}
          </div>

          <fieldset className="mt-4">
            <legend className="mb-1.5 text-sm font-medium text-gray-700">{tr('car')}</legend>
            <div className="grid grid-cols-3 gap-2">
              {CARS.map((v) => <button key={v} id={`fwCar-${v}`} type="button" aria-pressed={car === v} onClick={() => setCar(v)} className={CHOICE(car === v)}>{tr(`carOpt.${v}`)}</button>)}
            </div>
            <p className="mt-1.5 text-xs text-gray-600">{tr('carHint')}</p>
          </fieldset>

          <fieldset className="mt-4">
            <legend className="mb-1.5 text-sm font-medium text-gray-700">{tr('business')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {BUSINESSES.map((v) => <button key={v} id={`fwBusiness-${v}`} type="button" aria-pressed={business === v} onClick={() => setBusiness(v)} className={CHOICE(business === v)}>{tr(`businessOpt.${v}`)}</button>)}
            </div>
          </fieldset>

          <div className="mt-3">
            <Checkbox id="fwCommercial" label={tr('commercial')} checked={commercial} onChange={setCommercial} />
          </div>

          <details className="group mt-3 border-t border-gray-200">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 pt-2 text-sm [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-medium text-gray-900">{tr('more')}</span>
                <span className="block text-xs text-gray-600">{tr('moreHint')}</span>
              </span>
              <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-2 pt-4">
              <div>
                <FieldLabel htmlFor="fwLand">{tr('land')}</FieldLabel>
                <select id="fwLand" value={land} onChange={(e) => setLand(e.target.value as Land)} className={`${FIELD} ${fieldBorder(false)}`}>
                  {LANDS.map((v) => <option key={v} value={v}>{tr(`landOpt.${v}`)}</option>)}
                </select>
              </div>
              <Checkbox id="fwCattle" label={tr('cattle')} checked={cattle} onChange={setCattle} />
              <Checkbox id="fwMachinery" label={tr('machinery')} checked={machinery} onChange={setMachinery} />
            </div>
          </details>
        </div>

        <div className={`${CARD} lg:self-start`}>
          <h2 className="mb-3 text-lg font-semibold text-gray-900">{tr('resultTitle')}</h2>
          {ready ? (
            <div className="space-y-4">
              <div id="fwResult" data-a={result.a} data-b={result.b} data-band={result.band} className={`rounded-lg bg-gradient-to-r p-4 ${enough ? 'from-amber-50 to-orange-50' : 'from-emerald-50 to-teal-50'}`}>
                <div className={`text-2xl font-bold ${enough ? 'text-amber-900' : 'text-emerald-800'}`}>{headline}</div>
                <p className="mt-1 text-sm text-gray-800">{tr('need')} {stateText}</p>
                <p className="mt-2 text-sm text-gray-800">{tr(enough ? 'meaning.many' : 'meaning.few')}</p>
                <p className="mt-2 text-sm"><a href="#fw-benefits" className={LINK}>{tr('benefitsLink')}</a></p>
              </div>

              <ul id="fwRows" className="divide-y divide-gray-100 text-sm">
                {rows.map((row) => (
                  <li key={row} className="flex items-start justify-between gap-3 py-2">
                    <span className="min-w-0 text-gray-700">
                      <span className="block">{tr(`row.${row}`)}</span>
                      <span className="block font-semibold text-gray-900">{rowValue[row]}</span>
                      {row === 'income' && <span className="block text-xs text-gray-600">{pmText}</span>}
                    </span>
                    <span className={`flex-shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                      signs[row] === 'a' ? 'bg-rose-100 text-rose-900' : signs[row] === 'b' ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-700'
                    }`}>{mark(signs[row])}</span>
                  </li>
                ))}
              </ul>

              <div id="fwBand" className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
                <p>
                  {tr(`band.${result.band}`)}
                  {result.band === 'low' && <>{' '}<LocalizedLink to="/calculator/social-assistance/" className={LINK}>{tr('aspLink')}</LocalizedLink></>}
                </p>
                {result.border && <p id="fwBorder">{tr(`border.${result.border}`)}</p>}
                {homes === 'one' && result.areaPerPerson >= AREA.b && <p id="fwBig">{tr('homesBig')}</p>}
                <p>{tr('noLevel')}{' '}<a href="#fw-unknown" className={LINK}>{tr('noLevelLink')}</a></p>
              </div>

              <SharePrintButtons
                title={tr('title')}
                description={headline}
                results={`${asText(inputLines)}\n\n${asText(signLines)}\n\n${tr('need')}`}
              />
            </div>
          ) : (
            <p className="py-8 text-center text-gray-600">{tooLarge ? tr('tooLarge') : tr('fillIncome')}</p>
          )}
        </div>
      </div>

      <NextSteps calculatorId={ID} />

      <div className={`mt-8 scroll-mt-24 ${CARD}`} id="fw-levels">
        <Heading icon={Layers} color="text-blue-600">{tr('levelsTitle')}</Heading>
        <p className="mb-4 text-sm text-gray-700">{tr('levelsIntro')}</p>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {LEVELS.map((level) => (
            <section key={level} className="rounded-lg border border-gray-200 p-4">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-gray-900">
                <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-white ${LEVEL_COLOR[level]}`} aria-hidden="true">{level.toUpperCase()}</span>
                <span className="min-w-0">{tr(`level.${level}.name`)}</span>
              </h3>
              <dl className="space-y-2 text-sm">
                {(['income', 'homes', 'other', 'share'] as const).map((key) => (
                  <div key={key}>
                    <dt className="text-xs text-gray-600">{tr(`card.${key}`)}</dt>
                    <dd className="text-gray-900">{tr(`level.${level}.${key}`)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <p className="mt-4 text-xs text-gray-600">
          {tr('levelsSource')}{' '}
          {PRESS.map(({ name, url }, i) => (
            <span key={url}>{i > 0 && ', '}<a href={url} target="_blank" rel="noopener noreferrer" className="underline">{name}</a></span>
          ))}
          .
        </p>
      </div>

      <div className="mt-8">
        <QuickAnswer calculatorId={ID} />
      </div>

      <div className={`mt-8 scroll-mt-24 ${CARD}`} id="fw-benefits">
        <Heading icon={HandCoins} color="text-rose-600">{tr('benefitsTitle')}</Heading>
        <p className="mb-4 text-sm text-gray-700">{tr('benefitsIntro')}</p>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <Points no items={BENEFITS.map((key) => tr(`benefit.${key}`))} />
            <p className="mt-3 text-sm text-gray-700">{tr('benefitsPilot')}</p>
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-gray-900">{tr('freeTitle')}</h3>
            <Points items={FREE.map((key) => tr(`free.${key}`))} />
          </div>
        </div>
      </div>

      <div className={`mt-8 ${CARD}`}>
        <Heading icon={ShieldCheck} color="text-emerald-600">{tr('checkTitle')}</Heading>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-gray-700">
          {STEPS.map((key) => <li key={key}>{tr(`step.${key}`)}</li>)}
        </ol>
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{tr('scam')}</p>

        <div className="mt-8">
          <Heading icon={Wrench} color="text-blue-600">{tr('fixTitle')}</Heading>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-gray-700">
            {FIX.map((key) => <li key={key}>{tr(`fix.${key}`)}</li>)}
          </ol>
        </div>
      </div>

      <div className={`mt-8 scroll-mt-24 ${CARD}`} id="fw-family">
        <Heading icon={Users} color="text-purple-600">{tr('familyTitle')}</Heading>
        <Points items={FAMILY.map((key) => tr(`family.${key}`))} />
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-3 font-semibold text-gray-900">{tr('notCountedTitle')}</h3>
            <Points no items={NOT_COUNTED.map((key) => tr(`notCounted.${key}`))} />
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-gray-900">{tr('lowersTitle')}</h3>
            <Points items={LOWERS.map((key) => tr(`lowers.${key}`))} />
          </div>
        </div>
      </div>

      <div className={`mt-8 ${CARD}`}>
        <h2 className="mb-2 text-xl font-semibold text-gray-900">{tr('examples')}</h2>
        <p className="mb-4 text-sm text-gray-700">{tr('examplesIntro')}</p>
        <div className="grid gap-4 md:grid-cols-2" id="fwExamples">
          {EXAMPLES.map(({ id, input }) => {
            const r = familyLevel(input);
            return (
              <div key={id} className="rounded-lg border border-gray-200 p-4">
                <h3 className="mb-2 font-semibold text-gray-900">{tr(`example.${id}`)}</h3>
                <div className="divide-y divide-gray-100 text-sm">
                  {[
                    { label: tr('row.income'), value: tenge(r.perCapita) },
                    { label: tr('row.homes'), value: `${number(r.areaPerPerson)}\u00A0м²` },
                    { label: tr('exampleCount'), value: `${r.a} / ${r.b}`, strong: true },
                  ].map(({ label, value, strong }) => (
                    <div key={label} className={`flex flex-wrap items-baseline justify-between gap-x-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                      <span className="min-w-0">{label}</span>
                      <span className="ml-auto text-right text-gray-900">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={`mt-8 scroll-mt-24 ${CARD}`} id="fw-unknown">
        <Heading icon={FileQuestion} color="text-amber-600">{tr('unknownTitle')}</Heading>
        <ul className="list-disc space-y-2 pl-5 text-sm text-gray-700">
          {UNKNOWN.map((key) => <li key={key}>{tr(`unknown.${key}`)}</li>)}
        </ul>
        <p className="mt-4 text-sm text-gray-700">{tr('unknownOld')}</p>
      </div>

      <FAQSection
        items={Array.from({ length: 10 }, (_, i) => ({ question: tr(`faq.q${i + 1}`), answer: tr(`faq.a${i + 1}`) }))}
        sources={getSources(ID, lang)}
      />

      {ready && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('title'),
              subtitle: headline,
              sections: [
                { title: tr('inputData'), data: inputLines },
                { title: tr('resultTitle'), data: signLines },
              ],
              footer: t('common:buttons.calculatedOn'),
            }}
            filename="family-wellbeing"
          />
        </div>
      )}

      <LegalDisclaimer type="social" />
      <ExpertBlock />
      <EmbedWidget calculatorId={ID} calculatorTitle={tr('title')} />
      <LastUpdated calculatorId={ID} />
    </div>
  );
}
