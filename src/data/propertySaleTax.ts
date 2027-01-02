/**
 * Налог с продажи имущества физлица: сроки владения, шкала, даты.
 * Общий расчёт калькулятора и разбора «на цифрах».
 *
 * Налоговый кодекс K2500000214, прочитано 26.12.2026:
 * - ст. 382 п. 5–6 и переходные ст. 841–843 (до 01.01.2028): когда дохода нет;
 * - ст. 383–384, 391: доход = цена продажи − первоначальная стоимость;
 * - ст. 363 пп. 1: 10% до 8 500 МРП за год, 15% с превышения (МРП на 1 января года);
 * - ст. 411 п. 1, 412 п. 3: если зарплата вместе с приростом больше 8 500 МРП, их складывают,
 *   вычитают вычеты и засчитывают налог, удержанный работодателем;
 * - ст. 403 (базовый вычет 360 МРП в год), ст. 404 (882 и 5 000 МРП), ст. 409 п. 2;
 * - ст. 418–419, 64 п. 2: декларация до 15 сентября, оплата ещё 10 календарных дней, выходной переносит срок.
 *
 * Смена года: числа по умолчанию — DEAL, МРП и МЗП — BUDGET (2026 и 2027 уже внесены).
 */

/** home — жильё, дача, гараж, паркинг, кладовка; assignment — уступка права по ДДУ до сдачи дома. */
export type SaleKind = 'home' | 'land' | 'car' | 'commercial' | 'assignment';

/** Пример по умолчанию: калькулятор, разбор, быстрый ответ. */
export const DEAL = {
  sale: 25_000_000,
  purchase: 20_000_000,
  registered: '2026-03-10',
  sold: '2027-02-15',
} as const;

const BUDGET: Record<number, { mrp: number; mzp: number }> = {
  2026: { mrp: 4325, mzp: 85000 },
  2027: { mrp: 4693, mzp: 110000 },
};
/** МРП и МЗП года продажи; для лет без принятого бюджета — последние известные. */
export const budgetOf = (year: number) => BUDGET[Math.min(2027, Math.max(2026, year))];

export const RATE = 0.1;
export const RATE_HIGH = 0.15;
export const LIMIT_MRP = 8500;
export const BASE_DEDUCTION_MRP = 360;

/** С этой даты действуют новые сроки (2 года, 3 года от ДДУ). */
const NEW_RULES = '2026-01-01';
/** До этой даты действуют переходные ст. 841–843. */
const TRANSITION_END = '2028-01-01';

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);
/** Год — от 1900 до 2199: недописанный «0202» и 9999 считаем незаполненной датой. */
export const isDate = (date: string) => /^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(utc(date));

/** День после годовщины: с запасом в один день. 29 февраля → последний день февраля. */
function dayAfterAnniversary(date: string, years: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y + years, m, 0)).getUTCDate();
  return iso(Date.UTC(y + years, m - 1, Math.min(d, last)) + DAY);
}

export interface FreeFrom {
  /** С этой даты продажа не облагается */
  date: string;
  /** Сколько лет нужно выждать */
  years: number;
  /** От чего считаем: регистрация права или договор с застройщиком */
  basis: 'registration' | 'contract';
}

/** Срок по одному основанию: переходный до 2028 года, потом — общий. */
function term(start: string, sold: string, basis: FreeFrom['basis'], before: number, after: number): FreeFrom {
  if (start < NEW_RULES && before !== after) {
    const date = dayAfterAnniversary(start, before);
    if (date < TRANSITION_END && sold < TRANSITION_END) return { date, years: before, basis };
  }
  return { date: dayAfterAnniversary(start, after), years: after, basis };
}

/**
 * С какой даты продажа не облагается налогом. null — облагается всегда (коммерческая, прочая земля)
 * или дат не хватает. Для жилья от застройщика хватает одного из двух сроков — берём ближайший.
 */
export function freeFrom(kind: SaleKind, registered: string, contract: string, sold: string): FreeFrom | null {
  const byRight = isDate(registered) ? registered : '';
  const byContract = isDate(contract) ? contract : '';
  if (kind === 'commercial') return null;
  if (kind === 'car') return byRight ? term(byRight, sold, 'registration', 1, 1) : null;
  if (kind === 'land') return byRight ? term(byRight, sold, 'registration', 1, 2) : null;
  if (kind === 'assignment') return byContract ? term(byContract, sold, 'contract', 2, 3) : null;
  const options = [
    ...(byRight ? [term(byRight, sold, 'registration', 1, 2)] : []),
    ...(byContract ? [term(byContract, sold, 'contract', 2, 3)] : []),
  ];
  return options.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0] ?? null;
}

export interface TaxInput {
  /** Прирост: цена продажи − первоначальная стоимость */
  gain: number;
  /** Год продажи: МРП на 1 января */
  year: number;
  /** Зарплата за год до вычетов, ₸ */
  salary?: number;
  /** Базовый вычет 360 МРП работодатель не применял — берём его в декларации */
  ownBase?: boolean;
  /** Социальный вычет, не использованный у работодателя, МРП: 0, 882 или 5 000 */
  socialMrp?: number;
}

export interface TaxResult {
  tax: number;
  /** Вычеты, уменьшившие прирост */
  deduction: number;
  /** Части прироста под 10% и 15% */
  low: number;
  high: number;
}

/** Налог с прироста сверх того, что уже удержал работодатель. */
export function saleTax({ gain, year, salary = 0, ownBase = false, socialMrp = 0 }: TaxInput): TaxResult {
  if (gain <= 0) return { tax: 0, deduction: 0, low: 0, high: 0 };
  const { mrp, mzp } = budgetOf(year);
  const deduction = Math.min(gain, ((ownBase ? BASE_DEDUCTION_MRP : 0) + socialMrp) * mrp);
  const base = gain - deduction;
  // Облагаемая зарплата: минус ОПВ 10% (база до 50 МЗП в месяц), ВОСМС 2% (до 20 МЗП) и базовый вычет.
  const wage = Math.max(0, salary
    - Math.min(salary, 50 * 12 * mzp) * 0.1
    - Math.min(salary, 20 * 12 * mzp) * 0.02
    - (ownBase ? 0 : BASE_DEDUCTION_MRP * mrp));
  const low = Math.min(base, Math.max(0, LIMIT_MRP * mrp - wage));
  const high = base - low;
  return { tax: Math.round(low * RATE + high * RATE_HIGH), deduction, low, high };
}

const weekend = (ms: number) => {
  const day = new Date(ms).getUTCDay();
  return ms + (day === 6 ? 2 : day === 0 ? 1 : 0) * DAY;
};
/** Последний день для декларации 270.00 и для оплаты; выходной сдвигает срок на понедельник. */
export function deadlines(year: number): { declare: string; pay: string } {
  return { declare: iso(weekend(Date.UTC(year + 1, 8, 15))), pay: iso(weekend(Date.UTC(year + 1, 8, 25))) };
}
