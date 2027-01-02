import { BUDGET_YEAR, MRP_BY_YEAR, MZP_BY_YEAR } from '../data/budgetConstants';
import { monthIndex, norm, type Week } from '../data/averageEarnings';
import { averageDay, type AverageDay, type PayBasis } from './averageDay';
import { DEDUCTION_MRP, IPN_RATE, OPV_CAP_MZP, OPV_RATE, VOSMS_CAP_MZP, VOSMS_RATE } from './vacationPay';
import { countWorkingDays, parseIsoDate, toIsoDateLocal } from './workingTime';

/**
 * Больничный: общий расчёт калькулятора и разбора на странице.
 *
 * Прочитано 02.01.2027 на old.adilet.zan.kz:
 * — ТК РК ст. 133 п. 4-1: средний дневной заработок × рабочие дни болезни; за один месяц — не больше 25 МРП того года,
 *   на который приходится месяц; без предела — трудовое увечье, профзаболевание, ветераны боевых действий;
 * — Единые правила № 908: п. 7 (баланс пяти- или шестидневки), п. 7-2 (сменный график — пропущенные часы).
 * Вычет 30 МРП даётся раз в месяц на весь доход: в месяце, где были и работа, и болезнь, его забирает зарплата,
 * поэтому сам он учтён только за месяцы, целиком проведённые на больничном (НК ст. 403).
 *
 * ⚠️ Rollover: DEFAULT_FIRST / DEFAULT_LAST — семь календарных и пять рабочих дней в январе текущего года.
 */
export const SICK_LIMIT_MRP = 25;
export const DEFAULT_FIRST = '2027-01-11';
export const DEFAULT_LAST = '2027-01-17';
/** Сколько рабочих дней можно ввести числом, без дат. */
export const MAX_SICK_WORK_DAYS = 260;
const MAX_CALENDAR_DAYS = 366;
const DAY = 86_400_000;

export interface SickInput {
  basis: PayBasis;
  /** Первый и последний день болезни 'YYYY-MM-DD'; null — известно только число рабочих дней. */
  period: { first: string; last: string } | null;
  workDays: number;
  week: Week;
  /** Предел 25 МРП за месяц: true — обычная болезнь, false — трудовое увечье и профзаболевание. */
  limited: boolean;
  /** Применить вычет 30 МРП и за месяцы, в которых была работа. */
  deduction: boolean;
}

export interface SickMonth {
  year: number;
  /** 1–12 */
  month: number;
  days: number;
  limit: number;
  amount: number;
  /** Сработал предел */
  cut: boolean;
}

export interface SickResult extends AverageDay {
  /** Оплачиваемые рабочие дни */
  paidDays: number;
  /** Дни по месяцам; без дат — пусто */
  months: SickMonth[];
  /** Сколько вышло бы без предела */
  uncapped: number;
  /** Предел за все затронутые месяцы */
  limit: number;
  /** На сколько месяцев он взят */
  limitMonths: number;
  cut: boolean;
  gross: number;
  opv: number;
  vosms: number;
  deduction: number;
  taxable: number;
  ipn: number;
  withheld: number;
  net: number;
}

/** Года ещё нет в законе о бюджете (2028) — берём последний известный. */
const mrpOf = (year: number) => MRP_BY_YEAR[year] ?? MRP_BY_YEAR[BUDGET_YEAR];
const mzpOf = (year: number) => MZP_BY_YEAR[year] ?? MZP_BY_YEAR[BUDGET_YEAR];
export const sickLimit = (year: number) => SICK_LIMIT_MRP * mrpOf(year);

/** Дата плюс несколько календарных дней. */
export function addDays(date: string, days: number): string {
  const d = parseIsoDate(date)!;
  d.setDate(d.getDate() + days);
  return toIsoDateLocal(d);
}

/** Календарных дней с first по last включительно. */
export const calendarDays = (first: string, last: string) => (Date.parse(last) - Date.parse(first)) / DAY + 1;

/** Что не так с последним днём: раньше первого или дальше года. */
export function lastDayError(first: string, last: string): 'order' | 'long' | null {
  const days = calendarDays(first, last);
  return days < 1 ? 'order' : days > MAX_CALENDAR_DAYS ? 'long' : null;
}

/** Наибольшее число рабочих дней в одном месяце года. */
const longestMonth = (week: Week) => Math.max(...Array.from({ length: 12 }, (_, m) => norm(monthIndex(BUDGET_YEAR, m + 1), week).days));

/** Часть больничного: один месяц, а без дат — весь срок сразу. */
interface Part { year: number; month: number; days: number; months: number; fullMonths: number }

function splitByMonth(first: string, last: string, week: Week): Part[] {
  const end = parseIsoDate(last)!;
  const parts: Part[] = [];
  for (let from = parseIsoDate(first)!; from <= end;) {
    const next = new Date(from.getFullYear(), from.getMonth() + 1, 1);
    const monthEnd = new Date(from.getFullYear(), from.getMonth() + 1, 0);
    const days = countWorkingDays(from, monthEnd < end ? monthEnd : end, week);
    const year = from.getFullYear();
    const month = from.getMonth() + 1;
    parts.push({ year, month, days, months: 1, fullMonths: days > 0 && days >= norm(monthIndex(year, month), week).days ? 1 : 0 });
    from = next;
  }
  return parts;
}

/** Округляет части до целых так, чтобы они сложились ровно в total: недостающие тенге получают самые большие дробные части. */
function shareOut(total: number, parts: number[], tiny: number): number[] {
  const out = parts.map((p) => Math.floor(p + tiny));
  const order = parts.map((p, i) => ({ i, rest: p - out[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  const left = total - out.reduce((a, b) => a + b, 0);
  for (const { i } of order.slice(0, Math.max(0, left))) out[i] += 1;
  return out;
}

const total = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function sickPay({ basis, period, workDays, week, limited, deduction: always }: SickInput): SickResult | null {
  const average = averageDay(basis, period?.first ?? null, week);
  if (!average || (!period && !(workDays >= 1))) return null;
  const { daily } = average;

  const parts = period ? splitByMonth(period.first, period.last, week).filter((p) => p.days > 0) : [{
    year: BUDGET_YEAR, month: 0, days: workDays,
    months: Math.ceil(workDays / longestMonth(week)),
    fullMonths: Math.floor(workDays / (total(Array.from({ length: 12 }, (_, m) => norm(monthIndex(BUDGET_YEAR, m + 1), week).days)) / 12)),
  }];
  const amounts = parts.map((p) => {
    const full = daily * p.days;
    return limited ? Math.min(full, sickLimit(p.year) * p.months) : full;
  });
  const dues = (rate: number, cap: number) => total(parts.map((p, i) => Math.min(amounts[i], cap * mzpOf(p.year) * p.months) * rate));
  const opvExact = dues(OPV_RATE, OPV_CAP_MZP);
  const vosmsExact = dues(VOSMS_RATE, VOSMS_CAP_MZP);

  // ИПН — по каждому календарному году: вычет одного года на другой не переходит.
  let deductionExact = 0;
  let taxableExact = 0;
  for (const year of new Set(parts.map((p) => p.year))) {
    const own = parts.map((p, i) => ({ ...p, amount: amounts[i] })).filter((p) => p.year === year);
    const base = total(own.map((p) => p.amount
      - Math.min(p.amount, OPV_CAP_MZP * mzpOf(year) * p.months) * OPV_RATE
      - Math.min(p.amount, VOSMS_CAP_MZP * mzpOf(year) * p.months) * VOSMS_RATE));
    const used = Math.min(base, DEDUCTION_MRP * mrpOf(year) * total(own.map((p) => (always ? p.months : p.fullMonths))));
    deductionExact += used;
    taxableExact += base - used;
  }
  const ipnExact = taxableExact * IPN_RATE;

  const grossExact = total(amounts);
  // Половина тенге округляется вверх: в двоичной дроби она бывает на волосок меньше половины.
  const tiny = Math.max(grossExact, daily * total(parts.map((p) => p.days))) * 1e-14;
  const round = (n: number) => Math.round(n + tiny);
  const gross = round(grossExact);
  const net = round(grossExact - opvExact - vosmsExact - ipnExact);
  const withheld = gross - net;
  const [opv, vosms, ipn] = shareOut(withheld, [opvExact, vosmsExact, ipnExact], tiny);
  const byMonth = shareOut(gross, amounts, tiny);
  const paidDays = total(parts.map((p) => p.days));
  const cutOf = (p: Part) => limited && round(daily * p.days) > sickLimit(p.year) * p.months;

  return {
    ...average, paidDays,
    months: period ? parts.map((p, i) => ({ year: p.year, month: p.month, days: p.days, limit: sickLimit(p.year), amount: byMonth[i], cut: cutOf(p) })) : [],
    uncapped: round(daily * paidDays),
    limit: total(parts.map((p) => sickLimit(p.year) * p.months)),
    limitMonths: total(parts.map((p) => p.months)),
    cut: parts.some(cutOf),
    gross, opv, vosms,
    deduction: round(deductionExact),
    taxable: round(taxableExact),
    ipn, withheld, net,
  };
}
