import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle, ChevronDown, FileText, HandHeart, MapPin, Users, Wallet, XCircle } from 'lucide-react';
import SharePrintButtons from '../SharePrintButtons';
import { FAQSection } from '../ui/FAQSection';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExportButtons } from '../ui/ExportButtons';
import { MoneyInput } from '../ui/MoneyInput';
import { QuickAnswer } from '../ui/QuickAnswer';
import { PageGuide } from '../ui/PageGuide';
import { NextSteps } from '../ui/NextSteps';
import { FIELD, FieldLabel, fieldBorder } from '../ui/PayBasis';
import { socialAssistanceGuide } from '../../data/guides/social-assistance';
import { getSources } from '../../data/calculatorSources';
import { aspVars } from '../../data/aspVars';
import { MRP } from '../../data/budgetConstants';
import { KZ_AVERAGE, POVERTY_SOURCE, povertyFloor, regionById, regionsFor } from '../../data/povertyLines';
import { BANK_CHECKS, CHILD_BONUS, DEPOSIT_LIMIT, QUARTER_MONTHS, socialAssistance, type BankCheck } from '../../utils/socialAssistance';
import { NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { localizeLawUrl } from '../../utils/lawUrl';

const MAX_MEMBERS = 15;
/** Девять цифр для такой семьи — опечатка, и на узком экране они не помещаются в поле */
const MAX_INCOME = 99_999_999;
/** Разумные границы для черты бедности на человека: за ними — опечатка или сумма на всю семью */
const OWN_LINE_RANGE = [20_000, 200_000];

/** Правила исчисления дохода (приказ № 181), п. 26: предпринимателям засчитывают не меньше 25 МРП в месяц */
const MIN_SELF_INCOME_MRP = 25;

const FAMILY_IN = ['together', 'work', 'school', 'students'] as const;
const INCOME_YES = ['pay', 'benefits', 'fund', 'alimony', 'business', 'property', 'gifts', 'interest'] as const;
const INCOME_NO = ['asp', 'birth', 'disabled', 'mothers', 'scholarship', 'housing', 'charity'] as const;
const INCOME_RULES = ['minimum', 'rent', 'paid', 'arrears'] as const;

/** Примеры: регион, человек в семье, детей 1–6 лет, доход в месяц */
const EXAMPLES = [
  { id: 'almaty', region: 'almaty', members: 4, children: 2, income: 100_000 },
  { id: 'west', region: 'west', members: 4, children: 2, income: 100_000 },
  { id: 'single', region: 'turkistan', members: 4, children: 1, income: 60_000 },
  { id: 'couple', region: 'astana', members: 2, children: 0, income: 130_000 },
] as const;

const number = (n: number) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 1 });
const tenge = (n: number) => `${Math.round(n).toLocaleString(NUMBER_LOCALE)}\u00A0₸`;

interface Line { label: string; value: string; strong?: boolean }

function Lines({ items }: { items: Line[] }) {
  return (
    <div className="divide-y divide-gray-100 text-sm">
      {items.map(({ label, value, strong }) => (
        <div key={label} className={`flex flex-wrap items-baseline justify-between gap-x-3 py-2 ${strong ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
          <span className="min-w-0">{label}</span>
          <span className="ml-auto text-right text-gray-900">{value}</span>
        </div>
      ))}
    </div>
  );
}

function Note({ id, children }: { id: string; children: ReactNode }) {
  return <p id={id} className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">{children}</p>;
}

function Points({ items, no = false }: { items: string[]; no?: boolean }) {
  const Icon = no ? XCircle : CheckCircle;
  return (
    <ul className="space-y-2 text-sm text-gray-700">
      {items.map((text) => (
        <li key={text} className="flex items-start gap-2">
          <Icon className={`mt-0.5 h-4 w-4 flex-shrink-0 ${no ? 'text-gray-400' : 'text-emerald-600'}`} aria-hidden="true" />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

export default function SocialAssistanceCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`social-assistance.${key}`, options) as string;

  const [regionId, setRegionId] = useState(KZ_AVERAGE.id);
  const [members, setMembers] = useState(4);
  const [childrenChoice, setChildren] = useState(1);
  const [income, setIncome] = useState('120000');
  const [perQuarter, setPerQuarter] = useState(false);
  const [ownLine, setOwnLine] = useState('');
  const [bank, setBank] = useState<Record<BankCheck, string>>({ deposit: '', loans: '', spending: '' });

  const region = regionById(regionId);
  const isAverage = region.id === KZ_AVERAGE.id;
  const floor = povertyFloor(region.pm);
  const own = Number(ownLine) || 0;
  const ownValid = own >= OWN_LINE_RANGE[0] && own <= OWN_LINE_RANGE[1];
  const line = ownValid ? own : floor;
  // Хотя бы один человек в семье старше шести лет
  const children = Math.min(childrenChoice, members - 1);

  const sum = Number(income);
  const filled = income !== '' && Number.isFinite(sum);
  const tooLarge = filled && sum > MAX_INCOME;
  const ready = filled && !tooLarge;

  const result = useMemo(
    () => socialAssistance({
      line, pm: region.pm, members, children,
      quarterIncome: ready ? sum * (perQuarter ? 1 : QUARTER_MONTHS) : 0,
      bank: { deposit: Number(bank.deposit) || 0, loans: Number(bank.loans) || 0, spending: Number(bank.spending) || 0 },
    }),
    [line, region.pm, members, children, ready, sum, perQuarter, bank],
  );
  const { eligible, exceeded, limits, total } = result;
  const refused = eligible && exceeded.length > 0;
  const state = !eligible ? 'noIncome' : refused ? 'refused' : 'ok';
  const reasons = exceeded.map((key) => tr(`reason.${key}`, { limit: tenge(limits[key]) }));

  const regionName = region[lang];
  const headline = state === 'ok' ? `${tr('okLabel')}: ${tenge(total)}` : tr(`${state}Label`);
  const inputLines: Line[] = [
    { label: tr('region'), value: regionName },
    { label: tr('members'), value: String(members) },
    { label: tr('children'), value: String(children) },
    { label: `${tr('income')}, ${tr(perQuarter ? 'perQuarter' : 'perMonth')}`, value: tenge(sum) },
    ...BANK_CHECKS.filter((key) => bank[key] !== '').map((key) => ({ label: tr(key), value: tenge(Number(bank[key])) })),
  ];
  const calcLines: Line[] = [
    { label: tr('lineIncome'), value: tenge(result.monthIncome) },
    { label: `${tr('linePerCapita')}: ${number(Math.round(result.monthIncome))} ÷ ${members}`, value: tenge(result.perCapita) },
    { label: tr(ownValid ? 'linePovertyOwn' : 'linePoverty'), value: tenge(line) },
    ...(eligible ? [
      { label: tr('lineShort'), value: tenge(result.shortfall) },
      { label: `${tr('lineBase')}: ${number(Math.round(result.shortfall))} × ${members}`, value: tenge(result.base) },
      ...(children ? [{ label: `${tr('lineBonus')}: ${children} × ${number(CHILD_BONUS)}`, value: tenge(result.bonus) }] : []),
      { label: tr(refused ? 'lineTotalRefused' : 'lineTotal'), value: tenge(total), strong: true },
    ] : []),
    { label: tr('lineLimit'), value: tenge(result.incomeLimit) },
  ];
  const asText = (lines: Line[]) => lines.map(({ label, value }) => `${label}: ${value}`).join('\n');

  const bankField = (key: BankCheck) => {
    const over = (Number(bank[key]) || 0) > limits[key];
    return (
      <div key={key}>
        <FieldLabel htmlFor={`asp-${key}`}>{tr(key)}</FieldLabel>
        <MoneyInput compact id={`asp-${key}`} value={bank[key]} onChange={(v) => setBank((b) => ({ ...b, [key]: v }))} invalid={over} placeholder="0" />
        <p className={`mt-1.5 text-xs ${over ? 'text-red-700' : 'text-gray-600'}`}>{tr(`${key}Hint`, { limit: tenge(limits[key]) })}</p>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-rose-500 to-pink-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <HandHeart className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('description')}</p>
        </div>
      </div>

      {/* Форма и ответ — сразу под заголовком. На телефоне карточки идут подряд, на компьютере ответ справа. */}
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6 lg:self-start">
          <h2 className="sr-only">{tr('inputData')}</h2>

          <FieldLabel htmlFor="aspRegion">{tr('region')}</FieldLabel>
          <select id="aspRegion" value={regionId} onChange={(e) => setRegionId(e.target.value)} className={`${FIELD} ${fieldBorder(false)}`}>
            {[KZ_AVERAGE, ...regionsFor(lang)].map((r) => <option key={r.id} value={r.id}>{r[lang].replace(' облысы', ' обл.')}</option>)}
          </select>
          <p id="aspLine" className="mt-1.5 text-xs text-gray-600">{tr(ownValid ? 'lineHintOwn' : isAverage ? 'lineHintAverage' : 'lineHint', { line: tenge(line) })}</p>

          <div className="mt-4 grid items-end gap-3 grid-cols-2">
            <div>
              <FieldLabel htmlFor="aspMembers">{tr('members')}</FieldLabel>
              <select id="aspMembers" value={members} onChange={(e) => setMembers(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                {Array.from({ length: MAX_MEMBERS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="aspChildren">{tr('children')}</FieldLabel>
              <select id="aspChildren" value={children} onChange={(e) => setChildren(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                {Array.from({ length: members }, (_, i) => i).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-gray-600">
            {tr('membersHint')}{' '}
            <a href="#asp-family" className="font-medium text-emerald-800 underline">{tr('membersLink')}</a>
          </p>

          <div className="mt-4">
            <FieldLabel htmlFor="aspIncome">{tr('income')}</FieldLabel>
            <div className="grid grid-cols-[5fr_4fr] gap-3">
              <MoneyInput compact id="aspIncome" value={income} onChange={setIncome} invalid={tooLarge} placeholder="0" />
              <select id="aspPeriod" aria-label={tr('period')} value={perQuarter ? 'quarter' : 'month'} onChange={(e) => setPerQuarter(e.target.value === 'quarter')} className={`${FIELD} ${fieldBorder(false)}`}>
                <option value="month">{tr('perMonth')}</option>
                <option value="quarter">{tr('perQuarter')}</option>
              </select>
            </div>
            {tooLarge && <p role="alert" className="mt-1.5 text-sm text-red-700">{tr('tooLarge')}</p>}
            <p className="mt-1.5 text-xs text-gray-600">
              {tr(perQuarter ? 'incomeHintQuarter' : 'incomeHint')}{' '}
              <a href="#asp-income" className="font-medium text-emerald-800 underline">{tr('incomeLink')}</a>
            </p>
          </div>

          <details className="group mt-4 border-t border-gray-200">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 pt-2 text-sm [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-medium text-gray-900">{tr('more')}</span>
                <span className="block text-xs text-gray-600">{tr('moreHint')}</span>
              </span>
              <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-4 pt-4">
              {BANK_CHECKS.map(bankField)}
              <div>
                <FieldLabel htmlFor="aspOwnLine">{tr('ownLine')}</FieldLabel>
                <MoneyInput compact id="aspOwnLine" value={ownLine} onChange={setOwnLine} invalid={own > 0 && !ownValid} placeholder={number(floor)} />
                <p id="aspOwnHint" className={`mt-1.5 text-xs ${own > 0 && (!ownValid || own < floor) ? 'text-red-700' : 'text-gray-600'}`}>
                  {own > 0 && !ownValid ? tr('ownLineInvalid', { line: tenge(floor) }) : own > 0 && own < floor ? tr('ownLineLow', { line: tenge(floor) }) : tr('ownLineHint')}
                </p>
              </div>
            </div>
          </details>
        </div>

        <div className="space-y-5">
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-gray-900">{tr('resultTitle')}</h2>
            {ready ? (
              <div className="space-y-4">
                <div id="aspResult" data-state={state} className={`rounded-lg bg-gradient-to-r p-4 ${state === 'ok' ? 'from-emerald-50 to-teal-50' : 'from-amber-50 to-orange-50'}`}>
                  {state === 'ok' ? (
                    <>
                      <div className="text-sm text-gray-700">{tr('okLabel')}</div>
                      <div className="text-3xl font-bold text-emerald-800">{tenge(total)}</div>
                      {total > 0 ? (
                        <div className="mt-3 space-y-1.5 border-t border-emerald-200 pt-3 text-sm">
                          {[
                            ...(children ? [{ label: tr('okBase'), value: result.base }, { label: tr('okBonus'), value: result.bonus }] : []),
                            { label: tr('okQuarter'), value: total * QUARTER_MONTHS },
                          ].map(({ label, value }) => (
                            <div key={label} className="flex flex-wrap justify-between gap-x-3">
                              <span className="text-gray-700">{label}</span>
                              <span className="ml-auto font-semibold text-gray-900">{tenge(value)}</span>
                            </div>
                          ))}
                        </div>
                      ) : <p className="mt-2 text-sm text-gray-700">{tr('okZero')}</p>}
                    </>
                  ) : (
                    <>
                      <div className="text-xl font-bold text-amber-900">{tr(`${state}Label`)}</div>
                      {state === 'noIncome' ? (
                        <p className="mt-2 text-sm text-gray-800">
                          {tr('noIncomeText', { perCapita: tenge(result.perCapita), over: tenge(Math.max(1, result.perCapita - line)) })}{' '}
                          {tr('noIncomeLimit', { limit: tenge(result.incomeLimit) })}
                        </p>
                      ) : (
                        <>
                          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-800">{reasons.map((text) => <li key={text}>{text}</li>)}</ul>
                          <p className="mt-2 text-sm text-gray-800">{tr('refusedWithout', { total: tenge(total) })}</p>
                        </>
                      )}
                    </>
                  )}
                </div>

                {isAverage && !ownValid && (
                  <Note id="asp-average">
                    {tr('averageNote', { min: `${aspVars.aspMin}\u00A0₸`, max: `${aspVars.aspMax}\u00A0₸` })}{' '}
                    <a href="#asp-lines" className="font-medium text-emerald-800 underline">{tr('averageLink')}</a>
                  </Note>
                )}
                {state === 'ok' && !isAverage && !ownValid && <Note id="asp-minimum">{tr('minimumNote', { sum: tenge(1000 * members) })}</Note>}
                {state === 'ok' && <Note id="asp-bank">{tr('bankNote', { deposit: tenge(DEPOSIT_LIMIT) })}</Note>}
              </div>
            ) : (
              <p className="py-8 text-center text-gray-600">{tr('fillIncome')}</p>
            )}
          </div>

          {ready && (
            <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
              <h3 className="mb-2 text-lg font-semibold text-gray-900">{tr('howTitle')}</h3>
              <Lines items={calcLines} />
              <SharePrintButtons
                className="mt-4"
                title={tr('title')}
                description={headline}
                results={`${asText(inputLines)}\n\n${asText(calcLines)}`}
              />
            </div>
          )}
        </div>
      </div>

      <NextSteps calculatorId="social-assistance" />

      <div id="asp-lines" className="mt-8 scroll-mt-24 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-2 flex items-start gap-2 text-xl font-semibold text-gray-900">
          <MapPin className="mt-1 h-5 w-5 flex-shrink-0 text-blue-600" aria-hidden="true" />
          <span>{tr('linesTitle')}</span>
        </h2>
        <p className="mb-4 text-sm text-gray-700">{tr('linesIntro')}</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-300 text-left text-xs text-gray-600">
              <th scope="col" className="py-2 pr-2 font-medium">{tr('region')}</th>
              <th scope="col" className="w-[30%] py-2 pr-2 text-right font-medium">{tr('linesBefore')}</th>
              <th scope="col" className="w-[30%] py-2 text-right font-medium">{tr('linesNow')}</th>
            </tr>
          </thead>
          <tbody>
            {[...regionsFor(lang), KZ_AVERAGE].map((r) => (
              <tr key={r.id} className={`border-b border-gray-100 ${r.id === regionId ? 'bg-emerald-50' : ''}`}>
                <th scope="row" className={`py-2 pr-2 text-left ${r.id === regionId ? 'font-semibold text-emerald-900' : 'font-normal text-gray-800'}`}>{r[lang]}</th>
                <td className="py-2 pr-2 text-right text-gray-600">{number(povertyFloor(r.pmBefore))}</td>
                <td className="py-2 text-right font-semibold text-gray-900">{number(povertyFloor(r.pm))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-gray-600">
          {tr('linesNote', { before: tenge(povertyFloor(KZ_AVERAGE.pmBefore)), now: tenge(povertyFloor(KZ_AVERAGE.pm)) })}{' '}
          <a href={POVERTY_SOURCE} target="_blank" rel="noopener noreferrer" className="underline">{tr('linesSource')}</a>
        </p>
      </div>

      <div className="mt-8">
        <QuickAnswer calculatorId="social-assistance" />
      </div>

      <div className="mt-8 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <div id="asp-family" className="scroll-mt-24">
          <h2 className="mb-4 flex items-start gap-2 text-xl font-semibold text-gray-900">
            <Users className="mt-1 h-5 w-5 flex-shrink-0 text-purple-600" aria-hidden="true" />
            <span>{tr('familyTitle')}</span>
          </h2>
          <Points items={FAMILY_IN.map((key) => tr(`familyIn.${key}`))} />
          <p className="mt-3 text-sm text-gray-700">{tr('familyOut')}</p>
        </div>

        <div id="asp-income" className="mt-8 scroll-mt-24">
          <h2 className="mb-4 flex items-start gap-2 text-xl font-semibold text-gray-900">
            <Wallet className="mt-1 h-5 w-5 flex-shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{tr('incomeTitle')}</span>
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-3 font-semibold text-gray-900">{tr('incomeYesTitle')}</h3>
              <Points items={INCOME_YES.map((key) => tr(`incomeYes.${key}`))} />
            </div>
            <div>
              <h3 className="mb-3 font-semibold text-gray-900">{tr('incomeNoTitle')}</h3>
              <Points no items={INCOME_NO.map((key) => tr(`incomeNo.${key}`))} />
            </div>
          </div>
          <h3 className="mb-3 mt-6 font-semibold text-gray-900">{tr('incomeRulesTitle')}</h3>
          <ul className="list-disc space-y-2 pl-5 text-sm text-gray-700">
            {INCOME_RULES.map((key) => <li key={key}>{tr(`incomeRules.${key}`, { sum: tenge(MIN_SELF_INCOME_MRP * MRP) })}</li>)}
          </ul>
          <p className="mt-3 text-xs text-gray-600">
            <a href={localizeLawUrl('https://adilet.zan.kz/rus/docs/V2300032609', lang)} target="_blank" rel="noopener noreferrer" className="underline">{tr('incomeSource')}</a>
          </p>
        </div>
      </div>

      <div className="mt-8 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-4 flex items-start gap-2 text-xl font-semibold text-gray-900">
          <FileText className="mt-1 h-5 w-5 flex-shrink-0 text-blue-600" aria-hidden="true" />
          <span>{tr('conditionsAndProcess')}</span>
        </h2>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-3 font-semibold text-gray-900">{tr('assignmentConditions')}</h3>
            <Points items={[1, 2, 3, 4, 5].map((n) => tr(`condition${n}`))} />
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-gray-900">{tr('requiredDocuments')}</h3>
            <Points items={[1, 2, 3, 4, 5, 6].map((n) => tr(`document${n}`))} />
          </div>
        </div>
        <h3 className="mb-2 mt-6 font-semibold text-gray-900">{tr('whereToApply')}</h3>
        <p className="text-sm text-gray-700">{tr('applicationInfo')}</p>
        <h3 className="mb-2 mt-6 font-semibold text-gray-900">{tr('afterTitle')}</h3>
        <p className="text-sm text-gray-700">{tr('afterText')}</p>
      </div>

      <div className="mt-8 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-2 text-xl font-semibold text-gray-900">{tr('examples')}</h2>
        <p className="mb-4 text-sm text-gray-700">{tr('examplesIntro')}</p>
        <div className="grid gap-4 md:grid-cols-2">
          {EXAMPLES.map(({ id, region: where, members: count, children: kids, income: month }) => {
            const { pm } = regionById(where);
            const aspLine = povertyFloor(pm);
            const r = socialAssistance({ line: aspLine, pm, members: count, children: kids, quarterIncome: month * QUARTER_MONTHS });
            return (
              <div key={id} className="rounded-lg border border-gray-200 p-4">
                <h3 className="mb-2 font-semibold text-gray-900">{tr(`example.${id}`)}</h3>
                <Lines items={[
                  { label: tr('lineIncome'), value: tenge(month) },
                  { label: tr('linePoverty'), value: tenge(aspLine) },
                  { label: tr('lineLimit'), value: tenge(r.incomeLimit) },
                  { label: tr('lineTotal'), value: r.eligible ? tenge(r.total) : tr('exampleNo'), strong: true },
                ]} />
              </div>
            );
          })}
        </div>
      </div>

      <PageGuide guide={socialAssistanceGuide} />

      <FAQSection
        items={Array.from({ length: 10 }, (_, i) => ({ question: tr(`faq.q${i + 1}`), answer: tr(`faq.a${i + 1}`) }))}
        sources={getSources('social-assistance')}
      />

      {ready && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('title'),
              subtitle: headline,
              sections: [
                { title: tr('inputData'), data: inputLines.map(({ label, value }) => ({ label, value })) },
                { title: tr('howTitle'), data: [...calcLines.map(({ label, value }) => ({ label, value })), ...(refused ? reasons.map((value) => ({ label: tr('refusedLabel'), value })) : [])] },
              ],
              footer: t('common:buttons.calculatedOn'),
            }}
            filename="social-assistance-calculation"
          />
        </div>
      )}

      {/* Виджет для встраивания */}
      <LegalDisclaimer type="social" />
      <ExpertBlock />
      <EmbedWidget
        calculatorId="social-assistance"
        calculatorTitle={tr('title')}
      />
      <LastUpdated calculatorId="social-assistance" />
    </div>
  );
}
