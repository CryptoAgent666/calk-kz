/** 1 − (1 + r)^−n. Через log1p/expm1: при огромных r и n нет ∞/∞, при крошечных r — 0/0 (на экране «не число»). */
const decay = (rate: number, periods: number): number => -Math.expm1(-periods * Math.log1p(rate));

/** Равный ежемесячный платёж по кредиту. */
export const annuityPayment = (principal: number, monthlyRate: number, months: number): number =>
  monthlyRate === 0 ? principal / months : (principal * monthlyRate) / decay(monthlyRate, months);

/**
 * Остаток долга после `paid` платежей, сразу по формуле. Цикл «остаток −= платёж − проценты» копил
 * погрешность: после последнего платежа оставалась крошка долга, и «Аренда или покупка» добавляла
 * в таблицу лишний год платежей.
 */
export const annuityBalance = (principal: number, monthlyRate: number, months: number, paid: number): number => {
  if (paid >= months) return 0;
  return monthlyRate === 0
    ? principal * (1 - paid / months)
    : (principal * decay(monthlyRate, months - paid)) / decay(monthlyRate, months);
};
