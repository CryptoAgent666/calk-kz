import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, MapPin, Plus, Shield, X } from 'lucide-react';
import SharePrintButtons from '../SharePrintButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExportButtons } from '../ui/ExportButtons';
import { QuickAnswer } from '../ui/QuickAnswer';
import { PageGuide } from '../ui/PageGuide';
import { NextSteps } from '../ui/NextSteps';
import { CHOICE, Checkbox, FIELD, FieldLabel, fieldBorder } from '../ui/PayBasis';
import { insurancePremiumGuide } from '../../data/guides/insurance-premium';
import { getSources } from '../../data/calculatorSources';
import {
  OGPO_CLASSES,
  OGPO_CLASS_ORDER,
  OGPO_CORRECTION_ACT,
  OGPO_DRAFT,
  OGPO_ENTRY_COEFF,
  OGPO_ENTRY_TERMS,
  OGPO_EXPLOITATION_THRESHOLD_YEARS,
  OGPO_REGIONS,
  OGPO_TERM_DAYS,
  OGPO_VEHICLE_TYPES,
  OGPO_YEAR_DAYS,
  ogpoRegionsFor,
  type OgpoClass,
} from '../../data/ogpoCoefficients';
import { BUDGET_YEAR } from '../../data/budgetConstants';
import { ogpoPremium, type OgpoDriver, type OgpoOwner, type OgpoPlan } from '../../utils/ogpoPremium';
import { NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { unitWord } from '../../utils/pluralize';

const MAX_DRIVERS = 10;
const OWNERS: OgpoOwner[] = ['person', 'ip', 'company'];
const PLANS: OgpoPlan[] = ['year', 'season', 'transit', 'entry'];
/** Машине больше 7 лет — коэффициент 1,1 (ст. 19 п. 9): в 2027 году это машины 2019 года и старше */
const NEW_FROM = BUDGET_YEAR - OGPO_EXPLOITATION_THRESHOLD_YEARS;
const CALM: OgpoDriver = { young: false, novice: false, bmClass: '3' };

const factor = (n: number) => `×\u00A0${n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 2 })}`;
const number = (n: number) => Math.round(n).toLocaleString(NUMBER_LOCALE);
const tenge = (n: number) => `${number(n)}\u00A0₸`;
const percent = (coeff: number) => `${coeff < 1 ? '−' : '+'}${Math.round(Math.abs(coeff - 1) * 100)}%`;

interface Line { label: string; value: string; strong?: boolean }

/** Цены таблицы от формы не зависят: обычная машина и водитель, класс 3, год */
const PRICES = Object.fromEntries(OGPO_REGIONS.map((r) => [r.id, ogpoPremium({ region: r.id, vehicle: 'passenger-car', drivers: [CALM] })]));

export default function InsuranceCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`insurance-premium.${key}`, options) as string;

  const [owner, setOwner] = useState<OgpoOwner>('person');
  const [regionId, setRegionId] = useState('almaty-city');
  const [village, setVillage] = useState(false);
  const [vehicle, setVehicle] = useState('passenger-car');
  const [old, setOld] = useState(false);
  const [drivers, setDrivers] = useState<(OgpoDriver & { id: number })[]>([{ id: 1, ...CALM }]);
  const [carrier, setCarrier] = useState(false);
  const [benefit, setBenefit] = useState(false);
  const [plan, setPlan] = useState<OgpoPlan>('year');
  const [days, setDays] = useState({ season: '184', transit: '10' });
  const [entryTerm, setEntryTerm] = useState(0);

  const termKind = plan === 'season' || plan === 'transit' ? plan : null;
  const limits = termKind && OGPO_TERM_DAYS[termKind];
  const dayCount = termKind ? Number(days[termKind]) : OGPO_YEAR_DAYS;
  const daysValid = !limits || (dayCount >= limits.min && dayCount <= limits.max);

  const result = useMemo(
    () => ogpoPremium({ region: regionId, village, vehicle, old, owner, carrier, drivers, benefit, plan, days: dayCount, entryTerm }),
    [regionId, village, vehicle, old, owner, carrier, drivers, benefit, plan, dayCount, entryTerm],
  );
  const { region, usesRegion } = result;
  const paid = result.drivers[result.payer];
  const draft = OGPO_DRAFT ? result.draft : null;

  const regionName = (id: string) => tr(`regions.${OGPO_REGIONS.find((r) => r.id === id)?.labelKey.split('.').pop()}`);
  const vehicleName = t(OGPO_VEHICLE_TYPES.find((v) => v.id === vehicle)?.labelKey ?? '') as string;
  const className = (id: OgpoClass) => (/^(\d|1\d)$/.test(id) && id !== '3'
    ? tr('classes.numbered', { n: id, percent: percent(OGPO_CLASSES[id]) })
    : tr(`classes.${id}`));
  const term = plan === 'entry' ? tr(`entryTerms.${entryTerm}`) : `${dayCount}\u00A0${unitWord(i18n.language, dayCount, 'day', 'күн')}`;
  const label = tr(`label.${plan}`, { term });

  const updateDriver = (id: number, change: Partial<OgpoDriver>) => setDrivers((list) => list.map((d) => (d.id === id ? { ...d, ...change } : d)));
  const addDriver = () => setDrivers((list) => [...list, { id: Math.max(...list.map((d) => d.id)) + 1, ...CALM }]);

  const calcLines: Line[] = [
    { label: tr('line.base'), value: `${result.base.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 1 })}\u00A0₸` },
    ...(usesRegion ? [
      { label: tr('line.region', { region: regionName(region.id) }), value: factor(region.registrationCoeff) },
      { label: tr('line.correction', { year: OGPO_CORRECTION_ACT.year }), value: factor(region.correctionCoeff) },
    ] : []),
    ...(plan === 'entry' ? [{ label: tr('line.entry'), value: factor(OGPO_ENTRY_COEFF) }] : []),
    ...(result.settlement < 1 ? [{ label: tr('line.village'), value: factor(result.settlement) }] : []),
    { label: vehicleName, value: factor(result.vehicle) },
    { label: tr(old ? 'line.old' : 'line.new'), value: factor(result.exploitation) },
    { label: tr(owner === 'company' ? 'line.company' : 'line.ageExp'), value: factor(paid.ageExp) },
    { label: className(paid.bmClass), value: factor(paid.bonus) },
    ...(result.benefit < 1 ? [{ label: tr('line.benefit'), value: factor(result.benefit) }] : []),
    ...(plan === 'entry' ? [{ label: `${tr('line.term')}: ${term}`, value: factor(result.term) }] : []),
    ...(termKind ? [{ label: `${tr('line.term')}: ${term}`, value: `×\u00A0${dayCount}\u00A0/\u00A0${OGPO_YEAR_DAYS}` }] : []),
    { label: tr('line.total'), value: tenge(result.total), strong: true },
  ];
  const severalDrivers = owner !== 'company' && drivers.length > 1;
  const extraLines: Line[] = [
    ...(severalDrivers ? result.drivers.map((d, i) => ({ label: tr('driver', { n: i + 1 }), value: tenge(d.premium) })) : []),
    { label: tr('range'), value: `${number(result.min)}\u00A0– ${tenge(result.max)}` },
    ...(draft !== null ? [{ label: tr('draft', { year: OGPO_DRAFT?.year }), value: tenge(draft) }] : []),
  ];
  const headline = `${label}: ${tenge(result.total)}`;
  const asText = (lines: Line[]) => lines.map((l) => `${l.label}: ${l.value}`).join('\n');

  const pair = (id: string, text: string, value: boolean, from: string, to: string, onChange: (v: boolean) => void) => (
    <div>
      <FieldLabel htmlFor={id}>{text}</FieldLabel>
      <select id={id} value={value ? 'to' : 'from'} onChange={(e) => onChange(e.target.value === 'to')} className={`${FIELD} ${fieldBorder(false)}`}>
        <option value="from">{from}</option>
        <option value="to">{to}</option>
      </select>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Shield className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="hidden text-gray-600 sm:block">{tr('lead')}</p>
        </div>
      </div>

      {/* Форма и цена — сразу под заголовком. На телефоне карточки идут подряд, на компьютере цена справа. */}
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6 lg:self-start">
          <h2 className="sr-only">{tr('inputData')}</h2>

          <div role="group" aria-label={tr('owner.label')} className="grid grid-cols-[5fr_3fr_5fr] gap-2 min-[360px]:grid-cols-3">
            {OWNERS.map((id) => (
              <button key={id} type="button" aria-pressed={owner === id} onClick={() => setOwner(id)} className={CHOICE(owner === id)}>{tr(`owner.${id}`)}</button>
            ))}
          </div>

          <div className="mt-4">
            <FieldLabel htmlFor="ogRegion">{tr('region')}</FieldLabel>
            <select id="ogRegion" value={regionId} disabled={!usesRegion} onChange={(e) => setRegionId(e.target.value)} className={`${FIELD} ${fieldBorder(false)} disabled:bg-gray-100 disabled:text-gray-500`}>
              {ogpoRegionsFor(lang).map((r) => <option key={r.id} value={r.id}>{regionName(r.id).replace(/ область$/, '').replace(/ облысы$/, ' обл.')}</option>)}
            </select>
          </div>
          {!region.isCity && <div className="mt-1"><Checkbox id="ogVillage" label={tr('village')} checked={village} onChange={setVillage} /></div>}

          <div className="mt-4 grid grid-cols-1 items-end gap-3 min-[360px]:grid-cols-[3fr_2fr]">
            <div>
              <FieldLabel htmlFor="ogVehicle">{tr('vehicle')}</FieldLabel>
              <select id="ogVehicle" value={vehicle} onChange={(e) => setVehicle(e.target.value)} className={`${FIELD} ${fieldBorder(false)}`}>
                {OGPO_VEHICLE_TYPES.map((v) => <option key={v.id} value={v.id}>{t(v.labelKey)}</option>)}
              </select>
            </div>
            {pair('ogYear', tr('year'), old, tr('yearNew', { from: NEW_FROM, to: BUDGET_YEAR }), tr('yearOld', { from: NEW_FROM, last: NEW_FROM - 1 }), setOld)}
          </div>

          {owner === 'company' ? (
            <p className="mt-4 text-sm text-gray-700">{tr('companyHint')}</p>
          ) : (
            <>
              {drivers.map((d, i) => (
                <div key={d.id} className={severalDrivers ? 'mt-4 border-t border-gray-200 pt-3' : 'mt-4'}>
                  {severalDrivers && (
                    <div className="mb-1 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-gray-900">{tr('driver', { n: i + 1 })}</h3>
                      <button type="button" aria-label={tr('removeDriver', { n: i + 1 })} onClick={() => setDrivers((list) => list.filter((x) => x.id !== d.id))} className="-my-2 flex h-11 w-11 items-center justify-end rounded-lg text-gray-500 hover:bg-gray-50 hover:text-gray-700">
                        <X className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  {/* «25 жасқа дейін» не помещается в половину экрана шириной 320 */}
                  <div className={`grid items-end gap-3 ${lang === 'kk' ? 'grid-cols-1 min-[360px]:grid-cols-2' : 'grid-cols-2'}`}>
                    {pair(`ogAge${d.id}`, tr('age'), d.young, tr('ageFrom'), tr('ageTo'), (young) => updateDriver(d.id, { young }))}
                    {pair(`ogExp${d.id}`, tr('experience'), d.novice, tr('experienceFrom'), tr('experienceTo'), (novice) => updateDriver(d.id, { novice }))}
                  </div>
                  {owner === 'person' && (
                    <div className="mt-3">
                      <FieldLabel htmlFor={`ogClass${d.id}`}>{tr('bmClass')}</FieldLabel>
                      <select id={`ogClass${d.id}`} value={plan === 'entry' ? '13' : d.bmClass} disabled={plan === 'entry'} onChange={(e) => updateDriver(d.id, { bmClass: e.target.value as OgpoClass })} className={`${FIELD} ${fieldBorder(false)} disabled:bg-gray-100 disabled:text-gray-500`}>
                        {OGPO_CLASS_ORDER.map((id) => <option key={id} value={id}>{className(id)}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              ))}
              {owner === 'person' && <p className="mt-1.5 text-xs text-gray-600">{tr('classHint')}</p>}
              {drivers.length < MAX_DRIVERS && (
                <button type="button" onClick={addDriver} className="mt-1 flex min-h-[44px] items-center gap-2 text-sm font-medium text-emerald-800 hover:text-emerald-900">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {tr('addDriver')}
                </button>
              )}
            </>
          )}
          {owner !== 'person' && <div className="mt-2"><Checkbox id="ogCarrier" label={tr('carrier')} checked={carrier} onChange={setCarrier} hint={tr('carrierHint')} /></div>}

          <details className="group mt-2 border-t border-gray-200">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 pt-2 text-sm [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-medium text-gray-900">{tr('more')}</span>
                <span className="block text-xs text-gray-600">{tr('moreHint')}</span>
              </span>
              <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-4 pt-3">
              {owner === 'person' && <Checkbox id="ogBenefit" label={tr('benefit')} checked={benefit} onChange={setBenefit} hint={tr('benefitHint')} />}
              <div>
                <FieldLabel htmlFor="ogPlan">{tr('plan')}</FieldLabel>
                <select id="ogPlan" value={plan} onChange={(e) => setPlan(e.target.value as OgpoPlan)} className={`${FIELD} ${fieldBorder(false)}`}>
                  {PLANS.map((id) => <option key={id} value={id}>{tr(`plans.${id}`)}</option>)}
                </select>
                <p className="mt-1.5 text-xs text-gray-600">{tr('planHint')}</p>
              </div>
              {termKind && limits && (
                <div>
                  <FieldLabel htmlFor="ogDays">{tr('days')}</FieldLabel>
                  <input
                    id="ogDays"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={days[termKind]}
                    aria-describedby="ogDaysHint"
                    aria-invalid={!daysValid}
                    onChange={(e) => { const value = e.target.value.replace(/\D/g, '').slice(0, 3); setDays((d) => ({ ...d, [termKind]: value })); }}
                    className={`${FIELD} ${fieldBorder(!daysValid)}`}
                  />
                  <p id="ogDaysHint" className={`mt-1.5 text-xs ${daysValid ? 'text-gray-600' : 'text-red-700'}`}>{tr(termKind === 'season' ? 'daysSeason' : 'daysTransit', limits)}</p>
                </div>
              )}
              {plan === 'entry' && (
                <div>
                  <FieldLabel htmlFor="ogEntry">{tr('entryTerm')}</FieldLabel>
                  <select id="ogEntry" value={entryTerm} onChange={(e) => setEntryTerm(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                    {OGPO_ENTRY_TERMS.map((_, i) => <option key={i} value={i}>{tr(`entryTerms.${i}`)}</option>)}
                  </select>
                </div>
              )}
            </div>
          </details>
        </div>

        <div className="space-y-5">
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-gray-900">{tr('resultTitle')}</h2>
            {daysValid ? (
              <div className="space-y-3">
                <div id="ogResult" className="rounded-lg bg-gradient-to-r from-emerald-50 to-teal-50 p-4">
                  <div className="text-sm text-gray-700">{label}</div>
                  <div className="text-3xl font-bold text-emerald-800">{tenge(result.total)}</div>
                  <div className="mt-3 space-y-1.5 border-t border-emerald-200 pt-3 text-sm">
                    {extraLines.map((l) => (
                      <div key={l.label} className="flex flex-wrap justify-between gap-x-3">
                        <span className="text-gray-700">{l.label}</span>
                        <span className="ml-auto font-semibold text-gray-900">{l.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {severalDrivers && <p id="og-drivers" className="text-sm text-gray-700">{tr('driversNote')}</p>}
                {owner === 'person' && plan !== 'entry' && paid.bmClass === '13' && <p id="og-class13" className="text-sm text-gray-700">{tr('class13Note')}</p>}
                {plan === 'transit' && <p id="og-transit" className="text-sm text-gray-700">{tr('transitNote')}</p>}
                {plan === 'entry' && <p id="og-entry" className="text-sm text-gray-700">{tr('entryNote')}</p>}
                {draft !== null && (
                  <p id="og-draft" className="text-sm text-gray-700">
                    {tr('draftNote')}{' '}
                    <a href="#og-regions" className="font-medium text-emerald-800 underline">{tr('draftLink')}</a>
                  </p>
                )}
              </div>
            ) : (
              <p className="py-8 text-center text-gray-600">{tr('fillDays')}</p>
            )}
          </div>

          {daysValid && (
            <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
              <h3 className="mb-2 text-lg font-semibold text-gray-900">{tr('howTitle')}</h3>
              <div id="ogLines" className="divide-y divide-gray-100 text-sm">
                {calcLines.map(({ label: name, value, strong }) => (
                  <div key={name} className={`flex flex-wrap items-baseline justify-between gap-x-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                    <span className="min-w-0">{name}</span>
                    <span className="ml-auto text-right text-gray-900">{value}</span>
                  </div>
                ))}
              </div>
              <SharePrintButtons className="mt-4" title={tr('title')} description={headline} results={`${asText(extraLines)}\n\n${asText(calcLines)}`} />
            </div>
          )}
        </div>
      </div>

      <NextSteps calculatorId="insurance-premium" />

      <div id="og-regions" className="mt-8 scroll-mt-24 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-2 flex items-start gap-2 text-xl font-semibold text-gray-900">
          <MapPin className="mt-1 h-5 w-5 flex-shrink-0 text-blue-600" aria-hidden="true" />
          <span>{tr('regionsTitle', { year: BUDGET_YEAR })}</span>
        </h2>
        <p className="mb-4 text-sm text-gray-700">{tr('regionsIntro')}</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-300 text-left text-xs text-gray-600">
              <th scope="col" className="py-2 pr-2 font-medium">{tr('regionColumn')}</th>
              <th scope="col" className="w-[27%] py-2 pr-2 text-right font-medium">{tr('nowColumn')}</th>
              {OGPO_DRAFT && <th scope="col" className="w-[27%] py-2 text-right font-medium">{tr('draftColumn')}</th>}
            </tr>
          </thead>
          <tbody>
            {ogpoRegionsFor(lang).map((r) => {
              const mine = usesRegion && r.id === regionId;
              return (
                <tr key={r.id} className={`border-b border-gray-100 ${mine ? 'bg-emerald-50' : ''}`}>
                  <th scope="row" className={`py-2 pr-2 text-left ${mine ? 'font-semibold text-emerald-900' : 'font-normal text-gray-800'}`}>{regionName(r.id)}</th>
                  <td className="py-2 pr-2 text-right font-semibold text-gray-900">{number(PRICES[r.id].total)}</td>
                  {OGPO_DRAFT && <td className="py-2 text-right text-gray-700">{number(PRICES[r.id].draft as number)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-gray-600">{tr('regionsNote')}</p>
      </div>

      <div className="mt-8">
        <QuickAnswer calculatorId="insurance-premium" />
      </div>

      <PageGuide guide={insurancePremiumGuide} />

      <MethodologySection calculatorId="insurance-premium" />

      <FAQSection
        items={Array.from({ length: 10 }, (_, i) => ({ question: tr(`faq.q${i + 1}`), answer: tr(`faq.a${i + 1}`) }))}
        sources={getSources('insurance-premium')}
      />

      {daysValid && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('title'),
              subtitle: headline,
              sections: [
                { title: tr('resultTitle'), data: extraLines.map(({ label: name, value }) => ({ label: name, value })) },
                { title: tr('howTitle'), data: calcLines.map(({ label: name, value }) => ({ label: name, value })) },
              ],
              footer: t('common:buttons.calculatedOn'),
            }}
            filename="insurance-calculation"
          />
        </div>
      )}

      {/* Виджет для встраивания */}
      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <EmbedWidget calculatorId="insurance-premium" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="insurance-premium" />
    </div>
  );
}
