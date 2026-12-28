import { isSixDayHolidayIso, isWorkingDay } from '../utils/workingTime';

/**
 * Средний заработок: общий расчёт калькулятора и разбора.
 *
 * Прочитано 27.12.2026 на old.adilet.zan.kz:
 * — Единые правила исчисления средней заработной платы (приказ № 908, V1500012533, ред. 28.05.2026):
 *   п. 2 пп. 2 (12 месяцев), п. 4, 6–9, 12, 13 (коэффициент повышения), 14 (премии), 15 и приложение;
 * — ТК РК (K1500000414) ст. 112, 114, 131, 133 п. 4-1;
 * — Соцкодекс (K2300000224) ст. 78 п. 2 (декретные ÷ 12), 85 п. 1 (уход ÷ 24), 118 п. 3 (безработица ÷ 24),
 *   245 п. 1 (доход минус ОПВ, от 1 до 7 МЗП в месяц);
 * — Методические рекомендации Минтруда к Единым правилам от 25.02.2016 (gov.kz): в примерах годовую премию
 *   берут по 1/12 за каждый месяц, ВКЛЮЧАЯ месяц выплаты. По букве п. 14 — «предшествующий месяцу выплаты».
 * Рабочие дни 2025 года — баланс рабочего времени (246 дней, 1 968 ч; шестидневка 298 дней, 1 990 ч).
 *
 * При смене года: добавить MZP_BY_YEAR, MRP_BY_YEAR и сдвинуть LAST_EVENT, когда появится календарь.
 */

export type Week = 5 | 6;
export type SocialPurpose = 'unemployment' | 'maternity' | 'childcare';
export type Purpose = 'work' | SocialPurpose | 'any';
export const PURPOSES: Purpose[] = ['work', 'unemployment', 'maternity', 'childcare', 'any'];
/** За сколько месяцев берут доход */
export const PERIOD: Record<Exclude<Purpose, 'any'>, number> = { work: 12, unemployment: 24, maternity: 12, childcare: 24 };

/** Месяц числом: год × 12 + номер месяца с нуля */
export const monthIndex = (year: number, month: number) => year * 12 + month - 1;
export const yearOf = (index: number) => Math.floor(index / 12);
export const monthOf = (index: number) => index % 12;
/** Месяцы события, для которых известен календарь всех 12 месяцев до него */
export const FIRST_EVENT = monthIndex(2026, 1);
export const LAST_EVENT = monthIndex(2027, 12);
export const DEFAULT_EVENT = monthIndex(2027, 1);

const MZP_BY_YEAR: Record<number, number> = { 2024: 85000, 2025: 85000, 2026: 85000, 2027: 110000 };
const MRP_BY_YEAR: Record<number, number> = { 2026: 4325, 2027: 4693 };
export const mzpOf = (index: number) => MZP_BY_YEAR[yearOf(index)] ?? MZP_BY_YEAR[2027];
export const mrpOf = (index: number) => MRP_BY_YEAR[yearOf(index)] ?? MRP_BY_YEAR[2027];

const DAYS5_2025 = [20, 20, 17, 22, 19, 20, 22, 21, 21, 22, 20, 22];
const DAYS6_2025 = [24, 24, 22, 26, 24, 24, 26, 25, 26, 26, 25, 26];
const HOURS6_2025 = [160, 160, 148, 174, 158, 160, 174, 167, 174, 176, 165, 174];

export interface Norm { days: number; hours: number }

/** Рабочие дни и часы месяца при 40-часовой неделе: пятидневка по 8 ч, шестидневка — 7 ч и 5 ч в субботу */
export function norm(index: number, week: Week): Norm {
  const year = yearOf(index);
  const month = monthOf(index);
  if (year === 2025) return week === 5 ? { days: DAYS5_2025[month], hours: DAYS5_2025[month] * 8 } : { days: DAYS6_2025[month], hours: HOURS6_2025[month] };
  let days = 0;
  let hours = 0;
  const last = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= last; d += 1) {
    const date = new Date(year, month, d);
    if (week === 5) {
      if (isWorkingDay(date)) { days += 1; hours += 8; }
    } else if (date.getDay() !== 0 && !isSixDayHolidayIso(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)) {
      days += 1;
      hours += date.getDay() === 6 ? 5 : 7;
    }
  }
  return { days, hours };
}

/** Первая строка — последняя зарплата, дальше — прежние. months: null — весь остаток периода */
export interface PayRow { pay: number; months: number | null }

/** Сколько месяцев приходится на каждую строку */
export function rowMonths(rows: PayRow[], period: number): number[] {
  const fixed = rows.reduce((s, r) => s + (r.months ?? 0), 0);
  let left = period;
  return rows.map((r) => {
    const m = Math.min(left, r.months ?? Math.max(0, period - fixed));
    left -= m;
    return m;
  });
}

/** Зарплата по месяцам, от последнего месяца периода назад */
export const monthlyPay = (rows: PayRow[], period: number): number[] =>
  rowMonths(rows, period).flatMap((m, i) => Array<number>(m).fill(rows[i].pay));

export interface WorkInput {
  rows: PayRow[];
  event: number;
  week: Week;
  /** Разница в зарплате — из-за повышения оклада: старые месяцы пересчитывают (п. 13) */
  raised: boolean;
  bonus: number;
  /** Месяц выплаты годовой премии */
  bonusMonth: number;
  /** Квартальные и другие постоянные премии за период, всей суммой */
  other: number;
}

/** Сколько двенадцатых годовой премии попадает в расчёт: 12 месяцев по месяц выплаты, общие с расчётным периодом */
export const bonusTwelfths = (months: number[], bonusMonth: number) =>
  months.filter((m) => m <= bonusMonth && m > bonusMonth - 12).length;

/** Средний дневной и часовой заработок по Единым правилам (п. 8, 9, 13, 14) */
export function workAverage({ rows, event, week, raised, bonus, bonusMonth, other }: WorkInput) {
  const pays = monthlyPay(rows, PERIOD.work);
  // Месяц без зарплаты — неотработанное время: из периода уходят и дни (п. 9)
  const worked = pays.map((pay, i) => ({ pay, month: event - 1 - i })).filter((x) => x.pay > 0);
  const months = worked.map((x) => x.month);
  const paid = worked.reduce((s, x) => s + x.pay, 0);
  const salary = raised && worked.length ? worked[0].pay * worked.length : paid;
  const n = months.map((m) => norm(m, week)).reduce((s, x) => ({ days: s.days + x.days, hours: s.hours + x.hours }), { days: 0, hours: 0 });
  const twelfths = bonus > 0 ? bonusTwelfths(months, bonusMonth) : 0;
  const bonusPart = (bonus / 12) * twelfths;
  const total = worked.length ? salary + bonusPart + other : 0;
  return {
    months, paid, salary, twelfths, bonusPart, total, days: n.days, hours: n.hours,
    daily: n.days ? total / n.days : 0,
    hourly: n.hours ? total / n.hours : 0,
    monthly: months.length ? total / months.length : 0,
  };
}

export const OPV = 0.1;
export const SO_CAP_MZP = 7;

/** Доход месяца, с которого платят соцотчисления: минус ОПВ, не меньше 1 и не больше 7 МЗП (Соцкодекс, ст. 245 п. 1) */
export const socialBase = (pay: number, month: number) =>
  pay > 0 ? Math.min(Math.max(pay * (1 - OPV), mzpOf(month)), SO_CAP_MZP * mzpOf(month)) : 0;

/** Средний месячный доход для выплат Соцфонда: месяцы без отчислений тоже в знаменателе */
export function socialAverage(rows: PayRow[], event: number, period: number) {
  const pays = monthlyPay(rows, period);
  const bases = pays.map((pay, i) => socialBase(pay, event - 1 - i));
  const base = bases.reduce((s, x) => s + x, 0);
  return {
    paid: pays.reduce((s, x) => s + x, 0),
    base,
    months: pays.filter((x) => x > 0).length,
    capped: pays.some((pay, i) => pay * (1 - OPV) > SO_CAP_MZP * mzpOf(event - 1 - i)),
    average: base / period,
  };
}

/** Доли среднего дохода: безработица при стаже 5 лет, обычные роды (126 дней ÷ 30), уход до 1,5 лет */
export const SOCIAL_SHARE: Record<SocialPurpose, number> = { unemployment: 0.45, maternity: 4.2, childcare: 0.4 };
/** Уход: не меньше 5,76 МРП на руки на первого ребёнка; МРП семейных пособий и в 2027 году — 4 325 ₸ */
export const CHILDCARE_MIN = 5.76 * 4325;
/** Выплата на руки, после ОПВ 10% */
export const socialNet = (average: number, purpose: SocialPurpose) => {
  const net = average * SOCIAL_SHARE[purpose] * (1 - OPV);
  return purpose === 'childcare' ? Math.max(net, CHILDCARE_MIN) : net;
};

/** Больничный: не больше 25 МРП за месяц (ТК, ст. 133 п. 4-1) */
export const SICK_LIMIT_MRP = 25;

/** Пример, с которым открывается страница */
export const SAMPLE_PAY = 300000;
export const SAMPLE_DAYS = 10;

/**
 * Средняя зарплата по стране — не то же, что средний заработок работника, но её ищут теми же словами.
 * Бюро национальной статистики, III квартал 2026 года, выпуск от 09.12.2026 (сверено 27.12.2026 с графиком
 * и таблицей PDF). Следующий выпуск — 10.02.2027: поменять квартал, суммы, области и FAQ (q10).
 * От этой же суммы считают алименты с безработного: таблица в guides/alimony.ts берёт её отсюда, а FAQ алиментов (a6)
 * и QuickAnswer 'alimony' набраны руками — поправить вместе.
 */
export const WAGE_STATS = {
  average: 463834,
  median: 332259,
  period: { ru: 'III квартал 2026 года', kk: '2026 жылғы III тоқсан' },
  url: { ru: 'https://stat.gov.kz/ru/industries/labor-and-income/stat-wags/publications/522881/', kk: 'https://stat.gov.kz/industries/labor-and-income/stat-wags/publications/522893/' },
  regions: [
    ['Мангистауская', 'Маңғыстау', 645840], ['Атырауская', 'Атырау', 645832], ['город Астана', 'Астана қаласы', 605243],
    ['Улытау', 'Ұлытау', 586596], ['город Алматы', 'Алматы қаласы', 578275], ['Павлодарская', 'Павлодар', 446679],
    ['Актюбинская', 'Ақтөбе', 442010], ['Карагандинская', 'Қарағанды', 440057], ['Восточно-Казахстанская', 'Шығыс Қазақстан', 436375],
    ['Абай', 'Абай', 408840], ['Костанайская', 'Қостанай', 405499], ['Акмолинская', 'Ақмола', 397288],
    ['Западно-Казахстанская', 'Батыс Қазақстан', 395138], ['Кызылординская', 'Қызылорда', 389165], ['Алматинская', 'Алматы облысы', 369061],
    ['город Шымкент', 'Шымкент қаласы', 365455], ['Северо-Казахстанская', 'Солтүстік Қазақстан', 351992], ['Жетісу', 'Жетісу', 342137],
    ['Туркестанская', 'Түркістан', 332651], ['Жамбылская', 'Жамбыл', 325282],
  ] as [string, string, number][],
};
