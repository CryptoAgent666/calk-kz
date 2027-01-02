import { BUDGET_YEAR, MRP_BY_YEAR, MZP_BY_YEAR } from '../data/budgetConstants';
import { monthIndex, norm, PERIOD, type Week } from '../data/averageEarnings';
import { CALENDAR_YEARS, parseIsoDate, vacationPeriod, workingDaysForPeriod, type VacationPeriod } from './workingTime';

/**
 * Отпускные: общий расчёт калькулятора и разбора на странице.
 *
 * Прочитано 02.01.2027 на old.adilet.zan.kz:
 * — Единые правила исчисления средней заработной платы (приказ № 908, V1500012533): п. 2 пп. 2 (12 месяцев до месяца
 *   отпуска или фактически отработанное время), п. 4, 7, 8, 9, п. 13 (коэффициент повышения);
 * — ТК РК ст. 84 п. 5, 88, 90 п. 1, 92.
 * Удержания — как с зарплаты: ОПВ 10% (до 50 МЗП), ВОСМС 2% (до 20 МЗП), ИПН 10% после вычета 30 МРП.
 * Нерезидент — без вычетов (НК ст. 692 п. 1, 3).
 */
export const OPV_RATE = 0.1;
export const VOSMS_RATE = 0.02;
export const IPN_RATE = 0.1;
export const OPV_CAP_MZP = 50;
export const VOSMS_CAP_MZP = 20;
export const DEDUCTION_MRP = 30;

export const MAX_VACATION_DAYS = 100;
/** Больше рабочих дней за 12 месяцев не бывает даже при шестидневке (2026 год — 299). */
export const MAX_PERIOD_DAYS = 305;
/** Больше ста миллиардов — почти наверняка лишние нули. */
export const MAX_PAY = 100_000_000_000;

/** Зарплата в месяц: months — сколько месяцев отработано до отпуска (12 — год и больше). */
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

export interface VacationInput {
  basis: MonthBasis | TotalBasis;
  days: number;
  /** Дата начала 'YYYY-MM-DD' или null: тогда рабочие дни берутся в среднем за год. */
  start: string | null;
  week: Week;
  resident: boolean;
  deduction: boolean;
}

export interface VacationResult {
  /** Заработок за расчётный период с учётом повышения */
  earned: number;
  /** Сколько к нему добавил коэффициент повышения */
  raisedBy: number;
  /** Рабочие дни расчётного периода */
  baseDays: number;
  /** Первый и последний месяц расчётного периода, если известна дата */
  baseMonths: [number, number] | null;
  daily: number;
  period: VacationPeriod | null;
  paidDays: number;
  gross: number;
  opv: number;
  vosms: number;
  deduction: number;
  taxable: number;
  ipn: number;
  withheld: number;
  net: number;
}

/** Дата, для которой есть производственный календарь. */
export function isKnownStart(start: string): boolean {
  const date = parseIsoDate(start);
  return !!date && (CALENDAR_YEARS as readonly number[]).includes(date.getFullYear());
}

const startMonth = (start: string) => monthIndex(Number(start.slice(0, 4)), Number(start.slice(5, 7)));

/** Рабочие дни расчётного периода: months месяцев перед месяцем отпуска; без даты — средние по прошлому году. */
export function periodWorkDays(start: string | null, months: number, week: Week): number {
  const event = start ? startMonth(start) : monthIndex(BUDGET_YEAR, 1);
  const count = start ? months : PERIOD.work;
  const days = Array.from({ length: count }, (_, i) => norm(event - 1 - i, week).days).reduce((a, b) => a + b, 0);
  return (days * months) / count;
}

function earnings(basis: MonthBasis | TotalBasis): { earned: number; raisedBy: number } {
  if (basis.kind === 'total') {
    const { before = 0, from = 0, to = 0 } = basis.raise ?? {};
    const raisedBy = from > 0 && to > from ? Math.min(before, basis.sum) * (to / from - 1) : 0;
    return { earned: basis.sum + raisedBy, raisedBy };
  }
  const { pay, months, earlier } = basis;
  const old = earlier && earlier.pay > 0 ? Math.min(earlier.months, months) : 0;
  const paid = pay * (months - old) + (earlier?.pay ?? 0) * old;
  // Коэффициент — новый оклад ÷ старый, поэтому каждый прежний месяц становится равен нынешнему.
  const raisedBy = earlier?.raised && pay > earlier.pay ? (pay - earlier.pay) * old : 0;
  return { earned: paid + raisedBy, raisedBy };
}

export function vacationPay({ basis, days, start, week, resident, deduction: wantsDeduction }: VacationInput): VacationResult | null {
  const { earned, raisedBy } = earnings(basis);
  const months = basis.kind === 'month' ? basis.months : PERIOD.work;
  const baseDays = basis.kind === 'total' ? basis.days : periodWorkDays(start, months, week);
  if (!(earned > 0) || !(baseDays > 0) || !(days >= 1)) return null;

  const period = start ? vacationPeriod(start, days, week) : null;
  const paidDays = period ? period.paid : workingDaysForPeriod(days, week);
  const daily = earned / baseDays;
  const pay = daily * paidDays;

  const year = start ? Number(start.slice(0, 4)) : BUDGET_YEAR;
  const opvExact = Math.min(pay, OPV_CAP_MZP * MZP_BY_YEAR[year]) * OPV_RATE;
  const vosmsExact = Math.min(pay, VOSMS_CAP_MZP * MZP_BY_YEAR[year]) * VOSMS_RATE;
  const afterDues = pay - opvExact - vosmsExact;
  const deductionExact = resident && wantsDeduction ? Math.min(DEDUCTION_MRP * MRP_BY_YEAR[year], afterDues) : 0;
  const taxableExact = resident ? afterDues - deductionExact : pay;

  // Половина тенге округляется вверх: 30 010,5 в двоичной дроби — 30 010,4999… и без поправки терял бы тенге.
  const round = (n: number) => Math.round(n + pay * 1e-14);
  // Итоги складываются из округлённых строк: иначе «удержано» расходилось с суммой строк на тенге.
  const gross = round(pay);
  const opv = round(opvExact);
  const vosms = round(vosmsExact);
  const ipn = round(taxableExact * IPN_RATE);
  const withheld = opv + vosms + ipn;
  const event = start ? startMonth(start) : 0;
  return {
    earned, raisedBy, baseDays,
    baseMonths: start ? [event - months, event - 1] : null,
    daily, period, paidDays, gross, opv, vosms,
    deduction: round(deductionExact),
    taxable: round(taxableExact),
    ipn, withheld, net: gross - withheld,
  };
}
