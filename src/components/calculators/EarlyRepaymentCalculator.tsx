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
import { FIELD, FieldLabel, fieldBorder } from '../ui/PayBasis';
import { QuickAnswer } from '../ui/QuickAnswer';
import { PlanTable, RepaymentSavings, RepaymentSchedule } from '../ui/RepaymentTables';
import { getSources } from '../../data/calculatorSources';
import { EARLY_BANKS, EARLY_BANKS_CHECKED, type EarlyBank } from '../../data/earlyRepaymentBanks';
import { earlyRepaymentGuide } from '../../data/guides/early-repayment';
import { earlyRepayment, type KeepMode, type PaymentScheme } from '../../utils/earlyRepayment';
import { toUiLang } from '../../utils/localeFormat';
import { cleanSum, showSum } from '../../utils/moneyText';
import { bankMinimum, digits, exportTables, MAX_DEBT, MAX_MONTHS, repaymentView, tenge, termText } from '../../utils/repaymentView';

const EVERY = [1, 3, 6, 12];
const SCHEMES: PaymentScheme[] = ['equal', 'declining'];
const FAQ_COUNT = 10;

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

  const debt = Number(balance);
  const term = Number(months);
  const lumpAfter = Number(after);
  const valid = {
    balance: debt > 0 && debt <= MAX_DEBT,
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

  const view = result && repaymentView(result, scheme, tr, lang);
  const added = view?.added ?? 0;
  const closed = !!view?.closed;
  const smallest = Math.min(...[lump, regular].map(Number).filter((n) => n > 0));
  const tooSmall = !!result && !closed && added > 0 && smallest < result.payment;

  const inputs = [
    { label: tr('balance'), value: tenge(debt) },
    { label: tr('rate'), value: showSum(rate) },
    { label: tr('months'), value: String(term) },
    ...(Number(lump) > 0 ? [{ label: lumpAfter > 0 ? tr('lumpLater', { n: lumpAfter }) : tr('lump'), value: tenge(Number(lump)) }] : []),
    ...(Number(regular) > 0 ? [{ label: tr(`regular.${every}`), value: tenge(Number(regular)) }] : []),
  ];
  const tables = result && view && exportTables(result, view, shown, tr);

  const yours = (bank: EarlyBank) => (result && 'payments' in bank.min ? tr('banks.yours', { sum: tenge(result.payment * bank.min.payments) }) : '');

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
          <p className="mt-1.5 text-xs text-gray-600">{tr('rateHint')}{valid.months && term >= 12 ? ` ${tr('termHint', { n: term, term: termText(lang, term) })}` : ''}</p>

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
            {!result || !view ? (
              <div className="py-6 text-center text-gray-700">
                {errors.map((text) => <p key={text}>{text}</p>)}
              </div>
            ) : added === 0 ? (
              <p className="text-gray-800">{tr('noExtra', { pay: tenge(result.payment), interest: tenge(result.base.interest) })}</p>
            ) : (
              <RepaymentSavings prefix="er" result={result} view={view} tr={tr} debt={debt} lump={Number(lump)} free={Number(rate) === 0} />
            )}
            {tooSmall && (
              <p id="erMin" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                {tr('minNote', { pay: tenge(result.payment) })}{' '}
                <a href="#er-banks" className="font-medium underline">{tr('minLink')}</a>
              </p>
            )}
          </div>

          {view && (
            <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="mb-2 text-lg font-semibold text-gray-900">{tr('compareTitle')}</h2>
              <PlanTable id="erCompare" columns={view.columns} rowTitles={view.rowTitles} />
              <SharePrintButtons className="mt-4" title={tr('title')} description={view.headline || tr('resultTitle')} results={`${inputs.map((x) => `${x.label}: ${x.value}`).join('\n')}\n\n${view.tableText}`} />
            </div>
          )}
        </div>
      </div>

      <NextSteps calculatorId="early-repayment" />

      {result && view && <RepaymentSchedule prefix="er" result={result} view={view} tr={tr} shown={shown} onShow={setShown} />}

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
              <p className="mt-1 text-sm font-semibold text-emerald-800">{bankMinimum(bank, tr)}</p>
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

      {view && tables && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('title'),
              subtitle: view.headline,
              sections: [
                { title: tr('inputData'), data: inputs },
                ...(view.results.length ? [{ title: tr('resultTitle'), data: view.results }] : []),
                tables.compare,
                tables.schedule,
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
