/**
 * Цены квартир — единственное место: калькулятор, разбор, FAQ, примеры, быстрый ответ и description
 * берут их отсюда (в calculators.json — через {{hpAlmAsk}} и др., см. housingVars и i18n/config.ts).
 *
 * Как обновить (раз в месяц-два; БНС выходит около 10-го числа):
 * 1) ask у городов — таблица Крыши по вторичке (krisha.kz/content/articles, «сколько стоят квартиры»);
 * 2) bnsNew / bns — stat.gov.kz → Статистика цен → «Цены на рынке жилья» (файл xlsx);
 * 3) deal — медиана зарегистрированных сделок за квартал, hseipaa.kz/analytics/kz-real-estate;
 * 4) районы Алматы и Астаны, сборы оценщиков и даты ниже.
 *
 * Источники на 25.12.2026:
 * - Крыша, декабрь 2026: средняя цена в объявлениях, вторичка (krisha.kz/content/articles/2026/na-skolko-podorozhali-kvartiry-za-2026-god);
 * - БНС, ноябрь 2026 (№ 5-4/6527-ВН, 09.12.2026): новое жильё и перепродажа; следующий выпуск 11.01.2027;
 * - ЕГКН, II квартал 2026: медиана 1 м² в сделках купли-продажи квартир (hseipaa.kz). Для областных центров это медиана области;
 * - районы Алматы: объявления — середина вилок Forbes.kz от 03.09.2026 (взвешенные по числу сделок дают 800 тыс. — столько же,
 *   сколько средняя Крыши), сделки — PlanHome, перепродажи до 27.07.2026;
 * - районы Астаны: оценка по медианам Крыши за квартиру (ноябрь 2026) и объявлениям Oryn.kz (25.12.2026), приведена к средней Крыши;
 * - коэффициенты дома и этажа: А. Болат, «Детерминанты цен на рынке недвижимости в Казахстане», НБРК, рабочая статья № 2026-04
 *   (147 361 объявление Крыши, июнь–август 2025), табл. 4–6;
 * - ремонт: zakon.kz 11.11.2026 (чистовая отделка +12–15% к цене), kn.kz 26.02.2026 (косметика 23 → 24,5 млн, дорогой ремонт 25–26 млн);
 * - торг: digitalbusiness.kz 23.12.2026 и Forbes.kz — 3–7%, до 10%;
 * - парковка: медианы объявлений Крыши, октябрь 2026.
 */
export type HousingLang = 'ru' | 'kk';
export type Material = 'panel' | 'brick' | 'monolith';
export type Repair = 'rough' | 'old' | 'normal' | 'fresh';
export type Ceiling = 'low' | 'mid' | 'high';
export type Zone = 'center' | 'middle' | 'outskirts';
export type FloorShift = 'same' | 'first' | 'top';
type ModelId = 'kz' | 'almaty' | 'astana';

export const HOUSING_DATE = '2026-12-25';
/** Год цен: от него считается возраст дома. Меняется вместе с ценами, а не с календарём. */
export const PRICE_YEAR = 2026;

export interface District {
  id: string;
  ru: string;
  kk: string;
  /** Цена 1 м² в объявлениях, ₸ */
  ask: number;
  /** Медиана 1 м² в зарегистрированных сделках, ₸ */
  deal?: number;
}

export interface HousingCity {
  id: string;
  ru: string;
  kk: string;
  /** Средняя цена 1 м² в объявлениях о вторичке, ₸ (у Жезказгана и Конаева — БНС: Крыша их не публикует) */
  ask: number;
  /** БНС, новое жильё и перепродажа, ₸/м² */
  bnsNew: number;
  bns: number;
  /** Медиана сделок; у областных центров — по области */
  deal?: number;
  model: ModelId;
  /** Место на паркинге; у остальных городов — цена 5 м² */
  parking?: number;
  districts?: District[];
}

export const HOUSING_CITIES: HousingCity[] = [
  {
    id: 'almaty', ru: 'Алматы', kk: 'Алматы', ask: 798737, bnsNew: 747967, bns: 753134, deal: 647500, model: 'almaty', parking: 5000000,
    districts: [
      { id: 'almaly', ru: 'Алмалинский', kk: 'Алмалы', ask: 865000, deal: 750000 },
      { id: 'alatau', ru: 'Алатауский', kk: 'Алатау', ask: 610000, deal: 520000 },
      { id: 'auezov', ru: 'Ауэзовский', kk: 'Әуезов', ask: 710000, deal: 650000 },
      { id: 'bostandyk', ru: 'Бостандыкский', kk: 'Бостандық', ask: 985000, deal: 800000 },
      { id: 'zhetysu', ru: 'Жетысуский', kk: 'Жетісу', ask: 630000, deal: 550000 },
      { id: 'medeu', ru: 'Медеуский', kk: 'Медеу', ask: 1025000, deal: 860000 },
      { id: 'nauryzbay', ru: 'Наурызбайский', kk: 'Наурызбай', ask: 655000, deal: 580000 },
      { id: 'turksib', ru: 'Турксибский', kk: 'Түрксіб', ask: 585000, deal: 520000 },
    ],
  },
  {
    id: 'astana', ru: 'Астана', kk: 'Астана', ask: 618953, bnsNew: 744511, bns: 735658, deal: 532500, model: 'astana', parking: 3600000,
    districts: [
      { id: 'almaty-r', ru: 'Алматы', kk: 'Алматы', ask: 520000 },
      { id: 'baikonur', ru: 'Байконыр', kk: 'Байқоңыр', ask: 510000 },
      { id: 'esil', ru: 'Есиль', kk: 'Есіл', ask: 710000 },
      { id: 'nura', ru: 'Нура', kk: 'Нұра', ask: 650000 },
      { id: 'sarayshyk', ru: 'Сарайшык', kk: 'Сарайшық', ask: 610000 },
      { id: 'saryarka', ru: 'Сарыарка', kk: 'Сарыарқа', ask: 500000 },
    ],
  },
  { id: 'shymkent', ru: 'Шымкент', kk: 'Шымкент', ask: 472117, bnsNew: 544641, bns: 475803, deal: 402500, model: 'kz', parking: 2000000 },
  { id: 'aktau', ru: 'Актау', kk: 'Ақтау', ask: 405650, bnsNew: 479994, bns: 355395, deal: 267500, model: 'kz' },
  { id: 'aktobe', ru: 'Актобе', kk: 'Ақтөбе', ask: 319980, bnsNew: 372750, bns: 374815, deal: 292500, model: 'kz' },
  { id: 'atyrau', ru: 'Атырау', kk: 'Атырау', ask: 410270, bnsNew: 553392, bns: 524404, deal: 327500, model: 'kz' },
  { id: 'zhezkazgan', ru: 'Жезказган', kk: 'Жезқазған', ask: 382874, bnsNew: 473151, bns: 382874, deal: 227500, model: 'kz' },
  { id: 'karaganda', ru: 'Караганда', kk: 'Қарағанды', ask: 442557, bnsNew: 401945, bns: 409139, deal: 282500, model: 'kz' },
  { id: 'kokshetau', ru: 'Кокшетау', kk: 'Көкшетау', ask: 379147, bnsNew: 376843, bns: 400745, deal: 297500, model: 'kz' },
  { id: 'konaev', ru: 'Конаев', kk: 'Қонаев', ask: 452251, bnsNew: 474766, bns: 452251, deal: 452500, model: 'kz' },
  { id: 'kostanay', ru: 'Костанай', kk: 'Қостанай', ask: 453217, bnsNew: 451351, bns: 445116, deal: 352500, model: 'kz' },
  { id: 'kyzylorda', ru: 'Кызылорда', kk: 'Қызылорда', ask: 263990, bnsNew: 413009, bns: 348753, deal: 222500, model: 'kz' },
  { id: 'pavlodar', ru: 'Павлодар', kk: 'Павлодар', ask: 432850, bnsNew: 509261, bns: 468532, deal: 317500, model: 'kz' },
  { id: 'petropavlovsk', ru: 'Петропавловск', kk: 'Петропавл', ask: 414487, bnsNew: 419921, bns: 427885, deal: 357500, model: 'kz' },
  { id: 'semey', ru: 'Семей', kk: 'Семей', ask: 423010, bnsNew: 475795, bns: 468919, deal: 352500, model: 'kz' },
  { id: 'taldykorgan', ru: 'Талдыкорган', kk: 'Талдықорған', ask: 354770, bnsNew: 484558, bns: 432353, deal: 327500, model: 'kz' },
  { id: 'taraz', ru: 'Тараз', kk: 'Тараз', ask: 326297, bnsNew: 422537, bns: 345657, deal: 262500, model: 'kz' },
  { id: 'turkestan', ru: 'Туркестан', kk: 'Түркістан', ask: 338880, bnsNew: 421478, bns: 382044, deal: 182500, model: 'kz' },
  { id: 'uralsk', ru: 'Уральск', kk: 'Орал', ask: 348283, bnsNew: 349668, bns: 398152, deal: 312500, model: 'kz' },
  { id: 'oskemen', ru: 'Усть-Каменогорск', kk: 'Өскемен', ask: 433273, bnsNew: 526138, bns: 420679, deal: 367500, model: 'kz' },
];
/** Города, у которых вместо цены объявлений стоит цена БНС */
export const BNS_ONLY = ['zhezkazgan', 'konaev'];
/** БНС, ноябрь 2026, Казахстан */
export const BNS_KZ = { bnsNew: 629338, bns: 635381, deal: 392500 };

/** Центр и окраина в городах без разбивки по районам: разброс районов Алматы и Астаны, условно. */
export const ZONE_COEF: Record<Zone, number> = { center: 1.2, middle: 1, outskirts: 0.8 };

/** Торг: обычно 3–7% от цены объявления, до 10%. */
export const HAGGLE = { min: 0.03, typical: 0.05, usualMax: 0.07, max: 0.1 };
/** Медиана зарегистрированных сделок ÷ средняя цена объявлений: Алматы 0,83, Шымкент 0,85, Астана 0,87. */
export const DEAL_TO_ASK = 0.85;

/** Коэффициенты модели НБРК: логарифм цены 1 м², база — панельный дом, средний этаж. */
interface Model {
  brick: number;
  monolith: number;
  age: Record<Material, number>;
  first: number;
  top: number;
  ceilingPerM: number;
  dorm: number;
  building: number;
}
export const MODELS: Record<ModelId, Model> = {
  kz: { brick: 0.0248, monolith: 0.0993, age: { panel: -0.0029, brick: -0.0031, monolith: -0.0087 }, first: -0.0693, top: -0.113, ceilingPerM: 0.194, dorm: -0.1474, building: -0.1235 },
  // brick в Астане и поправка возраста кирпича в Алматы статистически незначимы — не учитываются
  astana: { brick: 0, monolith: 0.118, age: { panel: -0.0023, brick: -0.0037, monolith: -0.0142 }, first: -0.0484, top: -0.0619, ceilingPerM: 0.5917, dorm: -0.1296, building: -0.1569 },
  almaty: { brick: 0.0466, monolith: 0.0316, age: { panel: -0.0017, brick: -0.0017, monolith: -0.0046 }, first: -0.025, top: -0.0482, ceilingPerM: 0.3175, dorm: -0.0275, building: -0.1164 },
};
/** Средняя квартира выборки: доля типа дома и медианный возраст (раздел 3.1 той же статьи). */
const SAMPLE: Record<Material, { share: number; age: number }> = {
  panel: { share: 0.249, age: 44 },
  brick: { share: 0.375, age: 15 },
  monolith: { share: 0.354, age: 5 },
};
/** Дальше этих возрастов линейная модель не работает: монолита старше 25 лет в выборке почти нет. */
const MAX_AGE: Record<Material, number> = { panel: 65, brick: 65, monolith: 25 };
export const CEILING_M: Record<Ceiling, number> = { low: 2.5, mid: 2.7, high: 3 };
const CEILING_REF = 2.7;

/** Обычное жилое состояние = 1. Черновая — без чистовой отделки, она добавляет к цене 12–15%. */
export const REPAIR_COEF: Record<Repair, number> = { rough: 0.88, old: 0.94, normal: 1, fresh: 1.05 };

/** Коэффициент до сотых: на странице он показан ровно таким, какой участвует в расчёте. */
const coef = (log: number) => Math.round(Math.exp(log) * 100) / 100;

const wallLog = (m: Model, material: Material, age: number) =>
  (material === 'panel' ? 0 : m[material]) + m.age[material] * Math.min(age, MAX_AGE[material]);

const typicalLog = (m: Model) => {
  const types: Material[] = ['panel', 'brick', 'monolith'];
  const total = types.reduce((s, k) => s + SAMPLE[k].share, 0);
  return types.reduce((s, k) => s + SAMPLE[k].share * wallLog(m, k, SAMPLE[k].age), 0) / total;
};

export interface FlatInput {
  cityId: string;
  /** Пусто — средняя по городу */
  districtId?: string;
  zone?: Zone;
  area: number;
  floor: number;
  totalFloors: number;
  material: Material;
  year: number;
  repair: Repair;
  ceiling?: Ceiling;
  dorm?: boolean;
  parking?: boolean;
}

export const findCity = (id: string) => HOUSING_CITIES.find((c) => c.id === id) ?? HOUSING_CITIES[0];
export const parkingPrice = (c: HousingCity) => c.parking ?? Math.round((c.ask * 5) / 100000) * 100000;
/** До 100 тыс. ₸: точнее по средним ценам не бывает. */
// Сначала до целых тенге: 35 000 000 × (1 − 0,07) в JS чуть меньше 32 550 000, и половина уходила вниз
export const round100k = (n: number) => Math.round(Math.round(n) / 100000) * 100000;

export function estimateFlat(i: FlatInput) {
  const city = findCity(i.cityId);
  const m = MODELS[city.model];
  const district = city.districts?.find((d) => d.id === i.districtId);
  const base = district ? district.ask : city.districts ? city.ask : city.ask * ZONE_COEF[i.zone ?? 'middle'];
  const building = i.year > PRICE_YEAR;
  const age = Math.max(0, PRICE_YEAR - i.year);
  const coefs = {
    house: coef(wallLog(m, i.material, age) - typicalLog(m) + (building ? m.building : 0)),
    floor: coef(i.floor === 1 ? m.first : i.floor === i.totalFloors ? m.top : 0),
    ceiling: coef(m.ceilingPerM * (CEILING_M[i.ceiling ?? 'mid'] - CEILING_REF)),
    repair: REPAIR_COEF[i.repair],
    dorm: i.dorm ? coef(m.dorm) : 1,
  };
  const total = coefs.house * coefs.floor * coefs.ceiling * coefs.repair * coefs.dorm;
  const parking = i.parking ? parkingPrice(city) : 0;
  const ask = base * i.area * total + parking;
  return {
    city, district, base, building, coefs, total, parking,
    ...levels(ask, DEAL_TO_ASK),
    perM2: Math.round((base * total * (1 - HAGGLE.typical)) / 1000) * 1000,
  };
}

function levels(exact: number, lowShare: number) {
  const ask = round100k(exact); // остальные уровни — от показанной суммы, чтобы их можно было проверить на калькуляторе
  return {
    /** Цена для объявления */
    ask,
    /** Вероятная цена сделки: объявление минус обычный торг */
    market: round100k(ask * (1 - HAGGLE.typical)),
    /** Нижняя граница */
    low: round100k(ask * lowShare),
    /** С какой цены разумно начинать торг покупателю */
    offer: round100k(ask * (1 - HAGGLE.usualMax)),
  };
}

export interface Analogue { price: number; area: number }

/** Оценка по похожим объявлениям: от пяти штук крайние отбрасываются, остальные усредняются. */
export function estimateByAnalogues(list: Analogue[], area: number, floor: FloorShift, repair: Repair, cityId = 'almaty') {
  const all = list.filter((a) => a.price > 0 && a.area > 0).map((a) => a.price / a.area).sort((x, y) => x - y);
  if (!all.length || area <= 0) return null;
  const used = all.length >= 5 ? all.slice(1, -1) : all;
  const avg = used.reduce((s, x) => s + x, 0) / used.length;
  const m = MODELS[findCity(cityId).model];
  const floorCoef = coef(floor === 'first' ? m.first : floor === 'top' ? m.top : 0);
  const ask = avg * area * floorCoef * REPAIR_COEF[repair];
  return {
    count: all.length, usedCount: used.length, avg, floorCoef, repairCoef: REPAIR_COEF[repair],
    spread: used[0] > 0 ? used[used.length - 1] / used[0] - 1 : 0,
    ...levels(ask, 1 - HAGGLE.max),
    perM2: Math.round((avg * floorCoef * REPAIR_COEF[repair] * (1 - HAGGLE.typical)) / 1000) * 1000,
  };
}

/** Отчёт оценщика, ₸: квартира и дом (nur.kz, kn.kz, ui.kz, ocenkavalmaty.kz, 2026) */
export const APPRAISAL = { flatMin: 15000, flatMax: 40000, houseMin: 30000, houseMax: 50000 };

/** Пример страницы — он же состояние калькулятора при загрузке. */
export const EXAMPLE_FLAT: FlatInput = {
  cityId: 'almaty', districtId: 'auezov', zone: 'middle', area: 60, floor: 5, totalFloors: 9, material: 'brick', year: 2015, repair: 'normal', ceiling: 'mid',
};
export const EXAMPLE_SHYMKENT: FlatInput = {
  cityId: 'shymkent', zone: 'middle', area: 45, floor: 3, totalFloors: 12, material: 'monolith', year: 2023, repair: 'rough', ceiling: 'mid',
};
export const EXAMPLE_ASTANA: FlatInput = {
  cityId: 'astana', districtId: 'esil', area: 90, floor: 12, totalFloors: 16, material: 'monolith', year: 2021, repair: 'fresh', ceiling: 'mid', parking: true,
};
/** Пять похожих квартир для режима «По похожим объявлениям» (условные). */
export const EXAMPLE_ANALOGUES: Analogue[] = [
  { price: 39000000, area: 52 },
  { price: 41500000, area: 58 },
  { price: 44000000, area: 60 },
  { price: 37500000, area: 50 },
  { price: 48000000, area: 62 },
];

const NBSP = String.fromCharCode(160);
const n = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
const thousand = (x: number) => String(Math.round(x / 1000));
const mln = (x: number) => (Math.round(x / 100000) / 10).toFixed(1).replace('.', ',');
const c = findCity;
const example = estimateFlat(EXAMPLE_FLAT);
const shymkent = estimateFlat(EXAMPLE_SHYMKENT);
const astana = estimateFlat(EXAMPLE_ASTANA);
const c2 = (x: number) => x.toFixed(2).replace('.', ',');

/** Значения для текстов ({{…}} в calculators.json, примеры, быстрый ответ, description). */
export const housingVars = {
  hpAlmAsk: thousand(c('almaty').ask),
  hpAstAsk: thousand(c('astana').ask),
  hpShyAsk: thousand(c('shymkent').ask),
  hpKarAsk: thousand(c('karaganda').ask),
  hpAlmBns: thousand(c('almaty').bns),
  hpAstBns: thousand(c('astana').bns),
  hpShyBns: thousand(c('shymkent').bns),
  hpKzBns: thousand(BNS_KZ.bns),
  hpAlmNew: thousand(c('almaty').bnsNew),
  hpAstNew: thousand(c('astana').bnsNew),
  hpAlmDeal: thousand(c('almaty').deal as number),
  hpAstDeal: thousand(c('astana').deal as number),
  hpShyDeal: thousand(c('shymkent').deal as number),
  hpFeeFlat: `${thousand(APPRAISAL.flatMin)}–${thousand(APPRAISAL.flatMax)}`,
  hpFeeHouse: `${thousand(APPRAISAL.houseMin)}–${thousand(APPRAISAL.houseMax)}`,
  hpExAsk: mln(example.ask),
  hpExMarket: mln(example.market),
  hpExLow: mln(example.low),
  hpExArea: `${EXAMPLE_FLAT.area}${NBSP}м²`,
  hpEx1Base: thousand(example.base),
  hpEx1House: c2(example.coefs.house),
  hpEx2House: c2(shymkent.coefs.house),
  hpEx2Ask: mln(shymkent.ask),
  hpEx2Market: mln(shymkent.market),
  hpEx2Low: mln(shymkent.low),
  hpEx3Base: thousand(astana.base),
  hpEx3House: c2(astana.coefs.house),
  hpEx3Ask: mln(astana.ask),
  hpEx3Market: mln(astana.market),
  hpEx3Low: mln(astana.low),
};
export const formatTenge = (x: number) => `${n(x)}${NBSP}₸`;
