import { PM, PM_BY_YEAR } from '../data/budgetConstants';

/**
 * Признаки достатка для уровней социального благополучия A и B.
 *
 * Сам уровень (A–E) посчитать нельзя: новая методика (совместный приказ от 30.09.2026, рег. № 40090)
 * на 02.01.2027 не опубликована, старая (№ 267, баллы) отменена с 01.01.2027 приказом № 462.
 * Известно то, что министр труда назвал на брифинге 16.10.2026: для A или B нужно минимум два признака
 * сразу, и какие это признаки. Пересказ — zanmedia.kz/komu-polozhena-podderzhka/167526 и
 * the-tenge.kz/articles/kak-izmenili-metodiku-opredeleniya-blagopoluchiya.
 * Когда текст приказа появится в «Әділет» (V2600040090), всё здесь надо сверить с ним.
 */
export type Sign = 'a' | 'b';

/** Доход на человека в прожиточных минимумах */
export const INCOME_PM = { a: 7, b: 6, c: 4, d: 2 } as const;
/** На брифинге суммы считали по минимуму 2026 года: 356 и 305 тысяч */
export const BRIEFING_PM = PM_BY_YEAR[2026];
/** Жильё: несколько объектов, м² на человека */
export const AREA = { a: 120, b: 60 } as const;
/** Сколько признаков нужно сразу для A или B */
export const SIGNS_NEEDED = 2;

export const HOMES = ['none', 'one', 'many'] as const;
export const CARS = ['none', 'premium', 'luxury'] as const;
export const BUSINESSES = ['none', 'small', 'medium', 'large'] as const;
export const LANDS = ['none', 'medium', 'large'] as const;
export type Homes = (typeof HOMES)[number];
export type Car = (typeof CARS)[number];
export type Business = (typeof BUSINESSES)[number];
export type Land = (typeof LANDS)[number];

export interface FamilyInput {
  members: number;
  /** Средний доход всей семьи за месяц */
  monthIncome: number;
  homes: Homes;
  /** Площадь всего жилья, м² */
  area: number;
  car: Car;
  business: Business;
  commercial: boolean;
  land: Land;
  cattle: boolean;
  machinery: boolean;
}

export const ROWS = ['income', 'homes', 'car', 'business', 'commercial', 'land', 'cattle', 'machinery'] as const;
export type Row = (typeof ROWS)[number];

/** Ориентир уровня по одному доходу. gap — от 2 до 4 минимумов: его министерство не назвало */
export type Band = 'a' | 'b' | 'c' | 'gap' | 'd' | 'low';

export interface FamilyResult {
  perCapita: number;
  /** Доход на человека в прожиточных минимумах текущего года */
  pmShare: number;
  areaPerPerson: number;
  signs: Record<Row, Sign | null>;
  a: number;
  b: number;
  total: number;
  enough: boolean;
  band: Band;
  /** Признак, который вышел бы по минимуму 2026 года, если он выше нынешнего; иначе null */
  border: Sign | null;
}

const incomeSign = (perCapita: number, pm: number): Sign | null => (
  perCapita >= INCOME_PM.a * pm ? 'a' : perCapita >= INCOME_PM.b * pm ? 'b' : null
);

export function familyLevel(input: FamilyInput): FamilyResult {
  const perCapita = input.monthIncome / input.members;
  const areaPerPerson = input.homes === 'none' ? 0 : input.area / input.members;
  const income = incomeSign(perCapita, PM);
  const before = incomeSign(perCapita, BRIEFING_PM);

  const signs: Record<Row, Sign | null> = {
    income,
    homes: input.homes !== 'many' ? null : areaPerPerson > AREA.a ? 'a' : areaPerPerson >= AREA.b ? 'b' : null,
    car: input.car === 'luxury' ? 'a' : input.car === 'premium' ? 'b' : null,
    business: input.business === 'large' ? 'a' : input.business === 'medium' ? 'b' : null,
    commercial: input.commercial ? 'a' : null,
    land: input.land === 'large' ? 'a' : input.land === 'medium' ? 'b' : null,
    cattle: input.cattle ? 'a' : null,
    machinery: input.machinery ? 'b' : null,
  };
  const count = (sign: Sign) => ROWS.filter((row) => signs[row] === sign).length;
  const a = count('a');
  const b = count('b');
  const band: Band = income
    ?? (perCapita >= INCOME_PM.c * PM ? 'c' : perCapita > INCOME_PM.d * PM ? 'gap' : perCapita >= PM ? 'd' : 'low');

  return {
    perCapita, pmShare: perCapita / PM, areaPerPerson, signs, a, b,
    total: a + b,
    enough: a + b >= SIGNS_NEEDED,
    band,
    border: before !== income ? before : null,
  };
}
