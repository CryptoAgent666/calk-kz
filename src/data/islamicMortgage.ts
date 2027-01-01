/**
 * Исламская ипотека: общие числа и расчёт для калькулятора и разбора (guides/islamic-mortgage.ts).
 *
 * Действующих программ для физлиц на 25.12.2026 не найдено, поэтому наценка по умолчанию условная:
 * подобрана так, чтобы сделка стоила почти столько же, сколько рыночная ипотека.
 *
 * CONVENTIONAL_RATE — номинальная ставка обычной ипотеки. Декабрь 2026: 19,5–24% номинал, ГЭСВ 21,59–25%
 * (the-tenge.kz, 24.12.2026). С 01.01.2027 предел ГЭСВ при займе до 70% цены — 20%, то есть не выше
 * 18,4% номинала (пост. АРРФР № 101 и НБ РК № 79 от 30.06.2026), поэтому здесь 18 и наценка 12,5 (в 2026 было 21 и 15).
 */
export const CONVENTIONAL_RATE = 18;
export const DEAL = { price: 25_000_000, down: 30, years: 15, markup: 12.5 };

/** Пример с сайта Zaman Bank: 3 млн ₸ на 60 месяцев (zamanbank.kz, 25.12.2026) — ровно 37% годовых на остаток. */
export const ZAMAN = { sum: 3_000_000, months: 60, monthly: 110_342 };

/** Как банк указал наценку: % в год от всей суммы, % годовых на остаток, сумма в тенге за весь срок. */
export type MarkupKind = 'flat' | 'balance' | 'sum';

export interface IslamicDeal {
  monthly: number;
  markup: number;
  total: number;
  /** Эффективная годовая ставка (1 + i)^12 − 1 в %, сравнима с ГЭСВ */
  effective: number;
  /** Та же наценка в % в год от всей суммы */
  flatPct: number;
  /** Та же наценка в % годовых на остаток */
  balancePct: number;
}

export function annuity(sum: number, ratePct: number, months: number): number {
  const i = ratePct / 100 / 12;
  return i === 0 ? sum / months : (sum * i) / (1 - Math.pow(1 + i, -months));
}

/** Месячная ставка, при которой равные платежи возвращают sum. */
function monthlyRate(sum: number, monthly: number, months: number): number {
  if (monthly * months <= sum) return 0;
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 80; k++) {
    const i = (lo + hi) / 2;
    if ((monthly * (1 - Math.pow(1 + i, -months))) / i > sum) lo = i;
    else hi = i;
  }
  return (lo + hi) / 2;
}

export function islamicDeal(financed: number, months: number, kind: MarkupKind, value: number): IslamicDeal {
  const flatMarkup = kind === 'sum' ? value : (financed * (value / 100) * months) / 12;
  const monthly = kind === 'balance' ? annuity(financed, value, months) : (financed + flatMarkup) / months;
  const total = monthly * months;
  const markup = total - financed;
  const i = monthlyRate(financed, monthly, months);
  return {
    monthly,
    markup,
    total,
    effective: (Math.pow(1 + i, 12) - 1) * 100,
    flatPct: (markup / financed / (months / 12)) * 100,
    balancePct: i * 12 * 100,
  };
}
