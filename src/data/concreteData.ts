/**
 * Бетон: объёмы, состав, цены, глубина промерзания — общие для калькулятора (ConcreteVolumeCalculator)
 * и разбора (data/guides/concrete-volume.ts).
 *
 * Прочитано 27.12.2026:
 * - СНиП 82-02-95 (РФ), табл. 21: цемент М400 на 1 м³ монолитного бетона — В7,5 180, В12,5 225, В15 260, В20 320, В22,5 350,
 *   В25 380, В30 440 кг. Условия: подвижность П2, пластификатор, щебень до 40 мм, твердение 28 суток при 15–25 °C.
 *   Табл. 22: щебень до 20 мм — × 1,08 (В30 — × 1,05). П. 7.7: цемент М500 — × 0,88. Прил. Б: В15 = М200, В20 = М250 и т. д.
 *   Казахстанской таблицы расхода цемента в фонде НТД не нашли, её заменяет эта.
 * - ТНКСН РК 8.07-06-2019 (фундаменты, `7_8_07_06_2019.pdf`): на 30,6 м³ ленты — 31,06 м³ бетона, на 40,2 м³ плиты — 40,8, потери 1,5%.
 * - СП РК 5.01-102-2013*, п. 4.4.3, ф. (4): глубина промерзания = d0 × √Mt; d0 — 0,23 м для глины и суглинка, 0,28 для супеси и мелкого песка.
 * - СП РК 2.04-01-2017*, табл. 3.3* (изм. 13.05.2025 № 71-НҚ, PDF с. 76–77, читать рендером) — средние месячные температуры для Mt.
 *
 * - СП РК 5.03-107-2013, п. 4.2.4, 4.2.9, табл. 6 и 10 — уход, зима, распалубка; СП РК 2.03-30-2017* (kazniisa.kz) — классы бетона при сейсмике.
 *
 * Цены 27.12.2026: готовый бетон — прайсы rbubeton.kz (Алматы), qurylys-beton.kz (Астана), Concrete Market (Петропавловск);
 * индекс sadi.kz/ceny/beton/almaty близок к первому. Мешок 50 кг: М400 — sadi.kz 2 150, domsad.kz от 2 500, satu.kz 2 000–3 300; М500 — на 300–500 дороже.
 * Песок мытый и щебень 5–20: satu.kz 2 000–7 000 ₸/т, sadi.kz 4 800. Обновлять раз в полгода вместе с кирпичом.
 */

export const GRADE_IDS = ['m100', 'm150', 'm200', 'm250', 'm300', 'm350', 'm400'] as const;
export type Grade = (typeof GRADE_IDS)[number];
export type CementType = 'm400' | 'm500';
export type City = 'almaty' | 'astana';
export type Shape = 'strip' | 'slab' | 'floor' | 'columns' | 'stairs' | 'own';
export const SHAPES: Shape[] = ['strip', 'slab', 'floor', 'columns', 'stairs', 'own'];

/** norm — цемент М400 на 1 м³ по табл. 21; stone — поправка на щебень до 20 мм по табл. 22 */
export const GRADES: Record<Grade, { mark: string; cls: string; norm: number; stone: number }> = {
  m100: { mark: 'М100', cls: 'B7,5', norm: 180, stone: 1.08 },
  m150: { mark: 'М150', cls: 'B12,5', norm: 225, stone: 1.08 },
  m200: { mark: 'М200', cls: 'B15', norm: 260, stone: 1.08 },
  m250: { mark: 'М250', cls: 'B20', norm: 320, stone: 1.08 },
  m300: { mark: 'М300', cls: 'B22,5', norm: 350, stone: 1.08 },
  m350: { mark: 'М350', cls: 'B25', norm: 380, stone: 1.08 },
  m400: { mark: 'М400', cls: 'B30', norm: 440, stone: 1.05 },
};
const M500_FACTOR = 0.88;

/** Вода и щебень — обычный состав для подвижности П2 со щебнем 5–20 мм; песок добирает объём до 1 000 л */
const WATER = 185;
const GRAVEL = 1200;
/** Истинная плотность, кг/л */
const TRUE_DENSITY = { cement: 3.1, sand: 2.65, gravel: 2.65 };
/** Насыпная плотность, кг/л: перевод тонн в кубы и вёдра */
export const BULK = { sand: 1.5, gravel: 1.4 };
export const BAG = 50;
export const BUCKET = 10;

export interface Mix { cement: number; sand: number; gravel: number; water: number }

const to5 = (n: number) => Math.round(n / 5) * 5;

/** Состав 1 м³, кг и л */
export function mix(grade: Grade, cementType: CementType = 'm400'): Mix {
  const { norm, stone } = GRADES[grade];
  const cement = to5(norm * stone * (cementType === 'm500' ? M500_FACTOR : 1));
  const sand = to5((1000 - cement / TRUE_DENSITY.cement - WATER - GRAVEL / TRUE_DENSITY.gravel) * TRUE_DENSITY.sand);
  return { cement, sand, gravel: GRAVEL, water: WATER };
}

/** Сколько вёдер песка и щебня на мешок цемента и сколько выйдет бетона */
export function perBag(grade: Grade, cementType: CementType = 'm400') {
  const m = mix(grade, cementType);
  const k = BAG / m.cement;
  return { sand: (m.sand * k) / (BULK.sand * BUCKET), gravel: (m.gravel * k) / (BULK.gravel * BUCKET), water: m.water * k, volume: k };
}

export interface Prices { ready: number; delivery: number; cementBag: number; sandTon: number; gravelTon: number }

export const CITY_IDS: City[] = ['almaty', 'astana'];
export const READY_PRICE: Record<City, Record<Grade, number>> = {
  almaty: { m100: 19500, m150: 21500, m200: 23400, m250: 24400, m300: 27000, m350: 29500, m400: 31800 },
  astana: { m100: 26800, m150: 27900, m200: 29500, m250: 31000, m300: 32500, m350: 34000, m400: 38000 },
};
/** Третий прайс — только для таблицы в разборе; М400 в нём нет */
export const PETROPAVL_PRICE: Partial<Record<Grade, number>> = { m100: 14500, m150: 16800, m200: 17700, m250: 18500, m300: 19200, m350: 20500 };
export const DELIVERY: Record<City, number> = { almaty: 2000, astana: 4000 };
export const CEMENT_BAG_PRICE: Record<CementType, number> = { m400: 2500, m500: 2900 };
export const SAND_TON_PRICE = 5000;
export const GRAVEL_TON_PRICE = 5000;

export const defaultPrices = (city: City, grade: Grade, cementType: CementType = 'm400'): Prices => ({
  ready: READY_PRICE[city][grade], delivery: DELIVERY[city], cementBag: CEMENT_BAG_PRICE[cementType], sandTon: SAND_TON_PRICE, gravelTon: GRAVEL_TON_PRICE,
});

/** Объёмы, м³. Все размеры — в метрах */
export const stripLength = (a: number, b: number, inner: number, w: number) => Math.max(0, 2 * (a + b) - 4 * w) + inner;
export const stripVolume = (a: number, b: number, inner: number, w: number, h: number) =>
  a > 0 && b > 0 ? stripLength(a, b, inner, w) * w * h : inner * w * h;
export const slabVolume = (area: number, thickness: number) => area * thickness;
export const columnVolume = (count: number, round: boolean, size: number, h: number) =>
  count * (round ? Math.PI * (size / 2) ** 2 : size ** 2) * h;
/** Монолитный марш: треугольные ступени и наклонная плита под ними */
export const stairsVolume = (n: number, rise: number, tread: number, width: number, slab: number) =>
  n * 0.5 * rise * tread * width + Math.hypot(n * tread, n * rise) * slab * width;

/** Замес обычной бетономешалки, м³ готового бетона */
export const BATCH = 0.1;

export interface ConcreteInput { volume: number; reserve: number; grade: Grade; cementType: CementType; prices: Prices }

export function concrete({ volume, reserve, grade, cementType, prices }: ConcreteInput) {
  const order = volume * (1 + reserve / 100);
  const m = mix(grade, cementType);
  const cement = order * m.cement;
  const sand = order * m.sand;
  const gravel = order * m.gravel;
  const water = order * m.water;
  const bags = Math.ceil(cement / BAG - 1e-9);
  return {
    order, cement, bags, sand, gravel, water,
    sandM3: sand / BULK.sand / 1000,
    gravelM3: gravel / BULK.gravel / 1000,
    weight: cement + sand + gravel + water,
    readyCost: order * (prices.ready + prices.delivery),
    batches: Math.ceil(order / BATCH - 1e-9),
    ownCost: bags * prices.cementBag + (sand / 1000) * prices.sandTon + (gravel / 1000) * prices.gravelTon,
  };
}

/** Сумма отрицательных средних месячных температур без знака, табл. 3.3* СП РК 2.04-01-2017*. Id городов — как в insulationData. */
export const FROST_SUM: Record<string, number> = {
  petropavl: 16.8 + 15.7 + 8.1 + 7.2 + 13.6,
  pavlodar: 16.6 + 15.5 + 7.6 + 6.0 + 13.0,
  kostanay: 15.5 + 14.9 + 7.5 + 5.6 + 12.4,
  oskemen: 15.8 + 14.6 + 7.6 + 5.0 + 12.4,
  astana: 15.1 + 14.8 + 7.7 + 5.5 + 12.1,
  kokshetau: 14.9 + 14.2 + 7.0 + 5.8 + 11.7,
  semey: 14.9 + 13.8 + 6.6 + 4.3 + 11.5,
  karaganda: 13.6 + 13.2 + 6.6 + 4.8 + 11.0,
  zhezkazgan: 13.8 + 13.2 + 5.0 + 3.0 + 10.2,
  aktobe: 13.3 + 12.9 + 5.7 + 3.3 + 9.6,
  uralsk: 11.3 + 11.3 + 4.2 + 2.0 + 8.2,
  taldykorgan: 8.5 + 6.1 + 5.5,
  atyrau: 7.5 + 7.1 + 4.1,
  kyzylorda: 7.7 + 6.1 + 4.7,
  almaty: 5.3 + 3.6 + 2.9,
  taraz: 3.7 + 2.4 + 1.6,
  turkestan: 4.2 + 1.4 + 1.7,
  shymkent: 1.5 + 0.1,
  aktau: 1.2 + 0.4,
};
/** Нормативная глубина промерзания, м */
export const frostDepth = (city: string, soil: 'clay' | 'sand' = 'clay') => (soil === 'clay' ? 0.23 : 0.28) * Math.sqrt(FROST_SUM[city]);

/** Дом с отоплением от 20 °C и полом по грунту: табл. 2 СП РК 5.01-102-2013* */
export const HEATED = 0.5;

/** Пример на странице: дом 10×10 м снаружи, лента 40×100 см, одна внутренняя лента */
export const SAMPLE = {
  shape: 'strip' as Shape, a: 10, b: 10, inner: 9.2, width: 40, height: 100, reserve: 5, grade: 'm250' as Grade, city: 'almaty' as City,
};
