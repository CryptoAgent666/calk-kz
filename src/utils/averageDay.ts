import { BUDGET_YEAR } from '../data/budgetConstants';
import { monthIndex, norm, PERIOD, type Week } from '../data/averageEarnings';
import { CALENDAR_YEARS, parseIsoDate } from './workingTime';

/**
 * Средний дневной заработок для отпускных и больничного.
 *
 * Единые правила исчисления средней заработной платы (приказ № 908, V1500012533; прочитано 02.01.2027
 * на old.adilet.zan.kz): п. 2 пп. 2 (12 месяцев до месяца события или фактически отработанное время), п. 4, 7, 8, 9,
 * п. 12 (начислений ещё не было — оклад ÷ рабочие дни текущего месяца), п. 13 (коэффициент повышения).
 */

/** Больше рабочих дней за 12 месяцев не бывает даже при шестидневке (2026 год — 299). */
export const MAX_PERIOD_DAYS = 305;
/** Больше ста миллиардов — почти наверняка лишние нули. */
export const MAX_PAY = 100_000_000_000;

/** Зарплата в месяц: months — сколько месяцев отработано до события (12 — год и больше, 0 — меньше месяца). */
export interface MonthBasis {
  kind: 'month';
  pay: number;
  months: number;
  /** Прежняя зарплата и сколько месяцев её платили; raised — оклад повысили на той же должности (п. 13). */
  earlier?: { pay: number; months: number; raised: boolean };
}
/** Готовая сумма за расчётный период и отработанные рабочие дни. */
export interface TotalBasis {
  kind: 'total';
  sum: number;
  days: number;
  /** Повышение оклада: сумма, начисленная до него, прежний и новый оклад. */
  raise?: { before: number; from: number; to: number };
}
export type PayBasis = MonthBasis | TotalBasis;

export interface AverageDay {
  /** Заработок за расчётный период с учётом повышения */
  earned: number;
  /** Сколько к нему добавил коэффициент повышения */
  raisedBy: number;
  /** Рабочие дни расчётного периода */
  baseDays: number;
  /** Первый и последний месяц расчётного периода, если известна дата */
  baseMonths: [number, number] | null;
  daily: number;
}

/** Дата, для которой есть производственный календарь. */
export function isKnownStart(start: string): boolean {
  const date = parseIsoDate(start);
  return !!date && (CALENDAR_YEARS as readonly number[]).includes(date.getFullYear());
}

const startMonth = (start: string) => monthIndex(Number(start.slice(0, 4)), Number(start.slice(5, 7)));

/** Рабочие дни расчётного периода: months месяцев перед месяцем события; без даты — средние по прошлому году. */
export function periodWorkDays(start: string | null, months: number, week: Week): number {
  const event = start ? startMonth(start) : monthIndex(BUDGET_YEAR, 1);
  const count = start ? months : PERIOD.work;
  const days = Array.from({ length: count }, (_, i) => norm(event - 1 - i, week).days).reduce((a, b) => a + b, 0);
  return (days * months) / count;
}

function earnings(basis: PayBasis): { earned: number; raisedBy: number } {
  if (basis.kind === 'total') {
    const { before = 0, from = 0, to = 0 } = basis.raise ?? {};
    const raisedBy = from > 0 && to > from ? Math.min(before, basis.sum) * (to / from - 1) : 0;
    return { earned: basis.sum + raisedBy, raisedBy };
  }
  const { pay, months, earlier } = basis;
  if (months === 0) return { earned: pay, raisedBy: 0 };
  const old = earlier && earlier.pay > 0 ? Math.min(earlier.months, months) : 0;
  const paid = pay * (months - old) + (earlier?.pay ?? 0) * old;
  // Коэффициент — новый оклад ÷ старый, поэтому каждый прежний месяц становится равен нынешнему.
  const raisedBy = earlier?.raised && pay > earlier.pay ? (pay - earlier.pay) * old : 0;
  return { earned: paid + raisedBy, raisedBy };
}

/** start — первый день отпуска или болезни, 'YYYY-MM-DD'; null — рабочие дни берутся в среднем за год. */
export function averageDay(basis: PayBasis, start: string | null, week: Week): AverageDay | null {
  const { earned, raisedBy } = earnings(basis);
  const months = basis.kind === 'month' ? basis.months : PERIOD.work;
  // Меньше месяца: оклад делят на рабочие дни месяца события (п. 12)
  const underMonth = months === 0;
  const event = start ? startMonth(start) : 0;
  const baseDays = basis.kind === 'total' ? basis.days
    : !underMonth ? periodWorkDays(start, months, week)
      : start ? norm(event, week).days : periodWorkDays(null, 1, week);
  if (!(earned > 0) || !(baseDays > 0)) return null;
  return {
    earned, raisedBy, baseDays,
    baseMonths: !start ? null : underMonth ? [event, event] : [event - months, event - 1],
    daily: earned / baseDays,
  };
}
