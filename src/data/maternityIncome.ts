import { mzpOf, monthIndex, socialBase, SO_CAP_MZP } from './averageEarnings';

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

/**
 * event — месяц, в котором возникло право; paid — за сколько месяцев из period были отчисления.
 * Пропуски ставим так: до leave последних месяцев — отпуск перед родами, остальные — в начале периода.
 */
export function averageBase(salary: number, event: number, period: number, paid: number, leave = 0): number {
  const gap = Math.min(leave, period - paid);
  let sum = 0;
  for (let i = gap; i < gap + paid; i += 1) sum += socialBase(salary, event - 1 - i);
  return sum / period;
}

/** Предел дохода в первом и последнем месяце периода: разные, если в период попали 2026 и 2027 годы */
export const capsOf = (event: number, period: number): [number, number] =>
  [SO_CAP_MZP * mzpOf(event - period), SO_CAP_MZP * mzpOf(event - 1)];
