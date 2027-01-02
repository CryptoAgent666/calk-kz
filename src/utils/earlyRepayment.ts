import { annuityPayment } from './annuity';

/** Что меняет банк после досрочного взноса: срок (платёж прежний) или платёж (срок прежний). */
export type KeepMode = 'term' | 'payment';
/** equal — равные платежи (аннуитет), declining — уменьшающиеся: равные доли долга плюс проценты. */
export type PaymentScheme = 'equal' | 'declining';

export interface EarlyRepaymentInput {
  /** Остаток основного долга, ₸ */
  balance: number;
  /** Номинальная ставка, % годовых */
  rate: number;
  /** Сколько месяцев осталось платить */
  months: number;
  /** Разовый взнос, ₸ */
  lump?: number;
  /** После какого платежа внести разовый взнос: 0 — сейчас */
  lumpAfter?: number;
  /** Регулярный взнос сверх платежа, ₸ */
  regular?: number;
  /** Раз во сколько месяцев вносить регулярный взнос */
  every?: number;
  scheme?: PaymentScheme;
}

export interface ScheduleRow {
  /** Номер платежа; 0 — досрочный взнос сейчас, до первого платежа */
  month: number;
  payment: number;
  interest: number;
  extra: number;
  balance: number;
}

export interface RepaymentPlan {
  rows: ScheduleRow[];
  /** Сколько платежей осталось сделать */
  term: number;
  interest: number;
  /** Сумма досрочных взносов: не больше остатка долга */
  extra: number;
  /** Платежи и досрочные взносы вместе */
  total: number;
  /** Первый платёж после первого досрочного взноса; null — долг уже закрыт */
  nextPayment: number | null;
}

export interface EarlyRepaymentResult {
  /** Без досрочных взносов */
  base: RepaymentPlan;
  /** Платёж по графику сейчас — с ним сравнивают минимальный взнос банка */
  payment: number;
  /** Платёж в том же месяце, что nextPayment, но без досрочных взносов */
  basePayment: number;
  term: RepaymentPlan & { saved: number; earlier: number };
  /** Вариант «меньше платёж» */
  smaller: RepaymentPlan & { saved: number; earlier: number };
  /** Долг закрыт сразу первым взносом */
  closedNow: boolean;
}

/** Меньше тиына — долга нет */
const DUST = 0.005;

function plan(input: EarlyRepaymentInput, keep: KeepMode, withExtra: boolean): RepaymentPlan {
  const { balance, rate, months, lump = 0, lumpAfter = 0, regular = 0, every = 1, scheme = 'equal' } = input;
  const r = rate / 1200;
  // Равные платежи держат сам платёж, уменьшающиеся — долю основного долга в нём
  const fixed = (debt: number, left: number) => (scheme === 'equal' ? annuityPayment(debt, r, left) : debt / left);

  const rows: ScheduleRow[] = [];
  let debt = balance;
  let part = fixed(debt, months);
  let interest = 0;
  let extra = 0;
  let paid = 0;
  let firstExtra: number | null = null;

  const prepay = (month: number): number => {
    if (!withExtra || debt <= DUST) return 0;
    const wanted = (month === lumpAfter ? lump : 0) + (month > 0 && month % every === 0 ? regular : 0);
    const sum = Math.min(wanted, debt);
    if (sum <= 0) return 0;
    debt -= sum;
    extra += sum;
    firstExtra ??= month;
    return sum;
  };

  const now = prepay(0);
  if (now > 0) rows.push({ month: 0, payment: 0, interest: 0, extra: now, balance: debt > DUST ? debt : 0 });

  for (let month = 1; month <= months && debt > DUST; month += 1) {
    const due = debt * r;
    // Платёж по остатку и оставшимся месяцам: без взносов он не меняется, а погрешность за 30 лет не копится
    if (keep === 'payment' || firstExtra === null) part = fixed(debt, months - month + 1);
    // Последний по графику платёж закрывает остаток целиком
    const principal = month === months ? debt : Math.min(scheme === 'equal' ? part - due : part, debt);
    debt -= principal;
    interest += due;
    paid += principal + due;
    const sum = prepay(month);
    if (debt <= DUST) debt = 0;
    rows.push({ month, payment: principal + due, interest: due, extra: sum, balance: debt });
  }

  const regularRows = rows.filter((x) => x.month > 0);
  const after = firstExtra === null ? 1 : firstExtra + 1;
  return {
    rows,
    term: regularRows.length,
    interest,
    extra,
    total: paid + extra,
    nextPayment: regularRows.find((x) => x.month === after)?.payment ?? null,
  };
}

/** null — считать нечего: нет долга, срока или ставка за пределами 0–100%. */
export function earlyRepayment(input: EarlyRepaymentInput): EarlyRepaymentResult | null {
  const { balance, rate, months } = input;
  if (!(balance > 0) || !(rate >= 0 && rate <= 100) || !Number.isInteger(months) || months < 1) return null;
  const base = plan(input, 'term', false);
  const compare = (keep: KeepMode) => {
    const p = plan(input, keep, true);
    return { ...p, saved: Math.max(base.interest - p.interest, 0), earlier: base.term - p.term };
  };
  const term = compare('term');
  const first = term.rows.find((x) => x.extra > 0)?.month ?? 0;
  return {
    base,
    payment: base.rows[0].payment,
    basePayment: base.rows[Math.min(first, base.rows.length - 1)].payment,
    term,
    smaller: compare('payment'),
    closedNow: term.term === 0,
  };
}
