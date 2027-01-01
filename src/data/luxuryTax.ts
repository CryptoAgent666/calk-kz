/**
 * «Налог на роскошь»: акциз 10% на дорогие машины, яхты и самолёты, налог на недвижимость
 * дороже 450 млн ₸ и ежегодный налог на транспорт. Общий расчёт калькулятора и разбора.
 *
 * Налоговый кодекс K2500000214, прочитано 27.12.2026:
 * - ст. 536 пп. 10, ст. 537 п. 6 (строки 24–26): 10% от всей цены, порог в МРП на 1 января;
 * - ст. 539 п. 8–9: дата операции — день ввоза или день регистрации, по ней берут год порога;
 * - ст. 548 п. 10: при ввозе из акциза вычитают обычный — 100 ₸ за см³ у машин больше 3 000 см³;
 * - ст. 565: налог на транспорт; ст. 600 п. 12, 602, 604: налог на недвижимость.
 *
 * Смена года: BUY_YEAR — год покупки по умолчанию, от него считаются акциз и налог на транспорт в калькуляторе
 * и примере. TAX_YEAR = 2026 — таблица моделей и недвижимость: эти налоги платят до 01.04.2027 и до 01.10.2027,
 * как в vehicle-tax и property-tax.
 */
export type Asset = 'car' | 'property' | 'yacht' | 'aircraft';
export type Vehicle = Exclude<Asset, 'property'>;
/** kz — купили в Казахстане, eaeu — ввезли из ЕАЭС, abroad — из другой страны. */
export type Origin = 'kz' | 'eaeu' | 'abroad';
export type BuyYear = 2026 | 2027;

export const MRP: Record<BuyYear, number> = { 2026: 4325, 2027: 4693 };
export const BUY_YEARS: BuyYear[] = [2026, 2027];
export const BUY_YEAR: BuyYear = 2027;

export const TAX_YEAR = 2026;
export const TAX_MRP = MRP[TAX_YEAR];

export const EXCISE_RATE = 0.1;
export const LIMIT_MRP: Record<Vehicle, number> = { car: 18000, yacht: 24000, aircraft: 24000 };
export const limitOf = (asset: Vehicle, year: BuyYear) => LIMIT_MRP[asset] * MRP[year];

export function excise(asset: Vehicle, price: number, year: BuyYear): number {
  return price >= limitOf(asset, year) ? price * EXCISE_RATE : 0;
}

/** Обычный акциз при ввозе: его вычитают из 10%, чтобы не платить дважды. */
export const importExcise = (volume: number) => (volume > 3000 ? volume * 100 : 0);

const CAR_RATES = [
  { over: 0, upTo: 1100, mrp: 1 },
  { over: 1100, upTo: 1500, mrp: 2 },
  { over: 1500, upTo: 2000, mrp: 3 },
  { over: 2000, upTo: 2500, mrp: 6 },
  { over: 2500, upTo: 3000, mrp: 9 },
  { over: 3000, upTo: 4000, mrp: 15 },
  { over: 4000, upTo: Infinity, mrp: 117 },
];
export type CarAge = 'new' | 'mid' | 'old';
export const CAR_AGE: Record<CarAge, number> = { new: 1, mid: 0.7, old: 0.5 };

/** Налог на легковую машину за год. У электромобиля объёма нет, ставки для него в ст. 565 тоже нет. */
export function carTax(volume: number, age: CarAge = 'new', mrp = TAX_MRP) {
  const r = CAR_RATES.find((x) => volume > x.over && volume <= x.upTo);
  if (!r) return { mrp: 0, over: 0, extra: 0, tax: 0 };
  const extra = volume > 1500 ? (volume - r.over) * 7 : 0;
  return { mrp: r.mrp, over: r.over, extra, tax: Math.round((r.mrp * mrp + extra) * CAR_AGE[age]) };
}

export const yachtMrp = (hp: number) => (hp <= 0 ? 0 : hp <= 160 ? 6 : hp <= 500 ? 18 : hp <= 1000 ? 32 : 55);

export type AircraftAge = 'new' | 'mid' | 'old';
/** Коэффициенты возраста — только для купленных за пределами Казахстана (ст. 565 п. 5). */
export const AIRCRAFT_AGE: Record<AircraftAge, number> = { new: 1, mid: 2, old: 3 };
export const AIRCRAFT_RATE = 0.04;
export const aircraftTax = (kw: number, k = 1, mrp = TAX_MRP) => Math.round(kw * AIRCRAFT_RATE * mrp * k);

export const PROPERTY_LIMIT = 450_000_000;
export const PROPERTY_BASE = 2_946_600;
export const PROPERTY_RATE = 2;
/** ст. 602: [больше чего, фиксированная сумма, процент с превышения] */
const SCALE: [number, number, number][] = [
  [450e6, PROPERTY_BASE, PROPERTY_RATE], [350e6, 2_196_600, 0.75], [150e6, 796_600, 0.7], [100e6, 471_600, 0.65], [75e6, 321_600, 0.6],
  [20e6, 46_600, 0.5], [18e6, 37_600, 0.45], [16e6, 29_600, 0.4], [14e6, 22_600, 0.35], [12e6, 16_600, 0.3],
  [10e6, 11_600, 0.25], [8e6, 7_600, 0.2], [6e6, 4_600, 0.15], [4e6, 2_600, 0.1], [2e6, 1_000, 0.08], [0, 0, 0.05],
];
export function scaleTax(value: number): number {
  const s = SCALE.find(([from]) => value > from);
  return s ? s[1] + ((value - s[0]) * s[2]) / 100 : 0;
}
/** До 450 млн ₸ налог считают с каждого объекта, больше — со всей суммы сразу (ст. 600 п. 12). */
export function propertyTax(total: number, count = 1): number {
  const n = Math.max(1, Math.floor(count));
  return Math.round(total > PROPERTY_LIMIT ? scaleTax(total) : n * scaleTax(total / n));
}

/** Значения по умолчанию: калькулятор, разбор и быстрый ответ. */
export const SAMPLE = {
  car: { price: 90_000_000, volume: 3500 },
  yacht: { price: 150_000_000, hp: 300 },
  aircraft: { price: 300_000_000, kw: 230 },
  property: { total: 500_000_000, count: 2 },
} as const;

/** Объём двигателя по данным производителей и каталогов: [модель, см³] */
export const CARS: [string, number][] = [
  ['Porsche 911 Carrera', 2981],
  ['Lexus LX 600', 3445],
  ['Mercedes-AMG G 63', 3982],
  ['BMW X7 M60i', 4395],
  ['Lexus LX 570', 5663],
  ['Cadillac Escalade 6.2', 6162],
  ['Rolls-Royce Cullinan', 6749],
];
