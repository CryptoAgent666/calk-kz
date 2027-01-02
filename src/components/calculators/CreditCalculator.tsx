import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CreditCard, ExternalLink, PiggyBank } from 'lucide-react';
import LocalizedLink from '../LocalizedLink';
import SharePrintButtons from '../SharePrintButtons';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { TrendLineChart } from '../ui/ChartComponents';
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
import { PlanTable, RepaymentSavings, RepaymentSchedule } from '../ui/RepaymentTables';
import { ScenarioComparison } from '../ui/ScenarioComparison';
import { getSources } from '../../data/calculatorSources';
import { CREDIT_BANKS, nominalFromGesv, type CreditBank } from '../../data/creditBankRates';
import { creditGuide } from '../../data/guides/credit';
import { earlyRepayment, type KeepMode, type PaymentScheme, type RepaymentPlan } from '../../utils/earlyRepayment';
import { formatFixed, toUiLang } from '../../utils/localeFormat';
import { cleanSum, showSum } from '../../utils/moneyText';
import { bankMinimums, digits, exportTables, MAX_DEBT, MAX_MONTHS, repaymentView, shownPlan, tenge, termText } from '../../utils/repaymentView';

const SCHEMES: PaymentScheme[] = ['equal', 'declining'];
const FAQ_COUNT = 9;
const TIPS_COUNT = 6;
const CHART_POINTS = 12;

/** Взнос для примера: десятая часть кредита, но не меньше платежа; две значащие цифры, округление вверх. */
const exampleLump = (loan: number, payment: number) => {
  const sum = Math.max(loan / 10, payment);
  const step = 10 ** Math.max(Math.floor(Math.log10(sum)) - 1, 0);
  return Math.ceil(sum / step) * step;
};
/** Пока номер платежа не вписан — через год, а у коротких кредитов с середины срока. */
const defaultAfter = (months: number) => Math.min(12, Math.floor(months / 2));

export default function CreditCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const tr = (key: string, options?: Record<string, unknown>) => t(`credit.${key}`, options) as string;
  /** Подписи вариантов, графика и ставки — общие с калькулятором досрочного погашения */
  const shared = (key: string, options?: Record<string, unknown>) => t(`early-repayment.${key}`, options) as string;

  const [amount, setAmount] = useState('1000000');
  const [rate, setRate] = useState('20');
  const [months, setMonths] = useState('24');
  const [scheme, setScheme] = useState<PaymentScheme>('equal');
  const [regular, setRegular] = useState('');
  const [lump, setLump] = useState('');
  const [typedAfter, setTypedAfter] = useState<string | null>(null);
  const [shown, setShown] = useState<KeepMode>('term');

  const loan = Number(amount);
  const term = Number(months);
  const valid = {
    amount: loan > 0 && loan <= MAX_DEBT,
    rate: rate !== '' && Number(rate) <= 100,
    months: term >= 1 && term <= MAX_MONTHS,
  };
  const after = typedAfter ?? (valid.months ? String(defaultAfter(term)) : '');
  const badAfter = valid.months && Number(after) >= term;
  /** Неверный номер платежа не прячет сам кредит: взнос просто не участвует в расчёте */
  const oneOff = badAfter ? 0 : Number(lump);
  const loanOk = valid.amount && valid.rate && valid.months;
  const result = useMemo(
    () => (loanOk ? earlyRepayment({ balance: loan, rate: Number(rate), months: term, lump: oneOff, lumpAfter: Number(after), regular: Number(regular), scheme }) : null),
    [loanOk, loan, rate, term, oneOff, after, regular, scheme],
  );
  const other = useMemo(
    () => (loanOk ? earlyRepayment({ balance: loan, rate: Number(rate), months: term, scheme: scheme === 'equal' ? 'declining' : 'equal' }) : null),
    [loanOk, loan, rate, term, scheme],
  );
  /** Пустое поле не красим: человек ещё набирает */
  const bad = {
    amount: amount !== '' && !valid.amount,
    rate: rate !== '' && !valid.rate,
    months: months !== '' && !valid.months,
  };
  const errorText = { amount: tr('errors.amount'), rate: shared('errors.rate'), months: tr('errors.months') };
  const errors = (['amount', 'rate', 'months'] as const).filter((id) => !valid[id]).map((id) => errorText[id]);

  const declining = scheme === 'declining';
  const free = Number(rate) === 0;
  const view = result && repaymentView(result, scheme, shared, lang, true);
  const added = view?.added ?? 0;
  const smallest = Math.min(...[oneOff, Number(regular)].filter((n) => n > 0));
  const tooSmall = !!result && !view?.closed && added > 0 && smallest < result.payment;
  const percent = (interest: number) => tr('ofLoan', { percent: formatFixed((interest / loan) * 100, 1) });

  // Живой пример под пустыми полями: взнос, который примет банк, и что он даёт
  const sample = useMemo(() => {
    const at = defaultAfter(term);
    if (!result || added > 0 || free || at === 0) return null;
    const sum = exampleLump(loan, result.payment);
    const plan = earlyRepayment({ balance: loan, rate: Number(rate), months: term, lump: sum, lumpAfter: at, scheme });
    return plan && plan.term.saved >= 1 && plan.term.earlier > 0 ? { sum, at, saved: plan.term.saved, earlier: plan.term.earlier } : null;
  }, [result, added, free, loan, rate, term, scheme]);

  const inputs = [
    { label: tr('amount'), value: tenge(loan) },
    { label: shared('rate'), value: showSum(rate) },
    { label: tr('months'), value: String(term) },
    { label: shared('scheme'), value: shared(`schemes.${scheme}`) },
    ...(oneOff > 0 ? [{ label: shared('lumpLater', { n: Number(after) }), value: tenge(oneOff) }] : []),
    ...(Number(regular) > 0 ? [{ label: shared('regular.1'), value: tenge(Number(regular)) }] : []),
  ];
  const lastPayment = result ? result.base.rows[result.base.rows.length - 1].payment : 0;
  const answer = result ? [
    { label: tr(declining ? 'firstPayment' : 'payment'), value: tenge(result.payment) },
    ...(declining ? [{ label: tr('lastPayment'), value: tenge(lastPayment) }] : []),
    { label: tr('interest'), value: `${tenge(result.base.interest)} (${percent(result.base.interest)})` },
    { label: tr('total'), value: tenge(result.base.total) },
  ] : [];
  const tables = result && view && exportTables(result, view, shown, shared, true);
  const asText = (list: { label: string; value: string }[]) => list.map((x) => `${x.label}: ${x.value}`).join('\n');

  // График остатка: около 12 точек, первая — день выдачи
  const balanceAt = (plan: RepaymentPlan, month: number) => plan.rows.find((r) => r.month === month)?.balance ?? (month === 0 ? loan : 0);
  const step = Math.ceil(term / CHART_POINTS);
  const points = result ? [...Array.from({ length: Math.ceil(term / step) }, (_, i) => i * step), term].map((month) => ({
    name: String(month),
    base: Math.round(balanceAt(result.base, month)),
    early: Math.round(balanceAt(shownPlan(result, shown), month)),
  })) : [];
  const chartSum = (n: number) => (loan >= 1e7 ? `${formatFixed(n / 1e6, n % 1e6 ? 1 : 0)}\u00A0${tr('million')}` : tenge(n));

  const percents = (range: number[]) => `${range.map((n) => String(n).replace('.', ',')).join('–')}%`;
  const bankPayment = (bank: CreditBank) => {
    const ends = (bank.rate ?? bank.gesv.map(nominalFromGesv)).map((r) => earlyRepayment({ balance: loan, rate: r, months: term })?.payment ?? 0);
    return ends.map((n, i) => (i === ends.length - 1 ? tenge(n) : tenge(n).replace('\u00A0₸', ''))).join(' – ');
  };

  const scenario = (params: Record<string, number | string>) => {
    const base = earlyRepayment({ balance: Number(params.amount) || 0, rate: Number(params.rate) || 0, months: Math.min(Math.round(Number(params.term) || 0), MAX_MONTHS) })?.base;
    return {
      monthlyPayment: base ? base.rows[0].payment : 0,
      totalPayment: base?.total ?? 0,
      totalInterest: base?.interest ?? 0,
      overpaymentPercent: base ? (base.interest / Number(params.amount)) * 100 : 0,
    };
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center space-x-3 sm:mb-8">
        <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <CreditCard className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="hidden text-gray-600 sm:block">{tr('lead')}</p>
        </div>
      </div>

      {/* Форма и платёж — сразу под заголовком; досрочные взносы — отдельным рядом ниже, по желанию. */}
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="sr-only">{tr('inputData')}</h2>

          <FieldLabel htmlFor="crAmount">{tr('amount')}</FieldLabel>
          <MoneyInput id="crAmount" compact value={amount} onChange={setAmount} invalid={bad.amount} />
          {bad.amount && <p className="mt-1.5 text-xs text-red-700">{errorText.amount}</p>}

          <div className="mt-4 grid grid-cols-2 items-end gap-3">
            <div>
              <FieldLabel htmlFor="crRate">{shared('rate')}</FieldLabel>
              <input id="crRate" type="text" inputMode="decimal" autoComplete="off" value={showSum(rate)} aria-invalid={bad.rate || undefined} onChange={(e) => setRate(cleanSum(e.target.value).slice(0, 7))} className={`${FIELD} font-semibold ${fieldBorder(bad.rate)}`} />
            </div>
            <div>
              <FieldLabel htmlFor="crMonths">{tr('months')}</FieldLabel>
              <input id="crMonths" type="text" inputMode="numeric" autoComplete="off" value={months} aria-invalid={bad.months || undefined} onChange={(e) => setMonths(digits(e.target.value))} className={`${FIELD} font-semibold ${fieldBorder(bad.months)}`} />
            </div>
          </div>
          {bad.rate && <p className="mt-1.5 text-xs text-red-700">{errorText.rate}</p>}
          {bad.months && <p className="mt-1.5 text-xs text-red-700">{errorText.months}</p>}
          <p className="mt-1.5 text-xs text-gray-600">{shared('rateHint')}{valid.months && term >= 12 ? ` ${shared('termHint', { n: term, term: termText(lang, term) })}` : ''}</p>

          <div className="mt-4">
            <div id="crSchemeLabel" className="mb-2 text-sm font-medium text-gray-700">{shared('scheme')}</div>
            <div role="group" aria-labelledby="crSchemeLabel" className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2">
              {SCHEMES.map((id) => <button key={id} type="button" aria-pressed={scheme === id} onClick={() => setScheme(id)} className={CHOICE(scheme === id)}>{shared(`schemes.${id}`)}</button>)}
            </div>
          </div>
        </div>

        <div id="crResult" className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-gray-900">{tr(declining ? 'firstPayment' : 'payment')}</h2>
          {!result ? (
            <div className="py-6 text-center text-gray-700">
              {errors.map((text) => <p key={text}>{text}</p>)}
            </div>
          ) : (
            <>
              <div id="crPay" className={`mt-1 font-bold text-blue-700 ${result.payment < 1e9 ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>{tenge(result.payment)}</div>
              {declining && <p id="crLast" className="mt-1 text-sm text-gray-700">{tr('downTo', { pay: tenge(lastPayment) })}</p>}
              <dl className="mt-4 divide-y divide-gray-100 border-t border-gray-100 text-sm sm:text-base">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
                  <dt className="text-gray-700">{tr('interest')}</dt>
                  <dd id="crInterest" className="text-right font-semibold text-gray-900">{tenge(result.base.interest)} <span className="block text-xs font-normal text-gray-600">{percent(result.base.interest)}</span></dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
                  <dt className="text-gray-700">{tr('total')}</dt>
                  <dd id="crTotal" className="text-right font-semibold text-gray-900">{tenge(result.base.total)}</dd>
                </div>
              </dl>
              {other && !free && term > 1 && (
                <p id="crOther" className="mt-1 text-sm text-gray-700">
                  {tr(declining ? 'otherEqual' : 'otherDeclining', { interest: tenge(other.base.interest), pay: tenge(other.payment) })}
                </p>
              )}
              <SharePrintButtons
                className="mt-4"
                title={tr('title')}
                description={`${answer[0].label}: ${answer[0].value}`}
                results={[asText(inputs), asText(answer), ...(added > 0 && view ? [`${view.headline}\n${view.tableText}`] : [])].join('\n\n')}
              />
            </>
          )}
        </div>
      </div>

      <section id="crEarly" aria-labelledby="crEarlyTitle" className="mt-5 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 id="crEarlyTitle" className="flex items-start gap-2 text-lg font-semibold text-gray-900">
          <PiggyBank className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{tr('early.title')}</span>
        </h2>
        <div className="mt-3 grid gap-5 lg:grid-cols-2 lg:gap-x-8">
          <div>
            <div className="grid grid-cols-2 items-end gap-3">
              <div>
                <FieldLabel htmlFor="crRegular">{shared('regular.1')}</FieldLabel>
                <MoneyInput id="crRegular" compact value={regular} onChange={setRegular} placeholder="0" />
              </div>
              <div>
                <FieldLabel htmlFor="crLump">{tr('early.lump')}</FieldLabel>
                <MoneyInput id="crLump" compact value={lump} onChange={setLump} placeholder="0" />
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 items-center gap-3">
              <label htmlFor="crAfter" className="text-sm font-medium text-gray-700">{shared('after')}</label>
              <input id="crAfter" type="text" inputMode="numeric" autoComplete="off" value={after} aria-describedby={badAfter ? 'crAfterError' : undefined} aria-invalid={badAfter || undefined} onChange={(e) => setTypedAfter(digits(e.target.value))} className={`${FIELD} ${fieldBorder(badAfter)}`} />
            </div>
            {badAfter && <p id="crAfterError" className="mt-1.5 text-xs text-red-700">{shared('errors.after', { max: term - 1 })}</p>}
          </div>

          <div id="crEarlyResult">
            {result && view && added > 0 ? (
              <>
                <RepaymentSavings prefix="cr" result={result} view={view} tr={shared} debt={loan} lump={oneOff} free={free} />
                {tooSmall && <p id="crMin" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{shared('minNote', { pay: tenge(result.payment) })} {tr('early.minimums', { list: bankMinimums(shared) })}</p>}
              </>
            ) : (
              <div className="rounded-lg bg-emerald-50 p-4 text-sm text-gray-800">
                <p>{tr('early.empty')}</p>
                {sample && (
                  <>
                    <p id="crSample" className="mt-2">{tr('early.sample', { sum: tenge(sample.sum), n: sample.at, saved: tenge(sample.saved), earlier: termText(lang, sample.earlier) })}</p>
                    <button type="button" onClick={() => { setLump(String(sample.sum)); setTypedAfter(null); }} className="mt-1 min-h-[44px] font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-900">{tr('early.trySample')}</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        {view && added > 0 && (
          <div className="mt-5">
            <h3 className="mb-1 font-semibold text-gray-900">{shared('compareTitle')}</h3>
            <PlanTable id="crCompare" columns={view.columns} rowTitles={view.rowTitles} />
          </div>
        )}
        <LocalizedLink to="/calculator/early-repayment/" className="mt-2 inline-flex min-h-[44px] items-center text-sm font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800">{tr('early.link')}</LocalizedLink>
      </section>

      {result && view && <RepaymentSchedule prefix="cr" result={result} view={view} tr={shared} shown={shown} onShow={setShown} withPrincipal />}

      {result && (
        <div className="mt-8">
          <TrendLineChart
            data={points}
            dataKeys={[
              { key: 'base', name: added > 0 ? shared('columns.base') : tr('chart.balance'), color: '#0369a1' },
              ...(added > 0 ? [{ key: 'early', name: view?.closed ? shared('columns.now') : shared(`columns.${shown}`), color: '#047857' }] : []),
            ]}
            title={tr('chart.title')}
            formatValue={chartSum}
          />
        </div>
      )}

      {result && view && tables && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('title'),
              subtitle: `${answer[0].label}: ${answer[0].value}`,
              sections: [
                { title: tr('inputData'), data: inputs },
                { title: tr('resultTitle'), data: [...answer, ...view.results] },
                ...(added > 0 ? [tables.compare] : []),
                tables.schedule,
              ],
              footer: t('common:buttons.calculatedOn'),
            }}
            filename="credit-calculation"
          />
        </div>
      )}

      <NextSteps calculatorId="credit" />

      <ScenarioComparison
        title={tr('scenarios.compareTitle')}
        paramFields={[
          { key: 'amount', label: tr('scenarios.amount'), type: 'number', min: 100000, max: 50000000, step: 100000, suffix: '₸' },
          { key: 'rate', label: tr('scenarios.rate'), type: 'number', min: 0, max: 100, step: 0.5, suffix: '%' },
          { key: 'term', label: tr('scenarios.term'), type: 'number', min: 1, max: 360, step: 6, suffix: tr('scenarios.monthsShort') },
        ]}
        resultFields={[
          { key: 'monthlyPayment', label: tr('scenarios.monthlyPayment'), format: tenge, highlight: true },
          { key: 'totalPayment', label: tr('scenarios.totalPayment'), format: tenge },
          { key: 'totalInterest', label: tr('scenarios.overpayment'), format: tenge, higherIsBetter: false },
          { key: 'overpaymentPercent', label: tr('scenarios.overpaymentPercent'), format: (v: number) => `${formatFixed(v, 1)}%`, higherIsBetter: false },
        ]}
        calculateResults={scenario}
        defaultParams={{ amount: loan, rate: Number(rate), term }}
        maxScenarios={3}
      />

      <div id="cr-banks" className="mt-8 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-2 text-xl font-semibold text-gray-900">{tr('banks.title')}</h2>
        <p className="mb-4 text-sm text-gray-700">{tr('banks.intro')}</p>
        <div className="grid gap-4 md:grid-cols-3">
          {CREDIT_BANKS.map((bank) => (
            <div key={bank.id} className="rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-900">{bank.name}</h3>
              <dl className="mt-2 space-y-1 text-sm">
                {bank.rate && <div className="flex justify-between gap-3"><dt className="text-gray-700">{tr('banks.rate')}</dt><dd className="font-semibold text-gray-900">{percents(bank.rate)}</dd></div>}
                <div className="flex justify-between gap-3"><dt className="text-gray-700">{tr('banks.gesv')}</dt><dd className="font-semibold text-gray-900">{percents(bank.gesv)}</dd></div>
              </dl>
              {result && <p className="mt-2 text-sm text-gray-800">{tr('banks.yours')} <span className="whitespace-nowrap font-semibold">{bankPayment(bank)}</span></p>}
              <p className="mt-2 text-xs text-gray-600">{tr('banks.checked', { date: bank.checked[lang] })}</p>
              {bank.url && (
                <a href={bank.url[lang]} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 text-sm text-blue-700 underline underline-offset-2 hover:text-blue-800">
                  {tr('banks.site')}
                  <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                </a>
              )}
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-gray-700">{tr('banks.note')}</p>
      </div>

      <div className="mt-8 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="mb-3 text-xl font-semibold text-gray-900">{tr('tips.title')}</h2>
        <ul className="list-disc space-y-2 pl-5 text-gray-700">
          {Array.from({ length: TIPS_COUNT }, (_, i) => <li key={i}>{tr(`tips.p${i + 1}`)}</li>)}
        </ul>
      </div>

      <div className="mt-8">
        <QuickAnswer calculatorId="credit" />
      </div>

      <PageGuide guide={creditGuide} />

      <CalculatorExamples calculatorId="credit" />

      <MethodologySection calculatorId="credit" />

      <FAQSection
        items={Array.from({ length: FAQ_COUNT }, (_, i) => ({ question: tr(`faq.q${i + 1}`), answer: tr(`faq.a${i + 1}`) }))}
        sources={getSources('credit')}
      />

      <LegalDisclaimer type="finance" />
      <ExpertBlock />
      <EmbedWidget calculatorId="credit" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="credit" />
    </div>
  );
}
