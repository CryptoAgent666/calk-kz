import { clock } from './sleepNorms';

/**
 * Норма воды: коэффициенты и нормы, общие для калькулятора и разбора.
 *
 * Прочитано 26.12.2026:
 * - Минздрав РК (КСЭК), методические рекомендации, приказ № 69 от 09.06.2023, разд. 5.4 (D23RRA00069, только на казахском):
 *   пить 1,5–2 л в день; женщине 55 кг — до 1,5 л, мужчине 100 кг — около 3 л; с едой приходит около 0,5 л;
 * - НЦОЗ (hls.kz/ru/archives/46965): 30–40 мл на кг в сутки вместе с напитками и жидкостью из еды;
 * - NICE CG32: 30–35 мл/кг; NICE CG174 (капельницы): при ожирении считать от идеального веса, больше 3 л нужно редко;
 * - EFSA (сводный отчёт, табл. 2): общая вода по возрастам, +300 мл при беременности, +700 мл при кормлении;
 *   почки выводят не больше 0,7–1,0 л в час;
 * - жара: Science, 2022 (PMID 36423296) — у одних и тех же 72 человек оборот воды 3,0 л при 18 °C и 3,7 л при 29 °C;
 *   НЦОЗ (hls.kz/ru/archives/51959) — обычному взрослому 2–3 л в сутки. Надбавка не зависит от веса: по 10 мл/кг
 *   крупному человеку вышло бы 4–5 л;
 * - тренировка: ACSM, 2007 (PMID 17277604) — ориентир 0,4–0,8 л в час, берём середину.
 *
 * Почему 35, а не 30: 35 мл/кг минус 0,5 л из еды даёт примеры Минздрава (55 кг → 1,4 л, 100 кг → 3 л)
 * и нормы напитков ESPEN (1,6 л женщинам, 2,0 л мужчинам) при весе 60–70 кг.
 */
export type WaterWho = 'woman' | 'man' | 'child';
export type WaterState = 'none' | 'pregnant' | 'breastfeeding';

export const PER_KG = 35;
export const PER_KG_OPTIONS = [30, 35, 40];
/** Вес больше этого считаем как 100 кг: Минздрав даёт на 100 кг около 3 л, больше нужно редко (NICE) */
export const MAX_COUNTED_WEIGHT = 100;
/** Легче — это ребёнок: ему норма по возрасту, а не по весу */
export const MIN_ADULT_WEIGHT = 30;
export const HEAT_ML = 700;
/** Вода из еды у взрослого, мл в сутки */
export const FOOD_ML = 500;
export const TRAINING_PER_HOUR = 600;
export const TRAINING_OPTIONS = [0, 30, 45, 60, 90, 120, 180];
export const STATE_ML: Record<WaterState, number> = { none: 0, pregnant: 300, breastfeeding: 700 };
/** Общая вода для взрослых, мл в сутки (EFSA) */
export const EFSA_ADULT = { woman: 2000, man: 2500 };
/** ESPEN: сколько пить людям 65+, мл */
export const DRINK_65 = { woman: 1600, man: 2000 };

export interface WaterAge {
  id: string;
  ru: string;
  kk: string;
  /** Общая вода в сутки, мл (EFSA) */
  total: [number, number];
}
export const CHILD_AGES: WaterAge[] = [
  { id: 'm6', ru: '6–12 месяцев', kk: '6–12 ай', total: [800, 1000] },
  { id: 'y1', ru: '1 год', kk: '1 жас', total: [1100, 1200] },
  { id: 'y2', ru: '2–3 года', kk: '2–3 жас', total: [1300, 1300] },
  { id: 'y4', ru: '4–8 лет', kk: '4–8 жас', total: [1600, 1600] },
  { id: 'g9', ru: '9–13 лет, девочка', kk: '9–13 жас, қыз', total: [1900, 1900] },
  { id: 'b9', ru: '9–13 лет, мальчик', kk: '9–13 жас, ұл', total: [2100, 2100] },
  { id: 'g14', ru: '14–17 лет, девушка', kk: '14–17 жас, қыз', total: [2000, 2000] },
  { id: 'b14', ru: '14–17 лет, юноша', kk: '14–17 жас, жігіт', total: [2500, 2500] },
];
export const DEFAULT_CHILD = 'y4';
/** Доля напитков в общей воде у детей до 14 лет: 20–30% приходит с едой, берём середину */
export const CHILD_DRINK_SHARE = 0.75;
/** Сколько из нормы выпить; с 14 лет считаем как у взрослых */
export const childDrink = ({ id, total: [from, to] }: WaterAge): number =>
  (id.endsWith('14') ? to - FOOD_ML : ((from + to) / 2) * CHILD_DRINK_SHARE);

export const GLASSES = [200, 250, 300, 500];
/** Последний стакан — за столько минут до сна */
export const LAST_DRINK = 120;
const MAX_PORTIONS = 24;

export const childAge = (id: string): WaterAge => CHILD_AGES.find((a) => a.id === id) ?? CHILD_AGES[3];
/** Литры с округлением до 50 мл: точнее норма всё равно не бывает */
export const litres = (ml: number): number => Math.round(ml / 50) / 20;
export const portions = (ml: number, glass: number): number => Math.max(1, Math.round(ml / glass));

export interface AdultWater {
  base: number;
  training: number;
  heat: number;
  state: number;
  total: number;
  drink: number;
}
export function adultWater(weight: number, o: { perKg?: number; training?: number; hot?: boolean; state?: WaterState } = {}): AdultWater {
  const base = Math.round(Math.min(weight, MAX_COUNTED_WEIGHT) * (o.perKg ?? PER_KG));
  const training = Math.round(((o.training ?? 0) / 60) * TRAINING_PER_HOUR);
  const heat = o.hot ? HEAT_ML : 0;
  const state = STATE_ML[o.state ?? 'none'];
  const total = base + training + heat + state;
  return { base, training, heat, state, total, drink: Math.max(0, total - FOOD_ML) };
}

/** Почки выводят не больше литра в час (EFSA) */
const MAX_PER_HOUR = 1000;

/** Во сколько пить: поровну от подъёма до последнего стакана, до 5 минут. Пусто — за это время столько не выпить */
export function drinkTimes(count: number, glass: number, wake: number, bed: number): string[] {
  const awake = (((bed - wake) % 1440) + 1440) % 1440 || 1440;
  const span = Math.max(0, awake - LAST_DRINK);
  if (count < 2) return [clock(wake).replace(/^0/, '')];
  if (count > MAX_PORTIONS || span / (count - 1) < (glass / MAX_PER_HOUR) * 60) return [];
  return Array.from({ length: count }, (_, i) => clock(Math.round((wake + (span * i) / (count - 1)) / 5) * 5).replace(/^0/, ''));
}
