import { mzpOf, monthIndex, OPV, socialBase, SO_CAP_MZP } from './averageEarnings';

/**
 * Средний доход для декретных и ухода — по месяцам: минимум 1 МЗП и потолок 7 МЗП действуют на доход
 * КАЖДОГО месяца по МЗП его года (Соцкодекс ст. 245 п. 1), месяцы без отчислений — нулевые, сумма
 * делится на 12 или 24 (ст. 78 п. 2, ст. 85 п. 1). МЗП 2024–2026 годов — 85 000 ₸, 2027 — 110 000 ₸,
 * поэтому у ушедших в декрет в январе 2027 года предел ещё 595 000 ₸, а 770 000 ₸ — только с января 2028.
 */

/** Первый пункт списка — «декабрь 2026 или раньше»: до этого месяца МЗП в расчёте не менялась */
export const START_MONTHS = Array.from({ length: 13 }, (_, i) => monthIndex(2026, 12) + i);
export const DEFAULT_START = monthIndex(2027, 1);

/** Сколько месяцев отпуска проходит до родов: 70 дней — 2 месяца, 91 день (зона ядерных испытаний) — 3 */
export const leaveBeforeBirth = (zone: boolean) => (zone ? 3 : 2);

export interface IncomeAverage {
  average: number;
  /** Хотя бы в одном месяце доход урезан до 7 МЗП */
  cut: boolean;
  /** Хотя бы в одном месяце доход поднят до 1 МЗП */
  raised: boolean;
}

/**
 * event — месяц, в котором возникло право; paid — за сколько месяцев из period были отчисления;
 * payOf — зарплата в этом месяце.
 * Пропуски ставим так: до leave последних месяцев — отпуск перед родами, остальные — в начале периода.
 */
export function incomeAverage(payOf: (month: number) => number, event: number, period: number, paid: number, leave = 0): IncomeAverage {
  const gap = Math.min(leave, period - paid);
  let sum = 0;
  let cut = false;
  let raised = false;
  for (let i = gap; i < gap + paid; i += 1) {
    const month = event - 1 - i;
    const pay = payOf(month);
    const income = pay * (1 - OPV);
    sum += socialBase(pay, month);
    cut ||= income > SO_CAP_MZP * mzpOf(month);
    raised ||= pay > 0 && income < mzpOf(month);
  }
  return { average: sum / period, cut, raised };
}

/** То же при одной зарплате на весь период */
export const averageBase = (salary: number, event: number, period: number, paid: number, leave = 0): number =>
  incomeAverage(() => salary, event, period, paid, leave).average;

/** Предел дохода в первом и последнем месяце периода: разные, если в период попали 2026 и 2027 годы */
export const capsOf = (event: number, period: number): [number, number] =>
  [SO_CAP_MZP * mzpOf(event - period), SO_CAP_MZP * mzpOf(event - 1)];
