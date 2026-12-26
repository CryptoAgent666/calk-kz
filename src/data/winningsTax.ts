/**
 * Налог на выигрыш: лотереи, ставки, казино, розыгрыши. Общий расчёт калькулятора и разбора.
 *
 * Налоговый кодекс K2500000214, прочитано 27.12.2026:
 * - ст. 21 пп. 17, ст. 379: выигрыш — доход по лотереям, розыгрышам, конкурсам и «имущественная выгода»
 *   в азартной игре и пари. Про вычет ставки прямо не сказано, но букмекеры удерживают налог с выплаты минус ставка;
 * - ст. 363 пп. 1: 10% до 8 500 МРП в год, 15% с превышения;
 * - ст. 436 пп. 12: 6 МРП по одной лотерее не облагаются (к ставкам, казино и розыгрышам не относится);
 * - ст. 439 п. 5, ст. 404: из выигрыша вычитают социальный вычет — 5 000 или 882 МРП в год;
 * - ст. 682 п. 1: нерезидент — 10% с азартных игр и пари, 20% с остальных выигрышей, без вычетов (ст. 692 п. 1);
 * - ст. 417–419: декларация 270.00 до 15 сентября, уплата до 25 сентября следующего года.
 *
 * Смена года: WIN_YEAR — год выигрыша по умолчанию, от него считаются калькулятор, пример и таблицы.
 */
export type WinKind = 'lottery' | 'bets' | 'casino' | 'promo';
/** kz — организатор в Казахстане и удерживает налог сам, abroad — иностранный сайт, казино или лотерея. */
export type Payer = 'kz' | 'abroad';
export type Status = 'resident' | 'nonresident';
export type Relief = 'none' | 'group3' | 'group12';
export type WinYear = 2026 | 2027;

export const MRP: Record<WinYear, number> = { 2026: 4325, 2027: 4693 };
export const WIN_YEARS: WinYear[] = [2026, 2027];
export const WIN_YEAR: WinYear = 2026;

export const RATE = 0.1;
export const TOP_RATE = 0.15;
export const TOP_MRP = 8500;
export const LOTTERY_FREE_MRP = 6;
export const RELIEF_MRP: Record<Relief, number> = { none: 0, group3: 882, group12: 5000 };
/** Рекламный подарок не дороже 5 МРП — не доход (ст. 370 пп. 2) */
export const GIFT_MRP = 5;

export const topLimit = (year: WinYear) => TOP_MRP * MRP[year];
export const lotteryFree = (year: WinYear) => LOTTERY_FREE_MRP * MRP[year];
export const isGame = (kind: WinKind) => kind === 'bets' || kind === 'casino';

/** Шкала ст. 363: 10% до 8 500 МРП, 15% с превышения */
export function scale(income: number, year: WinYear): number {
  const limit = topLimit(year);
  return Math.min(income, limit) * RATE + Math.max(0, income - limit) * TOP_RATE;
}

export interface WinInput {
  kind: WinKind;
  /** Вся выплата, выигрыш по билету или стоимость приза */
  amount: number;
  /** Ставка — только у букмекера и в казино */
  stake?: number;
  year?: WinYear;
  payer?: Payer;
  status?: Status;
  relief?: Relief;
  /** Остальной облагаемый доход за год */
  other?: number;
}

export function winningsTax({ kind, amount, stake = 0, year = WIN_YEAR, payer = 'kz', status = 'resident', relief = 'none', other = 0 }: WinInput) {
  const nonresident = status === 'nonresident' && payer === 'kz';
  const lost = isGame(kind) ? Math.min(stake, amount) : 0;
  const free = kind === 'lottery' && !nonresident ? Math.min(amount, lotteryFree(year)) : 0;
  const win = amount - lost - free;
  const deduction = nonresident ? 0 : Math.min(win, RELIEF_MRP[relief] * MRP[year]);
  const base = win - deduction;
  const flat = isGame(kind) ? 0.1 : 0.2;
  const withheld = nonresident ? base * flat : payer === 'kz' ? scale(base, year) : 0;
  // За год доход складывают: выигрыш ложится поверх остального дохода и может целиком попасть под 15%
  const yearly = nonresident ? withheld : scale(other + base, year) - scale(other, year);
  const tax = Math.round(yearly);
  const now = Math.round(withheld);
  return {
    nonresident, stake: lost, free, win, deduction, base,
    /** Налог с выигрыша всего */
    tax,
    /** Удержит организатор при выплате */
    withheld: now,
    /** Доплатить самому по декларации */
    toPay: tax - now,
    net: amount - tax,
    declare: !nonresident && (other + win > topLimit(year) || (payer === 'abroad' && win > 0)),
  };
}

export const SAMPLE: Record<WinKind, { amount: number; stake: number }> = {
  lottery: { amount: 1_000_000, stake: 0 },
  bets: { amount: 300_000, stake: 100_000 },
  casino: { amount: 1_000_000, stake: 200_000 },
  promo: { amount: 5_000_000, stake: 0 },
};
