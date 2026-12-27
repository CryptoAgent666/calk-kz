/**
 * Отопление частного дома: теплопотери по норме, климат по месяцам, цены топлива по городам — общие для калькулятора
 * (HouseHeatingCalculator) и разбора (data/guides/house-heating.ts). Импортирует только соседние модули данных.
 *
 * Модель. Тепло за сезон = 0,024 × ГСОП × q × объём × поправка на тип дома, где q — нормируемая удельная характеристика
 * расхода тепла одноквартирного дома (СН РК 2.04-07-2022, табл. 8), ГСОП — из data/insulationData.ts. По месяцам тепло
 * делится по средним температурам СП РК 2.04-01-2017*, табл. 3.3* (стр. 76–77 PDF, читать рендером).
 * Поправки на тип дома — классы энергоэффективности из табл. 10: B — на 15–30% лучше нормы, C — норма, D — до 50% хуже,
 * E — больше чем на 50% (дома до 2000 года). Проверка на жизни: informburo.kz (2026) пишет про 7 т угля на дом
 * чуть больше 70 м² в Астане и около 27 тыс. ₸ в месяц за газ в доме 100 м² под Астаной — модель даёт 6–8 т и 26–27 тыс.
 *
 * Прочитано 27.12.2026. Газ — прайс QazaqGaz Aimaq с 01.12.2026, население, с НДС (в gasTariffs.ts — города
 * калькулятора газа). Электричество — data/electricityTariffs.ts, ставки «с электроплитами», с НДС:
 * - Уральск: уровней в открытом доступе нет, единый тариф 30,49 ₸ без НДС с 01.10.2026 (bes.media). Второй уровень
 *   у всех поставщиков — ровно 1,2 единого тарифа, третий — 1,5; первый в среднем 0,93;
 * - Конаев — тариф Алматы (АЖК обслуживает и область), Туркестан — тариф ОЖТ.
 * Уголь, ₸/т, без доставки: Астана — iKOMEK109 на 07.12.2026; Алматинская обл. — акимат, 12.11.2026; Караганда,
 * Кокшетау, Петропавловск, Павлодар, Туркестан, Жезказган, Усть-Каменогорск — сводки акиматов в СМИ, осень 2026;
 * Актобе — energyprom, декабрь 2025. Остальные — среднее по стране.
 */
import { billByTiers, cityTariff, LEVEL_CITIES, type TariffTier } from './electricityTariffs';
import { FUEL_CITIES, FUEL_MAIN } from './fuelPrices';
import { GAS_TARIFFS } from './gasTariffs';
import { HEAT_FUELS } from './heatFuels';
import { cityById, degreeDays, indoorTemp, type InsulationCity } from './insulationData';

export type Fuel = 'gas' | 'coal' | 'heatpump' | 'diesel' | 'electric';
export const FUELS: Fuel[] = ['gas', 'coal', 'heatpump', 'diesel', 'electric'];
export type PriceKey = 'gas' | 'coal' | 'diesel' | 'electricity';
export const PRICE_KEYS: PriceKey[] = ['gas', 'coal', 'electricity', 'diesel'];

export type HouseType = 'efficient' | 'norm' | 'usual' | 'old';
export const HOUSE_TYPES: HouseType[] = ['usual', 'old', 'norm', 'efficient'];
export const HOUSE_FACTOR: Record<HouseType, number> = { efficient: 0.7, norm: 1, usual: 1.5, old: 2 };

/** Высота потолка, м */
export const CEILING = 2.7;
/** Обычный расход семьи на свет и технику, кВт·ч в месяц: он занимает дешёвые уровни тарифа раньше отопления */
export const HOUSEHOLD_KWH = 200;
/** Запас мощности котла */
export const BOILER_RESERVE = 1.2;

/** Средняя температура по месяцам, январь…декабрь (СП РК 2.04-01-2017*, табл. 3.3*) */
export const MONTH_TEMP: Record<string, number[]> = {
  petropavl: [-16.8, -15.7, -8.1, 3.8, 12.6, 18.1, 19.5, 16.6, 10.8, 3.2, -7.2, -13.6],
  kostanay: [-15.5, -14.9, -7.5, 5.5, 14.0, 19.6, 20.8, 18.4, 12.5, 4.3, -5.6, -12.4],
  astana: [-15.1, -14.8, -7.7, 5.4, 13.8, 19.3, 20.7, 18.3, 12.4, 4.1, -5.5, -12.1],
  kokshetau: [-14.9, -14.2, -7.0, 4.4, 12.8, 18.6, 19.9, 17.3, 11.7, 3.9, -5.8, -11.7],
  pavlodar: [-16.6, -15.5, -7.6, 5.7, 13.8, 19.8, 21.4, 18.6, 12.3, 4.0, -6.0, -13.0],
  ekibastuz: [-14.8, -14.2, -6.6, 6.1, 14.0, 20.0, 21.4, 18.9, 12.7, 4.5, -5.1, -11.5],
  uralsk: [-11.3, -11.3, -4.2, 8.0, 15.8, 20.5, 22.6, 20.7, 14.5, 5.9, -2.0, -8.2],
  atyrau: [-7.5, -7.1, 0.5, 11.3, 18.7, 24.4, 26.8, 24.7, 18.0, 9.2, 1.4, -4.1],
  aktau: [-1.2, -0.4, 4.7, 11.6, 17.3, 22.2, 25.0, 24.6, 19.8, 12.9, 6.1, 1.3],
  aktobe: [-13.3, -12.9, -5.7, 7.0, 15.2, 20.7, 22.8, 20.5, 14.0, 5.2, -3.3, -9.6],
  balkhash: [-13.9, -12.7, -4.4, 8.2, 16.3, 22.2, 24.2, 22.1, 15.5, 6.9, -1.9, -9.7],
  karaganda: [-13.6, -13.2, -6.6, 5.8, 13.3, 18.9, 20.4, 18.3, 12.3, 4.1, -4.8, -11.0],
  zhezkazgan: [-13.8, -13.2, -5.0, 8.7, 16.2, 22.4, 24.4, 22.0, 15.0, 5.9, -3.0, -10.2],
  ridder: [-12.8, -10.6, -4.3, 4.6, 11.1, 15.9, 17.5, 15.7, 9.9, 3.4, -5.7, -10.8],
  oskemen: [-15.8, -14.6, -7.6, 5.6, 13.7, 18.6, 20.2, 18.2, 12.2, 5.0, -5.0, -12.4],
  semey: [-14.9, -13.8, -6.6, 6.6, 14.5, 20.1, 21.6, 19.2, 12.7, 5.0, -4.3, -11.5],
  kyzylorda: [-7.7, -6.1, 2.0, 13.2, 20.3, 26.0, 27.8, 25.3, 18.6, 9.8, 1.7, -4.7],
  turkestan: [-4.2, -1.4, 6.4, 14.9, 21.0, 26.6, 28.7, 26.7, 20.2, 11.7, 4.6, -1.7],
  shymkent: [-1.5, -0.1, 6.2, 13.5, 18.5, 23.8, 26.4, 25.1, 19.6, 12.5, 6.1, 0.9],
  taraz: [-3.7, -2.4, 4.0, 11.9, 17.4, 22.9, 25.4, 23.5, 17.8, 10.6, 3.9, -1.6],
  almaty: [-5.3, -3.6, 2.9, 11.5, 16.5, 21.5, 23.8, 22.7, 17.5, 9.9, 2.6, -2.9],
  konaev: [-7.2, -4.3, 4.0, 12.3, 17.9, 23.1, 25.3, 24.0, 18.2, 10.3, 2.4, -3.9],
  taldykorgan: [-8.5, -6.1, 1.2, 11.2, 16.9, 22.1, 24.2, 22.5, 16.7, 9.1, 1.1, -5.5],
};
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** Месяцы от сентября до мая — порядок отопительного сезона */
const SEASON = [8, 9, 10, 11, 0, 1, 2, 3, 4];
/** Отопительный период по СП РК — сутки со средней температурой не выше 8 °C */
const HEATING_LIMIT = 8;

/** Доля тепла каждого месяца; дни отопления в сумме дают продолжительность периода из табл. 3.1* */
export function monthShares(c: InsulationCity): { month: number; temp: number; share: number }[] {
  const temps = MONTH_TEMP[c.id];
  const core = SEASON.filter((m) => temps[m] <= HEATING_LIMIT);
  const first = SEASON.indexOf(core[0]);
  const last = SEASON.indexOf(core[core.length - 1]);
  const half = (c.days - core.reduce((sum, m) => sum + MONTH_DAYS[m], 0)) / 2;
  const rows = SEASON.map((month, i) => {
    let days = i >= first && i <= last ? MONTH_DAYS[month] : 0;
    if (half < 0 && (i === first || i === last)) days += half;
    const edge = half > 0 && (i === first - 1 || i === last + 1);
    if (edge) days = half;
    return { month, temp: temps[month], weight: days * (indoorTemp(c) - (edge ? HEATING_LIMIT : temps[month])) };
  }).filter((r) => r.weight > 0);
  const total = rows.reduce((sum, r) => sum + r.weight, 0);
  return rows.map(({ month, temp, weight }) => ({ month, temp, share: weight / total }));
}
/** Длина отопительного сезона в месяцах */
export const seasonMonths = (c: InsulationCity) => c.days / (365 / 12);

/** СН РК 2.04-07-2022, табл. 8: Вт/(м³·°C) для домов в 1, 2, 3, 4 этажа; между площадями — линейно */
const NORM_Q: [number, number[]][] = [
  [50, [0.579]],
  [100, [0.517, 0.558]],
  [150, [0.455, 0.496, 0.538]],
  [250, [0.414, 0.434, 0.455, 0.476]],
  [400, [0.372, 0.372, 0.393, 0.414]],
  [600, [0.359, 0.359, 0.359, 0.372]],
  [1000, [0.336, 0.336, 0.336, 0.336]],
];
export function normQ(area: number, floors: number): number {
  const at = (row: number[]) => row[Math.min(floors, row.length) - 1];
  if (area <= NORM_Q[0][0]) return at(NORM_Q[0][1]);
  for (let i = 1; i < NORM_Q.length; i++) {
    const [a1, r1] = NORM_Q[i - 1];
    const [a2, r2] = NORM_Q[i];
    if (area <= a2) return at(r1) + ((at(r2) - at(r1)) * (area - a1)) / (a2 - a1);
  }
  return at(NORM_Q[NORM_Q.length - 1][1]);
}

export interface House {
  city: InsulationCity;
  area: number;
  floors: number;
  type: HouseType;
}
/** Тепло на отопление за сезон, кВт·ч */
export const seasonHeat = ({ city, area, floors, type }: House) =>
  0.024 * degreeDays(city) * normQ(area, floors) * HOUSE_FACTOR[type] * area * CEILING;
/** Теплопотери в самую холодную пятидневку, кВт */
export const peakLoss = ({ city, area, floors, type }: House) =>
  (normQ(area, floors) * HOUSE_FACTOR[type] * area * CEILING * (indoorTemp(city) - city.cold)) / 1000;
export const boilerPower = (house: House) => Math.ceil(peakLoss(house) * BOILER_RESERVE);

/** Дизель: 10 кВт·ч с литра, КПД котла 0,9 */
const DIESEL = { kwhPerUnit: 10, eff: 0.9 };
/** Тепла с единицы топлива, кВт·ч: м³ газа, тонна угля, литр дизтоплива, кВт·ч электричества */
export const UNIT_HEAT: Record<Fuel, number> = {
  gas: HEAT_FUELS.gas.kwhPerUnit * HEAT_FUELS.gas.eff,
  coal: HEAT_FUELS.coal.kwhPerUnit * HEAT_FUELS.coal.eff * 1000,
  diesel: DIESEL.kwhPerUnit * DIESEL.eff,
  heatpump: HEAT_FUELS.heatpump.eff,
  electric: HEAT_FUELS.electric.eff,
};
export const PRICE_KEY: Record<Fuel, PriceKey> = { gas: 'gas', coal: 'coal', diesel: 'diesel', heatpump: 'electricity', electric: 'electricity' };

/** Газ в городах, которых нет в калькуляторе газа: прайс QazaqGaz Aimaq с 01.12.2026, без НДС × 1,16 */
const MORE_GAS: Record<string, number> = {
  konaev: 62.75, taldykorgan: 64.42, taraz: 58.37, turkestan: 60.07, kyzylorda: 36.78, uralsk: 25.18, aktau: 25.32, kostanay: 41.87, zhezkazgan: 54.81,
};
/** ₸/т; остальные города — среднее по стране */
const COAL: Record<string, number> = {
  astana: 20000, almaty: 25500, konaev: 25500, karaganda: 16500, zhezkazgan: 20000, kokshetau: 21000, petropavl: 24500,
  pavlodar: 24000, turkestan: 23000, oskemen: 17500, semey: 17500, ridder: 17500, aktobe: 25500,
};
const COAL_AVERAGE = HEAT_FUELS.coal.price * 1000;

const SAME_POWER: Record<string, string> = { konaev: 'almaty', turkestan: 'shymkent', semey: 'oskemen', ridder: 'oskemen' };
const URALSK_FLAT = 35.37;
const { electricStove: AVERAGE_TIERS } = cityTariff('other');
const URALSK: TariffTier[] = AVERAGE_TIERS.map((tier, i) => ({ ...tier, rate: URALSK_FLAT * [0.93, 1.2, 1.5][i] }));
/** Уровни тарифа с электроплитой; города нет в списке — среднее по стране */
export const powerTiers = (cityId: string): TariffTier[] =>
  cityId === 'uralsk' ? URALSK : cityTariff(SAME_POWER[cityId] ?? cityId).electricStove;
/** Города с уровнями тарифа — для таблицы разбора */
export const POWER_CITIES = LEVEL_CITIES.filter((c) => c.id in MONTH_TEMP);
/** Тариф города найден: иначе в калькуляторе стоит среднее по стране */
export const hasPowerTariff = (cityId: string) => cityId === 'uralsk' || cityTariff(SAME_POWER[cityId] ?? cityId).id !== 'other';
/** На сколько вырастет счёт за свет, если к обычному расходу семьи добавить kwh на отопление */
export function powerCost(cityId: string, kwh: number, residents: number): number {
  const tiers = powerTiers(cityId);
  return billByTiers(tiers, HOUSEHOLD_KWH + kwh, residents) - billByTiers(tiers, HOUSEHOLD_KWH, residents);
}

const FUEL_CITY_ID: Record<string, string> = { uralsk: 'oral' };
/** Цена по умолчанию: ₸/м³, ₸/т, ₸/л; газа нет в прайсе города — null */
export function defaultPrice(key: Exclude<PriceKey, 'electricity'>, cityId: string): number | null {
  if (key === 'gas') return GAS_TARIFFS.find((c) => c.id === cityId)?.tariffPerCubicMeter ?? MORE_GAS[cityId] ?? null;
  if (key === 'coal') return COAL[cityId] ?? COAL_AVERAGE;
  return FUEL_CITIES.find((c) => c.id === (FUEL_CITY_ID[cityId] ?? cityId))?.prices.dt?.[1] ?? FUEL_MAIN.dt[1];
}

export interface HeatingCost {
  fuel: Fuel;
  /** За сезон: м³, т, л или кВт·ч и ₸ */
  amount: number;
  cost: number;
  /** В среднем за месяц сезона, ₸ */
  average: number;
  months: { month: number; temp: number; amount: number; cost: number }[];
  /** Самый дорогой месяц, ₸ */
  peak: number;
}
/** prices: 0 — считать нечем (строка не показывается), undefined — цена по умолчанию; своя цена электричества — без уровней */
export function heatingCost(house: House, fuel: Fuel, residents = 3, prices: Partial<Record<PriceKey, number>> = {}): HeatingCost | null {
  const key = PRICE_KEY[fuel];
  const price = key === 'electricity' ? prices.electricity : prices[key] ?? defaultPrice(key, house.city.id);
  if (price === null || price === 0) return null;
  const heat = seasonHeat(house);
  if (!(heat > 0)) return null;
  const months = monthShares(house.city).map(({ month, temp, share }) => {
    const amount = (heat * share) / UNIT_HEAT[fuel];
    return { month, temp, amount, cost: price === undefined ? powerCost(house.city.id, amount, residents) : amount * price };
  });
  const cost = months.reduce((sum, m) => sum + m.cost, 0);
  return { fuel, amount: heat / UNIT_HEAT[fuel], cost, average: cost / seasonMonths(house.city), months, peak: Math.max(...months.map((m) => m.cost)) };
}

/** Электрокотёл по единому тарифу без уровней, в среднем за месяц: прибавка к обычному счёту семьи по уровням, ₸ */
export function flatElectricAverage(house: House, residents = 3): number {
  const { flat, electricStove } = cityTariff(house.city.id);
  const household = billByTiers(electricStove, HOUSEHOLD_KWH, residents);
  const months = heatingCost(house, 'electric', residents)!.months;
  return months.reduce((sum, m) => sum + (HOUSEHOLD_KWH + m.amount) * flat - household, 0) / seasonMonths(house.city);
}

/** Норма газа на отопление без счётчика, м³ на 1 м² в месяц (G25K003112A, V16R0001297, G25T000035A) */
export const NO_METER = { karaganda: 9.3, almaty: 6.7, atyrau: 12.4 } as const;

/**
 * Монтаж, 27.12.2026: котлы и тепловые насосы — предложения Satu.kz; радиаторы и работа — SADI.KZ, Алматы
 * (биметаллическая секция 4 150 ₸, монтаж радиатора 18 000 ₸, прокладка труб 2 600 ₸ за метр).
 */
export const INSTALL = {
  boiler: { gas: [225000, 330000], coal: [250000, 490000], electric: [70000, 170000], heatpump: [1980000, 2480000] } as Record<Exclude<Fuel, 'diesel'>, [number, number]>,
  section: 4150, sections: 10, radiatorWork: 18000, pipeWork: 2600,
  /** Подключение дома к газу в Астане, в среднем за 2025 год (управление энергетики, по informburo.kz) */
  gasConnection: 800000,
};
export const installCost = (radiators: number, pipes: number) =>
  radiators * (INSTALL.sections * INSTALL.section + INSTALL.radiatorWork) + pipes * INSTALL.pipeWork;

/** Штраф за уголь в зоне Алматы: КоАП, ст. 324 — 10 МРП; запрет действует с января 2027 года, поэтому МРП 2027-го */
export const COAL_FINE = 10 * 4693;

/** Пример страницы */
export const EXAMPLE = { city: 'astana', area: 100, floors: 1, type: 'usual' as HouseType, residents: 3 };
export const exampleHouse = (over: Partial<{ city: string; area: number; floors: number; type: HouseType }> = {}): House => {
  const x = { ...EXAMPLE, ...over };
  return { city: cityById(x.city), area: x.area, floors: x.floors, type: x.type };
};
