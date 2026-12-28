/**
 * Пенсионный возраст, Социальный кодекс РК, ст. 207 п. 1. Один источник для калькуляторов пенсии и
 * возраста и таблицы «Выход на пенсию по годам рождения» (guides/pension.ts).
 *
 * Мужчины — 63 года (с 01.07.2001). Женщины — 58 лет до 2017 года, дальше ступени с 1 января.
 * Женщине нужен возраст, который действует в день, когда она его достигает: поэтому у родившихся
 * в 1967 и 1968 годах он зависит ещё и от месяца рождения.
 */
export const RETIREMENT_AGE_MEN = 63;

/** [год, с 1 января которого действует ступень; возраст в месяцах] */
const WOMEN_AGE_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0, 696], // 58
  [2018, 702], // 58,5
  [2019, 708], // 59
  [2020, 714], // 59,5
  [2021, 720], // 60
  [2022, 726], // 60,5
  [2023, 732], // 61
  [2028, 738], // 61,5
  [2029, 744], // 62
  [2030, 750], // 62,5
  [2031, 756], // 63
];

/** Возраст в месяцах, который нужен женщине, если она достигает его в году year */
export const womenAgeMonthsInYear = (year: number): number => {
  let months = WOMEN_AGE_STEPS[0][1];
  for (const [from, m] of WOMEN_AGE_STEPS) if (year >= from) months = m;
  return months;
};

/** Все ступени возраста женщин в месяцах, по возрастанию */
export const WOMEN_AGE_MONTHS: readonly number[] = WOMEN_AGE_STEPS.map(([, m]) => m);

export interface WomenRetirement {
  /** Пенсионный возраст в месяцах */
  ageMonths: number;
  /** Год выхода на пенсию */
  year: number;
  /** Половина этого года: 1 — январь–июнь, 2 — июль–декабрь */
  half: 1 | 2;
}

/** Выход на пенсию женщины, родившейся в первой (1) или второй (2) половине года birthYear */
export const womenRetirement = (birthYear: number, birthHalf: 1 | 2): WomenRetirement => {
  for (const ageMonths of WOMEN_AGE_MONTHS) {
    const halves = birthYear * 2 + (birthHalf - 1) + ageMonths / 6; // счёт полугодиями
    const year = Math.floor(halves / 2);
    if (womenAgeMonthsInYear(year) <= ageMonths) return { ageMonths, year, half: halves % 2 === 0 ? 1 : 2 };
  }
  throw new Error('unreachable: последняя ступень действует бессрочно');
};
