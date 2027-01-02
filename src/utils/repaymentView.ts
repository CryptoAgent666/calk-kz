import { EARLY_BANKS, type EarlyBank } from '../data/earlyRepaymentBanks';
import type { EarlyRepaymentResult, KeepMode, PaymentScheme, RepaymentPlan } from './earlyRepayment';
import { NUMBER_LOCALE, type UiLang } from './localeFormat';
import { unitWord } from './pluralize';

/** Перевод по ключу блока `early-repayment`: подписи у кредитного калькулятора и досрочного погашения общие. */
export type Tr = (key: string, options?: Record<string, unknown>) => string;

export const MAX_DEBT = 10_000_000_000;
export const MAX_MONTHS = 600;

export const number = (n: number) => Math.round(n).toLocaleString(NUMBER_LOCALE);
export const tenge = (n: number) => `${number(n)}\u00A0₸`;
export const digits = (text: string) => text.replace(/\D/g, '').slice(0, 3);

/** «4 года 4 месяца» */
export function termText(lang: UiLang, n: number): string {
  const years = Math.floor(n / 12);
  const rest = n % 12;
  return [
    years ? `${years}\u00A0${unitWord(lang, years, 'year', 'жыл')}` : '',
    rest || !years ? `${rest}\u00A0${unitWord(lang, rest, 'month', 'ай')}` : '',
  ].filter(Boolean).join(' ');
}

/** «от одного ежемесячного платежа» или «от 50 000 ₸» */
export const bankMinimum = (bank: EarlyBank, tr: Tr) => ('tenge' in bank.min ? tr('banks.from', { sum: tenge(bank.min.tenge) }) : tr(`banks.payments${bank.min.payments}`));
export const bankMinimums = (tr: Tr) => EARLY_BANKS.map((bank) => `${bank.name} — ${bankMinimum(bank, tr)}`).join(', ');

export interface PlanColumn {
  id: string;
  title: string;
  cells: string[];
}

export interface RepaymentView {
  /** Сумма досрочных взносов; 0 — их нет */
  added: number;
  closed: boolean;
  lines: Record<KeepMode, string[]>;
  verdict: string;
  columns: PlanColumn[];
  rowTitles: string[];
  tableText: string;
  headline: string;
  results: { label: string; value: string }[];
}

/** Всё, что страница показывает словами: карточки, таблица сравнения, текст для копирования и выгрузки. newLoan — кредит ещё не взят, считаем с первого платежа. */
export function repaymentView(result: EarlyRepaymentResult, scheme: PaymentScheme, tr: Tr, lang: UiLang, newLoan = false): RepaymentView {
  const { base, payment, term: shorter, smaller, closedNow: closed } = result;
  const added = shorter.extra;
  const declining = scheme === 'declining';

  const lines: Record<KeepMode, string[]> = { term: [], payment: [] };
  if (!closed && added > 0) {
    const ending = (p: { term: number; earlier: number }) => (p.earlier > 0
      ? tr('closes', { term: termText(lang, p.term), earlier: termText(lang, p.earlier) })
      : tr('sameTerm', { term: termText(lang, p.term) }));
    const drop = result.basePayment - (smaller.nextPayment ?? 0);
    lines.term = [
      ending(shorter),
      shorter.nextPayment === null ? tr('closedByExtra') : tr(declining ? 'nextPayment' : 'samePayment', { pay: tenge(declining ? shorter.nextPayment : payment) }),
    ];
    lines.payment = [
      smaller.nextPayment === null ? tr('closedByExtra') : tr(drop >= 1 ? 'newPayment' : 'nextPayment', { pay: tenge(smaller.nextPayment), diff: tenge(drop) }),
      ending(smaller),
    ];
  }
  const diff = shorter.saved - smaller.saved;

  const cell = (p: RepaymentPlan, first: number | null) => [first === null ? '—' : number(first), String(p.term), number(p.interest), number(p.total)];
  const columns: PlanColumn[] = [{ id: 'base', title: tr('columns.base'), cells: cell(base, payment) }];
  if (closed) columns.push({ id: 'now', title: tr('columns.now'), cells: cell(shorter, null) });
  else if (added > 0) {
    columns.push({ id: 'term', title: tr('columns.term'), cells: cell(shorter, shorter.nextPayment) });
    columns.push({ id: 'payment', title: tr('columns.payment'), cells: cell(smaller, smaller.nextPayment) });
  }
  const rowTitles = ['payment', newLoan ? 'countAll' : 'count', 'interest', 'total'].map((id) => tr(`rows.${id}`));

  return {
    added,
    closed,
    lines,
    verdict: diff >= 1 ? tr('verdict', { diff: tenge(diff) }) : tr('verdictSame'),
    columns,
    rowTitles,
    tableText: rowTitles.map((title, i) => `${title}: ${columns.map((c) => `${c.title} — ${c.cells[i]}${i === 1 || c.cells[i] === '—' ? '' : '\u00A0₸'}`).join('; ')}`).join('\n'),
    headline: added === 0 ? '' : closed
      ? `${tr('fullTitle')}: ${tr('saved')} ${tenge(shorter.saved)}`
      : `${tr('saved')}: ${tr('termTitle')} — ${tenge(shorter.saved)}, ${tr('paymentTitle')} — ${tenge(smaller.saved)}`,
    results: added === 0 ? [] : closed
      ? [{ label: tr('fullTitle'), value: tenge(shorter.saved) }]
      : [
        { label: `${tr('termTitle')}: ${tr('saved').toLowerCase()}`, value: tenge(shorter.saved) },
        { label: `${tr('paymentTitle')}: ${tr('saved').toLowerCase()}`, value: tenge(smaller.saved) },
      ],
  };
}

/** График, который показан на экране: без взносов он один, с ними — выбранный вариант. */
export const shownPlan = (result: EarlyRepaymentResult, shown: KeepMode): RepaymentPlan => (result.term.extra > 0 ? (shown === 'term' ? result.term : result.smaller) : result.base);

/** Таблицы сравнения и графика для PDF и Excel. */
export function exportTables(result: EarlyRepaymentResult, view: RepaymentView, shown: KeepMode, tr: Tr, withPrincipal = false) {
  const variant = view.closed ? tr('columns.now') : view.added > 0 ? tr(`columns.${shown}`) : tr('columns.base');
  const compare = { title: tr('compareTitle'), data: [], table: { head: ['', ...view.columns.map((c) => c.title)], rows: view.rowTitles.map((title, i) => [title, ...view.columns.map((c) => c.cells[i])]) } };
  const schedule = {
    title: withPrincipal && view.added === 0 ? tr('scheduleTitle') : `${tr('scheduleTitle')}: ${variant}`,
    data: [],
    table: {
      head: [tr('schedule.month'), tr('schedule.payment'), ...(withPrincipal ? [tr('schedule.principal')] : []), tr('schedule.extra'), tr('schedule.interest'), tr('schedule.balance')],
      rows: shownPlan(result, shown).rows.map((r) => [
        r.month || tr('schedule.now'),
        Math.round(r.payment),
        ...(withPrincipal ? [Math.round(r.payment - r.interest)] : []),
        Math.round(r.extra),
        Math.round(r.interest),
        Math.round(r.balance),
      ]),
    },
  };
  return { compare, schedule };
}
