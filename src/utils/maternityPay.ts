import { BENEFIT_MRP } from '../data/budgetConstants';
import { OPV } from '../data/averageEarnings';
import { incomeAverage, leaveBeforeBirth, type IncomeAverage } from '../data/maternityIncome';

/**
 * Декретные, уход до 1,5 лет и пособие на рождение. Прочитано 02.01.2027.
 *
 * Из ГФСС тем, за кого платили соцотчисления (Социальный кодекс):
 * — беременность и роды: средний доход за 12 месяцев × коэффициент дней (ст. 78 п. 1–2); коэффициент — дни
 *   листа ÷ 30 с округлением до одного знака (Правила № 248, п. 47);
 * — уход: средний доход за 24 месяца × 0,40, не меньше пособия из ст. 82 с ОПВ сверху (ст. 85); на каждого
 *   ребёнка своя (ст. 84 п. 1). Если за 24 месяца отчислений не было — пособие из бюджета (Правила № 248, п. 51).
 * Из обеих удерживают только ОПВ 10% (ст. 76).
 *
 * Из бюджета: пособие на рождение (ст. 80) и по уходу тем, кто не в системе соцстрахования (ст. 82). С 01.01.2027
 * их не дают семьям с уровнем благополучия A и B (постановление Правительства № 870, прил. 2 п. 2).
 * МРП этих пособий — BENEFIT_MRP: ст. 11 закона о бюджете № 14-I, а не общий МРП из ст. 8.
 */

/** Кесарево (O82.0–O82.9) — в перечне осложнённых родов: прил. 4 к правилам выдачи листов, приказ № ҚР ДСМ-198/2020 */
export const BIRTHS = ['normal', 'complicated', 'twins', 'triplets'] as const;
export type Birth = (typeof BIRTHS)[number];

export const CARE_RATE = 0.4;
export const CARE_MONTHS = 18;
/** МРП по номеру ребёнка: 1-й, 2-й, 3-й, 4-й и следующие */
export const BIRTH_MRP = [38, 38, 38, 63];
export const CARE_MRP = [5.76, 6.81, 7.85, 8.9];

export const babiesOf = (birth: Birth) => (birth === 'twins' ? 2 : birth === 'triplets' ? 3 : 1);

/** Дней отпуска: ТК ст. 99 п. 2. zone — зона ядерных испытаний */
export function leaveDays(birth: Birth, zone: boolean): number {
  if (birth === 'normal') return zone ? 170 : 126;
  return zone ? 184 : 140;
}
export const dayCoefficient = (days: number) => Math.round(days / 3) / 10;

/** Сколько из 24 месяцев перед месяцем родов могли платить отчисления, если из 12 месяцев перед декретом их платили months12 */
export const careMonthsRange = (months12: number): [number, number] => [months12, months12 + 12];
/** Обычный случай: работала без перерывов, а за месяцы отпуска перед родами отчислений нет */
export const usualCareMonths = (months12: number, zone: boolean) => (months12 === 12 ? 24 - leaveBeforeBirth(zone) : months12);

/** Дроби вроде 0,9 неточны в двоичном виде: половину тенге округляем вверх наверняка. */
const round = (n: number) => Math.round(n + 1e-6);

export interface Work {
  /** Зарплата в месяц до удержаний */
  salary: number;
  /** Прежняя зарплата; current — сколько последних месяцев перед декретом платят нынешнюю */
  earlier?: { salary: number; current: number };
  /** За сколько из 12 месяцев перед декретом и из 24 перед месяцем родов платили соцотчисления */
  months12: number;
  months24: number;
}

export interface MaternityInput {
  /** null — соцотчислений не было */
  work: Work | null;
  /** Месяц начала отпуска (monthIndex) */
  start: number;
  birth: Birth;
  zone: boolean;
  /** Какой по счёту ребёнок; при двойне — номер первого из детей, 4 — четвёртый и дальше */
  child: number;
  /** Уровень благополучия семьи A или B */
  highLevel: boolean;
}

interface Payment { gross: number; opv: number; net: number }

export interface MaternityResult {
  days: number;
  coefficient: number;
  birthMonth: number;
  /** Выплата по беременности и родам; extra — сколько в ней за 14 дней сверх обычных родов */
  maternity: (Payment & IncomeAverage & { extra: number }) | null;
  /** Уход в месяц на всех детей; fund — из ГФСС, иначе пособие из бюджета; floor — сработал минимум */
  care: Payment & { fund: IncomeAverage | null; floor: boolean; mrp: number };
  birth: { mrp: number; amount: number };
  /** Две разовые суммы и 18 месяцев ухода, на руки */
  total: number;
}

const payment = (gross: number): Payment => {
  const whole = round(gross);
  const net = round(gross * (1 - OPV));
  return { gross: whole, opv: whole - net, net };
};

/** null — зарплату ещё не ввели */
export function maternityPay({ work, start, birth, zone, child, highLevel }: MaternityInput): MaternityResult | null {
  if (work && !(work.salary > 0)) return null;
  const days = leaveDays(birth, zone);
  const coefficient = dayCoefficient(days);
  const birthMonth = start + leaveBeforeBirth(zone);
  const children = Array.from({ length: babiesOf(birth) }, (_, i) => Math.min(child + i, 4) - 1);
  const sumMrp = (rates: number[]) => round(children.reduce((sum, n) => sum + rates[n], 0) * 100) / 100;

  let maternity: MaternityResult['maternity'] = null;
  let fund: IncomeAverage | null = null;
  if (work) {
    const { salary, earlier } = work;
    const payOf = (month: number) => (earlier && earlier.salary > 0 && month < start - earlier.current ? earlier.salary : salary);
    const income = incomeAverage(payOf, start, 12, work.months12);
    const usual = dayCoefficient(leaveDays('normal', zone));
    const paid = payment(income.average * coefficient);
    maternity = { ...paid, ...income, extra: paid.net - payment(income.average * usual).net };
    if (work.months24 > 0) fund = incomeAverage(payOf, birthMonth, 24, work.months24, leaveBeforeBirth(zone));
  }

  const careMrp = sumMrp(CARE_MRP);
  let care: MaternityResult['care'];
  if (fund) {
    const { average } = fund;
    const each = children.map((n) => {
      const least = (CARE_MRP[n] * BENEFIT_MRP) / (1 - OPV);
      return { ...payment(Math.max(average * CARE_RATE, least)), floor: average * CARE_RATE < least };
    });
    const add = (key: keyof Payment) => each.reduce((sum, x) => sum + x[key], 0);
    care = { gross: add('gross'), opv: add('opv'), net: add('net'), fund, floor: each.some((x) => x.floor), mrp: careMrp };
  } else {
    const amount = highLevel ? 0 : round(careMrp * BENEFIT_MRP);
    care = { gross: amount, opv: 0, net: amount, fund: null, floor: false, mrp: careMrp };
  }

  const birthMrp = sumMrp(BIRTH_MRP);
  const amount = highLevel ? 0 : birthMrp * BENEFIT_MRP;
  return {
    days, coefficient, birthMonth, maternity, care, birth: { mrp: birthMrp, amount },
    total: (maternity?.net ?? 0) + care.net * CARE_MONTHS + amount,
  };
}
