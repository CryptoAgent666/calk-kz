import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ExternalLink, Landmark, TimerOff } from 'lucide-react';
import SharePrintButtons from '../SharePrintButtons';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { LastUpdated } from '../ui/LastUpdated';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { MoneyInput } from '../ui/MoneyInput';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { CHOICE, FIELD, FieldLabel, fieldBorder } from '../ui/PayBasis';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { EARLY_BANKS, EARLY_BANKS_CHECKED, type EarlyBank } from '../../data/earlyRepaymentBanks';
import { earlyRepaymentGuide } from '../../data/guides/early-repayment';
import { earlyRepayment, type KeepMode, type PaymentScheme, type RepaymentPlan } from '../../utils/earlyRepayment';
import { NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { cleanSum, showSum } from '../../utils/moneyText';
import { unitWord } from '../../utils/pluralize';

const MAX_BALANCE = 10_000_000_000;
const MAX_MONTHS = 600;
const EVERY = [1, 3, 6, 12];
const SCHEMES: PaymentScheme[] = ['equal', 'declining'];
const FIRST_ROWS = 12;
const FAQ_COUNT = 10;

const number = (n: number) => Math.round(n).toLocaleString(NUMBER_LOCALE);
const tenge = (n: number) => `${number(n)}\u00A0₸`;
const digits = (text: string) => text.replace(/\D/g, '').slice(0, 3);

export default function EarlyRepaymentCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`early-repayment.${key}`, options) as string;

  const [balance, setBalance] = useState('5000000');
  const [rate, setRate] = useState('16');
  const [months, setMonths] = useState('60');
  const [lump, setLump] = useState('500000');
  const [regular, setRegular] = useState('');
  const [every, setEvery] = useState(1);
  const [after, setAfter] = useState('');
  const [scheme, setScheme] = useState<PaymentScheme>('equal');
  const [shown, setShown] = useState<KeepMode>('term');
  const [allRows, setAllRows] = useState(false);

  const debt = Number(balance);
  const term = Number(months);
  const lumpAfter = Number(after);
  const valid = {
    balance: debt > 0 && debt <= MAX_BALANCE,
    rate: rate !== '' && Number(rate) <= 100,
    months: term >= 1 && term <= MAX_MONTHS,
    after: lumpAfter === 0 || lumpAfter < term,
  };
  const result = useMemo(
    () => (valid.balance && valid.rate && valid.months && valid.after
      ? earlyRepayment({ balance: debt, rate: Number(rate), months: term, lump: Number(lump), lumpAfter, regular: Number(regular), every, scheme })
      : null),
    [debt, rate, term, lump, lumpAfter, regular, every, scheme, valid.balance, valid.rate, valid.months, valid.after],
  );
  /** Пустое поле не красим: человек ещё набирает */
  const bad = {
    balance: balance !== '' && !valid.balance,
    rate: !valid.rate && rate !== '',
    months: months !== '' && !valid.months,
    after: valid.months && !valid.after,
  };
  const errors = (['balance', 'rate', 'months', 'after'] as const)
    .filter((id) => !valid[id] && (id !== 'after' || valid.months))
    .map((id) => tr(`errors.${id}`, { max: term - 1 }));

  const termText = (n: number) => {
    const years = Math.floor(n / 12);
    const rest = n % 12;
    return [
      years ? `${years}\u00A0${unitWord(lang, years, 'year', 'жыл')}` : '',
      rest || !years ? `${rest}\u00A0${unitWord(lang, rest, 'month', 'ай')}` : '',
    ].filter(Boolean).join(' ');
  };
  const declining = scheme === 'declining';
  const added = result ? result.term.extra : 0;
  const closed = !!result?.closedNow;
  const free = Number(rate) === 0;
  const smallest = Math.min(...[lump, regular].map(Number).filter((n) => n > 0));
  const tooSmall = !!result && !closed && added > 0 && smallest < result.payment;

  const lines: Record<KeepMode, string[]> = { term: [], payment: [] };
  if (result && !closed && added > 0) {
    const ending = (p: { term: number; earlier: number }, same: string) => (p.earlier > 0
      ? tr('closes', { term: termText(p.term), earlier: termText(p.earlier) })
      : tr(same, { term: termText(p.term) }));
    const { term: shorter, smaller } = result;
    const drop = result.basePayment - (smaller.nextPayment ?? 0);
    lines.term = [
      ending(shorter, 'sameTerm'),
      shorter.nextPayment === null ? tr('closedByExtra') : tr(declining ? 'nextPayment' : 'samePayment', { pay: tenge(declining ? shorter.nextPayment : result.payment) }),
    ];
    lines.payment = [
      smaller.nextPayment === null ? tr('closedByExtra') : tr(drop >= 1 ? 'newPayment' : 'nextPayment', { pay: tenge(smaller.nextPayment), diff: tenge(drop) }),
      ending(smaller, 'sameTerm'),
    ];
  }
  const diff = result ? result.term.saved - result.smaller.saved : 0;
  const verdict = diff >= 1 ? tr('verdict', { diff: tenge(diff) }) : tr('verdictSame');

  const cell = (p: RepaymentPlan, first: number | null) => [first === null ? '—' : number(first), String(p.term), number(p.interest), number(p.total)];
  const columns = result ? [
    { id: 'base', title: tr('columns.base'), cells: cell(result.base, result.payment) },
    ...(closed
      ? [{ id: 'now', title: tr('columns.now'), cells: cell(result.term, null) }]
      : added > 0
        ? [
          { id: 'term', title: tr('columns.term'), cells: cell(result.term, result.term.nextPayment) },
          { id: 'payment', title: tr('columns.payment'), cells: cell(result.smaller, result.smaller.nextPayment) },
        ]
        : []),
  ] : [];
  const rowTitles = ['payment', 'count', 'interest', 'total'].map((id) => tr(`rows.${id}`));

  const plan = result && (added > 0 ? (shown === 'term' ? result.term : result.smaller) : result.base);
  const rows = plan ? (allRows ? plan.rows : plan.rows.slice(0, FIRST_ROWS)) : [];
  const variant = closed ? tr('columns.now') : added > 0 ? tr(`columns.${shown}`) : tr('columns.base');

  const inputs = [
    { label: tr('balance'), value: tenge(debt) },
    { label: tr('rate'), value: showSum(rate) },
    { label: tr('months'), value: String(term) },
    ...(Number(lump) > 0 ? [{ label: lumpAfter > 0 ? tr('lumpLater', { n: lumpAfter }) : tr('lump'), value: tenge(Number(lump)) }] : []),
    ...(Number(regular) > 0 ? [{ label: tr(`regular.${every}`), value: tenge(Number(regular)) }] : []),
  ];
  const headline = !result || added === 0 ? '' : closed
    ? `${tr('fullTitle')}: ${tr('saved')} ${tenge(result.term.saved)}`
    : `${tr('saved')}: ${tr('termTitle')} — ${tenge(result.term.saved)}, ${tr('paymentTitle')} — ${tenge(result.smaller.saved)}`;
  const results = !result || added === 0 ? [] : closed
    ? [{ label: tr('fullTitle'), value: tenge(result.term.saved) }]
    : [
      { label: `${tr('termTitle')}: ${tr('saved').toLowerCase()}`, value: tenge(result.term.saved) },
      { label: `${tr('paymentTitle')}: ${tr('saved').toLowerCase()}`, value: tenge(result.smaller.saved) },
    ];
  const tableText = rowTitles.map((title, i) => `${title}: ${columns.map((c) => `${c.title} — ${c.cells[i]}${i === 1 || c.cells[i] === '—' ? '' : '\u00A0₸'}`).join('; ')}`).join('\n');

  const minimum = (bank: EarlyBank) => ('tenge' in bank.min ? tr('banks.from', { sum: tenge(bank.min.tenge) }) : tr(`banks.payments${bank.min.payments}`));
  const yours = (bank: EarlyBank) => (result && 'payments' in bank.min ? tr('banks.yours', { sum: tenge(result.payment * bank.min.payments) }) : '');

  const card = (id: KeepMode, title: string, saved: number) => (
    <div id={id === 'term' ? 'erTerm' : 'erPayment'} className={`min-w-0 rounded-lg p-3 sm:p-4 ${id === 'term' ? 'bg-emerald-50' : 'bg-sky-50'}`}>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      <div className="mt-1 text-xs text-gray-700">{tr('saved')}</div>
      <div className={`font-bold ${id === 'term' ? 'text-emerald-800' : 'text-sky-900'} ${saved < 1e7 ? 'text-xl sm:text-2xl' : 'text-base sm:text-xl'}`}>{tenge(saved)}</div>
      {lines[id].map((line) => <p key={line} className="mt-1.5 text-sm leading-snug text-gray-800">{line}</p>)}
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <TimerOff className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="hidden text-gray-600 sm:block">{tr('lead')}</p>
        </div>
      </div>

      {/* Форма и ответ — сразу под заголовком. На телефоне карточки идут подряд, на компьютере ответ справа. */}
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6 lg:self-start">
          <h2 className="sr-only">{tr('inputData')}</h2>

          <FieldLabel htmlFor="erBalance">{tr('balance')}</FieldLabel>
          <MoneyInput id="erBalance" compact value={balance} onChange={setBalance} invalid={bad.balance} />
          {bad.balance && <p className="mt-1.5 text-xs text-red-700">{tr('errors.balance')}</p>}

          <div className="mt-4 grid grid-cols-2 items-end gap-3">
            <div>
              <FieldLabel htmlFor="erRate">{tr('rate')}</FieldLabel>
              <input id="erRate" type="text" inputMode="decimal" autoComplete="off" value={showSum(rate)} aria-invalid={bad.rate || undefined} onChange={(e) => setRate(cleanSum(e.target.value).slice(0, 7))} className={`${FIELD} font-semibold ${fieldBorder(bad.rate)}`} />
            </div>
            <div>
              <FieldLabel htmlFor="erMonths">{tr('months')}</FieldLabel>
              <input id="erMonths" type="text" inputMode="numeric" autoComplete="off" value={months} aria-invalid={bad.months || undefined} onChange={(e) => setMonths(digits(e.target.value))} className={`${FIELD} font-semibold ${fieldBorder(bad.months)}`} />
            </div>
          </div>
          {bad.rate && <p className="mt-1.5 text-xs text-red-700">{tr('errors.rate')}</p>}
          {bad.months && <p className="mt-1.5 text-xs text-red-700">{tr('errors.months')}</p>}
          <p className="mt-1.5 text-xs text-gray-600">{tr('rateHint')}{valid.months && term >= 12 ? ` ${tr('termHint', { n: term, term: termText(term) })}` : ''}</p>

          <div className="mt-4 grid grid-cols-2 items-end gap-3">
            <div>
              <FieldLabel htmlFor="erLump">{lumpAfter > 0 ? tr('lumpLater', { n: lumpAfter }) : tr('lump')}</FieldLabel>
              <MoneyInput id="erLump" compact value={lump} onChange={setLump} />
            </div>
            <div>
              <FieldLabel htmlFor="erRegular">{tr(`regular.${every}`)}</FieldLabel>
              <MoneyInput id="erRegular" compact value={regular} onChange={setRegular} placeholder="0" />
            </div>
          </div>
          {result && !closed && (
            <button type="button" onClick={() => { setLump(balance); setAfter(''); }} className="mt-1 min-h-[44px] text-sm font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-900">{tr('payAll')}</button>
          )}

          <details className="group mt-2 border-t border-gray-200">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 pt-2 text-sm [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-medium text-gray-900">{tr('more')}</span>
                <span className="block text-xs text-gray-600">{tr('moreHint')}</span>
              </span>
              <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-4 pt-3">
              <div>
                <FieldLabel htmlFor="erAfter">{tr('after')}</FieldLabel>
                <input id="erAfter" type="text" inputMode="numeric" autoComplete="off" value={after} placeholder="0" aria-describedby="erAfterHint" aria-invalid={bad.after || undefined} onChange={(e) => setAfter(digits(e.target.value))} className={`${FIELD} ${fieldBorder(bad.after)}`} />
                <p id="erAfterHint" className={`mt-1.5 text-xs ${bad.after ? 'text-red-700' : 'text-gray-600'}`}>{bad.after ? tr('errors.after', { max: term - 1 }) : tr('afterHint')}</p>
              </div>
              <div>
                <FieldLabel htmlFor="erEvery">{tr('every')}</FieldLabel>
                <select id="erEvery" value={every} onChange={(e) => setEvery(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                  {EVERY.map((n) => <option key={n} value={n}>{tr(`everyOptions.${n}`)}</option>)}
                </select>
              </div>
              <div>
                <FieldLabel htmlFor="erScheme">{tr('scheme')}</FieldLabel>
                <select id="erScheme" value={scheme} onChange={(e) => setScheme(e.target.value as PaymentScheme)} className={`${FIELD} ${fieldBorder(false)}`}>
                  {SCHEMES.map((id) => <option key={id} value={id}>{tr(`schemes.${id}`)}</option>)}
                </select>
                <p className="mt-1.5 text-xs text-gray-600">{tr('schemeHint')}</p>
              </div>
            </div>
          </details>
        </div>

        <div className="space-y-5">
          <div id="erResult" className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-gray-900">{tr('resultTitle')}</h2>
            {!result ? (
              <div className="py-6 text-center text-gray-700">
                {errors.map((text) => <p key={text}>{text}</p>)}
              </div>
            ) : added === 0 ? (
              <p className="text-gray-800">{tr('noExtra', { pay: tenge(result.payment), interest: tenge(result.base.interest) })}</p>
            ) : closed ? (
              <div id="erFull" className="rounded-lg bg-emerald-50 p-4">
                <h3 className="font-semibold text-gray-900">{tr('fullTitle')}</h3>
                <div className="mt-1 text-sm text-gray-700">{tr('saved')}</div>
                <div className="text-3xl font-bold text-emerald-800">{tenge(result.term.saved)}</div>
                <p className="mt-2 text-sm text-gray-800">{tr('fullText', { balance: tenge(debt) })}</p>
                {Number(lump) - debt >= 1 && <p className="mt-2 text-sm text-gray-800">{tr('fullOver', { over: tenge(Number(lump) - debt) })}</p>}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
                  {card('term', tr('termTitle'), result.term.saved)}
                  {card('payment', tr('paymentTitle'), result.smaller.saved)}
                </div>
                {!free && <p id="erVerdict" className="mt-3 text-sm font-medium text-gray-900">{verdict}</p>}
              </>
            )}
            {result && free && added > 0 && <p id="erFree" className="mt-3 text-sm text-gray-800">{tr('freeRate')}</p>}
            {tooSmall && (
              <p id="erMin" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                {tr('minNote', { pay: tenge(result.payment) })}{' '}
                <a href="#er-banks" className="font-medium underline">{tr('minLink')}</a>
              </p>
            )}
          </div>

          {result && (
            <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="mb-2 text-lg font-semibold text-gray-900">{tr('compareTitle')}</h2>
              {/* Суммы от сотен миллионов на телефоне прокручиваются внутри карточки */}
              <div className="table-scroll -mx-3 px-1 min-[360px]:mx-0 min-[360px]:px-0">
              <table id="erCompare" className="w-full text-xs min-[360px]:text-[13px] sm:text-sm">
                <thead>
                  <tr className="border-b border-gray-300 text-xs text-gray-600">
                    <td />
                    {columns.map((c) => <th key={c.id} scope="col" className="py-2 pl-1.5 text-right align-bottom font-medium min-[360px]:pl-2">{c.title}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rowTitles.map((title, i) => (
                    <tr key={title} className="border-b border-gray-100 last:border-0">
                      <th scope="row" className="py-2 text-left font-normal text-gray-700">{title}</th>
                      {columns.map((c) => <td key={c.id} className="whitespace-nowrap py-2 pl-1.5 text-right font-semibold text-gray-900 min-[360px]:pl-2">{c.cells[i]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              <SharePrintButtons className="mt-4" title={tr('title')} description={headline || tr('resultTitle')} results={`${inputs.map((x) => `${x.label}: ${x.value}`).join('\n')}\n\n${tableText}`} />
            </div>
          )}
        </div>
      </div>

      <NextSteps calculatorId="early-repayment" />

      {plan && plan.rows.length > 0 && (
        <div className="mt-8 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="mb-3 text-xl font-semibold text-gray-900">{tr('scheduleTitle')}</h2>
          {added > 0 && !closed && (
            <div role="group" aria-label={tr('scheduleTitle')} className="mb-3 grid grid-cols-2 gap-2 sm:max-w-md">
              {(['term', 'payment'] as const).map((id) => (
                <button key={id} type="button" aria-pressed={shown === id} onClick={() => setShown(id)} className={CHOICE(shown === id)}>{tr(id === 'term' ? 'termTitle' : 'paymentTitle')}</button>
              ))}
            </div>
          )}
          <div className="table-scroll -mx-3 px-1 min-[360px]:mx-0 min-[360px]:px-0">
          <table id="erSchedule" className="w-full text-xs min-[360px]:text-[13px] sm:text-sm">
            <thead>
              <tr className="border-b border-gray-300 text-right text-xs text-gray-600">
                <th scope="col" className="py-2 text-left font-medium">{tr('schedule.month')}</th>
                <th scope="col" className="py-2 pl-2 font-medium">{tr('schedule.payment')}</th>
                <th scope="col" className="py-2 pl-2 font-medium">{tr('schedule.interest')}</th>
                <th scope="col" className="py-2 pl-2 font-medium">{tr('schedule.balance')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.month} className={`border-b border-gray-100 text-right align-top ${row.month === 0 ? 'bg-emerald-50' : ''}`}>
                  <th scope="row" className="py-2 text-left font-normal text-gray-700">{row.month || tr('schedule.now')}</th>
                  <td className="whitespace-nowrap py-2 pl-2 text-gray-900">
                    {row.month > 0 && number(row.payment)}
                    {row.extra > 0 && <span className="block font-semibold text-emerald-800">+{'\u00A0'}{number(row.extra)}</span>}
                  </td>
                  <td className="whitespace-nowrap py-2 pl-2 text-gray-700">{row.month > 0 && number(row.interest)}</td>
                  <td className="whitespace-nowrap py-2 pl-2 font-medium text-gray-900">{number(row.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {plan.rows.length > FIRST_ROWS && (
            <button type="button" aria-expanded={allRows} onClick={() => setAllRows((v) => !v)} className="mt-3 min-h-[44px] w-full rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-800 hover:bg-gray-50 sm:w-auto">
              {allRows ? tr('schedule.less') : tr('schedule.all', { n: plan.term })}
            </button>
          )}
          <p className="mt-3 text-xs text-gray-600">{tr('schedule.note')}</p>
        </div>
      )}

      <div id="er-banks" className="mt-8 scroll-mt-24 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-2 flex items-start gap-2 text-xl font-semibold text-gray-900">
          <Landmark className="mt-1 h-5 w-5 flex-shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{tr('banks.title')}</span>
        </h2>
        <p className="mb-4 text-sm text-gray-700">{tr('banks.intro')}</p>
        <div className="grid gap-4 md:grid-cols-3">
          {EARLY_BANKS.map((bank) => (
            <div key={bank.id} className="rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-900">{bank.name}</h3>
              <p className="mt-1 text-sm font-semibold text-emerald-800">{minimum(bank)}</p>
              {yours(bank) && <p className="text-xs text-gray-600">{yours(bank)}</p>}
              <p className="mt-2 text-sm text-gray-700">{bank.note[lang]}</p>
              <a href={bank.source.url[lang]} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-sm text-blue-700 underline underline-offset-2 hover:text-blue-800">
                {bank.source.title[lang]}
                <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
              </a>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-gray-700">{tr('banks.others')}</p>
        <p className="mt-2 text-xs text-gray-600">{tr('banks.checked', { date: EARLY_BANKS_CHECKED[lang] })}</p>
      </div>

      <div className="mt-8 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-3 text-xl font-semibold text-gray-900">{tr('when.title')}</h2>
        <ul className="list-disc space-y-2 pl-5 text-gray-700">
          {[1, 2, 3, 4, 5].map((n) => <li key={n}>{tr(`when.p${n}`)}</li>)}
        </ul>
      </div>

      <div className="mt-8">
        <QuickAnswer calculatorId="early-repayment" />
      </div>

      <PageGuide guide={earlyRepaymentGuide} />

      <CalculatorExamples calculatorId="early-repayment" />

      <MethodologySection calculatorId="early-repayment" />

      <FAQSection
        items={Array.from({ length: FAQ_COUNT }, (_, i) => ({ question: tr(`faq.q${i + 1}`), answer: tr(`faq.a${i + 1}`) }))}
        sources={getSources('early-repayment')}
      />

      {result && plan && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('title'),
              subtitle: headline,
              sections: [
                { title: tr('inputData'), data: inputs },
                ...(results.length ? [{ title: tr('resultTitle'), data: results }] : []),
                { title: tr('compareTitle'), data: [], table: { head: ['', ...columns.map((c) => c.title)], rows: rowTitles.map((title, i) => [title, ...columns.map((c) => c.cells[i])]) } },
                {
                  title: `${tr('scheduleTitle')}: ${variant}`,
                  data: [],
                  table: {
                    head: [tr('schedule.month'), tr('schedule.payment'), tr('schedule.extra'), tr('schedule.interest'), tr('schedule.balance')],
                    rows: plan.rows.map((r) => [r.month || tr('schedule.now'), Math.round(r.payment), Math.round(r.extra), Math.round(r.interest), Math.round(r.balance)]),
                  },
                },
              ],
              footer: t('common:buttons.calculatedOn'),
            }}
            filename="early-repayment-calculation"
          />
        </div>
      )}

      {/* Виджет для встраивания */}
      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <EmbedWidget calculatorId="early-repayment" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="early-repayment" />
    </div>
  );
}
