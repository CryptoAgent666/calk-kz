import { BUDGET_YEAR, MRP_BY_YEAR, MZP_BY_YEAR } from '../data/budgetConstants';
import type { Week } from '../data/averageEarnings';
import { averageDay, type AverageDay, type PayBasis } from './averageDay';
import { vacationPeriod, workingDaysForPeriod, type VacationPeriod } from './workingTime';

/**
 * Отпускные: общий расчёт калькулятора и разбора на странице.
 *
 * Средний дневной заработок — utils/averageDay.ts (Единые правила, приказ № 908).
 * ТК РК ст. 84 п. 5, 88, 90 п. 1, 92 — прочитано 02.01.2027 на old.adilet.zan.kz.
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

export interface VacationInput {
  basis: PayBasis;
  days: number;
  /** Дата начала 'YYYY-MM-DD' или null: тогда рабочие дни берутся в среднем за год. */
  start: string | null;
  week: Week;
  resident: boolean;
  deduction: boolean;
}

export interface VacationResult extends AverageDay {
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

export function vacationPay({ basis, days, start, week, resident, deduction: wantsDeduction }: VacationInput): VacationResult | null {
  const average = averageDay(basis, start, week);
  if (!average || !(days >= 1)) return null;

  const period = start ? vacationPeriod(start, days, week) : null;
  const paidDays = period ? period.paid : workingDaysForPeriod(days, week);
  const pay = average.daily * paidDays;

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
  return {
    ...average, period, paidDays, gross, opv, vosms,
    deduction: round(deductionExact),
    taxable: round(taxableExact),
    ipn, withheld, net: gross - withheld,
  };
}
