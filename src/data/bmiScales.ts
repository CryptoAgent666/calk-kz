/**
 * Пороги ИМТ для взрослых: шкала ВОЗ и азиатская шкала.
 * Источник обеих — клинический протокол МЗ РК «Ожирение у взрослых» (07.12.2023, № 196), табл. 1.
 * Одни и те же числа берут калькулятор (BMICalculator) и разбор под ним (guides/bmi.ts).
 */
export type BmiCategoryKey = 'underweight' | 'normal' | 'overweight' | 'obese1' | 'obese2' | 'obese3';

export const BMI_CATEGORY_KEYS: BmiCategoryKey[] = ['underweight', 'normal', 'overweight', 'obese1', 'obese2', 'obese3'];

export interface BmiScale {
  /** Нижние границы категорий от «нормы» до «ожирения III степени». */
  from: [number, number, number, number, number];
  /** Верх нормы, которым считают «вес для вашего роста»: 24,9 и 22,9. */
  normalMax: number;
}

export const WHO_SCALE: BmiScale = { from: [18.5, 25, 30, 35, 40], normalMax: 24.9 };
export const ASIAN_SCALE: BmiScale = { from: [18.5, 23, 27.5, 32.5, 37.5], normalMax: 22.9 };

/**
 * Категория по ИМТ, уже округлённому до 0,1. Именно это число видит человек: без округления
 * 24,96 показывалось как «25» с категорией «норма», хотя в таблице «25,0» — избыточная масса.
 */
export function bmiCategoryKey(bmi: number, scale: BmiScale): BmiCategoryKey {
  return BMI_CATEGORY_KEYS[scale.from.filter((bound) => bmi >= bound).length];
}
