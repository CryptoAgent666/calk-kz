/**
 * Утепление: норма, климат, материалы, расчёт — общие для калькулятора (InsulationCalculator)
 * и разбора (data/guides/insulation.ts). Импортирует только соседние модули данных без импортов.
 *
 * Прочитано 26.12.2026 (PDF фонда НТД, new-shop.ksm.kz/media/egfntd/ntdgo/):
 * - СН РК 2.04-07-2022: п. 1.1–1.4 (кому обязательно), п. 6.1, табл. 1–4 — базовое R = a·ГСОП + b;
 * - СП РК 2.04-107-2022: п. 6.1.1 (m_р = 1), 6.1.2 (ГСОП), 5.2.1 (изнутри утеплять не рекомендуется),
 *   5.2.9 и прил. Ф (однородность), табл. 2 (условия эксплуатации А для сухой зоны и нормального режима),
 *   прил. А (λ материалов), табл. Е.2 (α наружной поверхности), прил. Ш (точка росы);
 * - СП РК 2.04-01-2017*, табл. 3.1* (изм. 13.05.2025 № 71-НҚ) — читать рендером страниц 62–65, не pdftotext.
 *
 * Цены — предложения на satu.kz и расчётный индекс sadi.kz/ceny/uteplitel/almaty, 26.12.2026:
 * - пенопласт М25 1×2 м: 2 000 ₸ за лист 50 мм, 4 000 — за 100 мм; ППС-25 — 20 100 ₸/м³ (дорогие — 33 000);
 * - минвата лёгкая (35–50 кг/м³): Izoterm П-35 — 19 500 ₸/м³, Роклайт 0,288 м³ — 6 500–8 640 ₸ за упаковку;
 * - минвата фасадная (от 130 кг/м³): 38 900 (SADI), 43 400–67 200 (Технофас, Izoterm П-175, Isover Фасад-Мастер);
 * - стекловата URSA Geo Лайт 0,75 м³ — 10 980 ₸, без марки — от 6 500 за 15 м²;
 * - XPS: 36 500 (SADI, Пеноплэкс 5,55 м²) … 57 700 (Комфорт 0,208 м³ за 12 000);
 * - PIR: 102 400 (Logicpir Баня 0,176 м³ за 18 016) … 195 000 (Балкон 30 мм);
 * - эковата — 300 ₸/кг; работа по мокрому фасаду — 6 700–7 900 ₸/м² (sadi.kz/rascenki/fasadnye-raboty/almaty);
 *   клей 25 кг — 2 185–4 676 ₸, сетка — 170–185 ₸/м², дюбель — 25–40 ₸, «короед» 25 кг — 5 500–7 600 ₸.
 */
import { GAS_TARIFFS } from './gasTariffs';
import { HEAT_FUELS } from './heatFuels';
import { HEATING_TARIFFS } from './heatingTariffs';

export interface InsulationCity {
  id: string;
  ru: string;
  kk: string;
  /** Самая холодная пятидневка обеспеченностью 0,92, °C */
  cold: number;
  /** Отопительный период (сутки со средней ≤ 8 °C): дней и средняя температура */
  days: number;
  avg: number;
}

/** В табл. 3.1* у Петропавловска средняя −5,0 °C спорит с соседними графами (должно быть около −7): берём как опубликовано. */
export const CITIES: InsulationCity[] = [
  { id: 'aktau', ru: 'Актау', kk: 'Ақтау', cold: -14.9, days: 145, avg: 1.9 },
  { id: 'aktobe', ru: 'Актобе', kk: 'Ақтөбе', cold: -29.9, days: 199, avg: -6.2 },
  { id: 'almaty', ru: 'Алматы', kk: 'Алматы', cold: -20.1, days: 164, avg: 0.4 },
  { id: 'astana', ru: 'Астана', kk: 'Астана', cold: -31.2, days: 209, avg: -6.3 },
  { id: 'atyrau', ru: 'Атырау', kk: 'Атырау', cold: -24.9, days: 172, avg: -1.5 },
  { id: 'balkhash', ru: 'Балхаш', kk: 'Балқаш', cold: -27.5, days: 187, avg: -4.8 },
  { id: 'zhezkazgan', ru: 'Жезказган', kk: 'Жезқазған', cold: -29.6, days: 193, avg: -5.6 },
  { id: 'karaganda', ru: 'Караганда', kk: 'Қарағанды', cold: -28.9, days: 207, avg: -4.8 },
  { id: 'kokshetau', ru: 'Кокшетау', kk: 'Көкшетау', cold: -33.7, days: 214, avg: -6.0 },
  { id: 'konaev', ru: 'Конаев', kk: 'Қонаев', cold: -23.6, days: 160, avg: 0.5 },
  { id: 'kostanay', ru: 'Костанай', kk: 'Қостанай', cold: -33.5, days: 204, avg: -7.1 },
  { id: 'kyzylorda', ru: 'Кызылорда', kk: 'Қызылорда', cold: -23.44, days: 164, avg: -0.9 },
  { id: 'pavlodar', ru: 'Павлодар', kk: 'Павлодар', cold: -34.6, days: 205, avg: -8.1 },
  { id: 'petropavl', ru: 'Петропавловск', kk: 'Петропавл', cold: -34.8, days: 218, avg: -5.0 },
  { id: 'ridder', ru: 'Риддер', kk: 'Риддер', cold: -32.0, days: 223, avg: -2.9 },
  { id: 'semey', ru: 'Семей', kk: 'Семей', cold: -35.7, days: 200, avg: -6.9 },
  { id: 'taldykorgan', ru: 'Талдыкорган', kk: 'Талдықорған', cold: -25.3, days: 172, avg: -1.5 },
  { id: 'taraz', ru: 'Тараз', kk: 'Тараз', cold: -21.1, days: 160, avg: 1.7 },
  { id: 'turkestan', ru: 'Туркестан', kk: 'Түркістан', cold: -20.6, days: 148, avg: 1.0 },
  { id: 'uralsk', ru: 'Уральск', kk: 'Орал', cold: -29.6, days: 193, avg: -4.6 },
  { id: 'oskemen', ru: 'Усть-Каменогорск', kk: 'Өскемен', cold: -37.3, days: 202, avg: -7.2 },
  { id: 'shymkent', ru: 'Шымкент', kk: 'Шымкент', cold: -14.3, days: 136, avg: 2.1 },
  { id: 'ekibastuz', ru: 'Экибастуз', kk: 'Екібастұз', cold: -32.8, days: 205, avg: -6.8 },
];
/** Казахский алфавитный порядок без Intl: в ICU без казахской локали localeCompare('kk') даёт другой */
const KK_ALPHABET = 'аәбвгғдеёжзийкқлмнңоөпрстуұүфхһцчшщъыіьэюя';
const kkKey = (s: string) => [...s.toLowerCase()].map((ch) => String.fromCharCode(65 + KK_ALPHABET.indexOf(ch))).join('');
const CITIES_KK = [...CITIES].sort((a, b) => (kkKey(a.kk) < kkKey(b.kk) ? -1 : 1));
export const citiesFor = (kk: boolean) => (kk ? CITIES_KK : CITIES);
export const cityById = (id: string) => CITIES.find((c) => c.id === id) ?? CITIES[2];

/** t_в по ГОСТ 30494: 21 °C, где пятидневка −31 °C и ниже, иначе 20 °C */
export const indoorTemp = (c: InsulationCity) => (c.cold <= -31 ? 21 : 20);
/** Градусо-сутки: ГСОП = (t_в − t_от) × z_от */
export const degreeDays = (c: InsulationCity) => (indoorTemp(c) - c.avg) * c.days;

export type Construction = 'wall' | 'frame' | 'attic' | 'roof' | 'floor';
export const CONSTRUCTIONS: Construction[] = ['wall', 'frame', 'attic', 'roof', 'floor'];

/** СН РК 2.04-07-2022, табл. 4, жилые здания: стены; покрытия; перекрытия чердачные и над подпольями */
const NORM: Record<Construction, { a: number; b: number }> = {
  wall: { a: 0.00035, b: 1.4 },
  frame: { a: 0.00035, b: 1.4 },
  roof: { a: 0.0005, b: 2.2 },
  attic: { a: 0.00045, b: 1.9 },
  floor: { a: 0.00045, b: 1.9 },
};
export const requiredR = (c: InsulationCity, construction: Construction) => NORM[construction].a * degreeDays(c) + NORM[construction].b;

export const ALPHA_IN = 8.7; // СН РК, табл. 3
/** СП РК, табл. Е.2: стены и покрытия — 23, чердачное перекрытие — 12, над холодным подпольем с продухами — 17 */
const ALPHA_OUT: Record<Construction, number> = { wall: 23, frame: 23, roof: 23, attic: 12, floor: 17 };
const surfaceR = (construction: Construction) => 1 / ALPHA_IN + 1 / ALPHA_OUT[construction];

export type BaseId =
  | 'brickSolid' | 'brickHollow' | 'gasBlock' | 'claydite' | 'panel' | 'concrete' | 'wood'
  | 'boards' | 'slab' | 'bare' | 'own';

export interface BaseLayer {
  id: BaseId;
  /** λ при условиях А (СП РК, прил. А), Вт/(м·°C) */
  lambda: number;
  /** Варианты толщины, мм */
  thickness: number[];
}

export const BASES: Record<BaseId, BaseLayer> = {
  brickSolid: { id: 'brickSolid', lambda: 0.7, thickness: [250, 380, 510, 640] }, // № 206
  brickHollow: { id: 'brickHollow', lambda: 0.52, thickness: [250, 380, 510, 640] }, // № 214
  gasBlock: { id: 'gasBlock', lambda: 0.18, thickness: [200, 300, 400] }, // D500 — между № 201 (D400: 0,14) и № 200 (D600: 0,22)
  claydite: { id: 'claydite', lambda: 0.33, thickness: [190, 390] }, // № 150, 1000 кг/м³
  panel: { id: 'panel', lambda: 0.44, thickness: [300, 350] }, // № 149, керамзитобетон 1200 кг/м³
  concrete: { id: 'concrete', lambda: 1.92, thickness: [160, 200, 250] }, // № 225
  wood: { id: 'wood', lambda: 0.14, thickness: [100, 150, 200] }, // № 218, сосна поперёк волокон
  boards: { id: 'boards', lambda: 0.14, thickness: [25, 40, 50] },
  slab: { id: 'slab', lambda: 1.92, thickness: [160, 220] },
  bare: { id: 'bare', lambda: 1, thickness: [0] },
  own: { id: 'own', lambda: 1, thickness: [0] },
};
export const BASE_OPTIONS: Record<Construction, BaseId[]> = {
  wall: ['brickSolid', 'brickHollow', 'gasBlock', 'claydite', 'panel', 'concrete', 'wood', 'own'],
  frame: ['bare'],
  attic: ['boards', 'slab', 'own'],
  roof: ['bare'],
  floor: ['boards', 'slab', 'own'],
};
export const DEFAULT_THICKNESS: Partial<Record<BaseId, number>> = { brickSolid: 380, brickHollow: 380, gasBlock: 300, claydite: 390, panel: 300, concrete: 200, wood: 150, boards: 40, slab: 220 };

/** R конструкции без нового утеплителя: слой + теплоотдача поверхностей */
export const baseR = (construction: Construction, base: BaseId, mm: number, ownR = 0) =>
  base === 'own' ? ownR : surfaceR(construction) + (base === 'bare' ? 0 : mm / 1000 / BASES[base].lambda);

export type Material = 'eps' | 'woolFacade' | 'woolLight' | 'glassWool' | 'xps' | 'pir' | 'ecowool';
export interface MaterialSpec {
  /** λ при условиях А, Вт/(м·°C) */
  lambda: number;
  /** ₸/м³ */
  price: number;
  /** Шаг толщины, мм */
  step: number;
  /** Толщины, которых нет в продаже */
  skip?: number[];
  /** Наибольшая толщина одного слоя, мм */
  maxLayer: number;
  /** Чем продают: листы и плиты (м²), упаковки (м³) или вес (кг/м³) */
  unit: { kind: 'sheet' | 'plate' | 'pack' | 'roll' | 'kg'; size: number };
}
export const MATERIALS: Record<Material, MaterialSpec> = {
  eps: { lambda: 0.04, price: 20000, step: 10, maxLayer: 100, unit: { kind: 'sheet', size: 2 } }, // № 5, 24 кг/м³; лист 1×2 м
  woolFacade: { lambda: 0.043, price: 55000, step: 50, maxLayer: 100, unit: { kind: 'plate', size: 0.72 } }, // № 51, 140–175 кг/м³; 1200×600
  woolLight: { lambda: 0.042, price: 24000, step: 50, maxLayer: 50, unit: { kind: 'pack', size: 0.288 } }, // № 54, 25–50 кг/м³; 8 плит по 50 мм
  glassWool: { lambda: 0.048, price: 14500, step: 50, maxLayer: 50, unit: { kind: 'roll', size: 0.75 } }, // № 62, 15 кг/м³; 15 м² × 50 мм
  xps: { lambda: 0.031, price: 42000, step: 10, skip: [70, 90], maxLayer: 100, unit: { kind: 'plate', size: 0.693 } }, // № 6–13; 1185×585
  pir: { lambda: 0.023, price: 150000, step: 10, maxLayer: 100, unit: { kind: 'plate', size: 0.702 } }, // нет в СП РК, данные производителей; 1190×590
  ecowool: { lambda: 0.04, price: 15000, step: 10, maxLayer: 500, unit: { kind: 'kg', size: 50 } }, // 300 ₸/кг × 50 кг/м³; нет в СП РК
};
export const MATERIAL_OPTIONS: Record<Construction, Material[]> = {
  wall: ['eps', 'woolFacade', 'woolLight', 'xps', 'pir'],
  frame: ['woolLight', 'glassWool', 'ecowool'],
  attic: ['woolLight', 'glassWool', 'ecowool', 'eps', 'xps'],
  roof: ['woolLight', 'glassWool', 'ecowool', 'pir'],
  floor: ['woolLight', 'glassWool', 'xps', 'eps', 'ecowool'],
};

/** Стойки каркаса и стропила: доска 50 мм через 600 мм — дерево занимает 1/12 площади слоя */
const STUD_SHARE = 50 / 600;
const WOOD_LAMBDA = 0.14;
const withStuds = (construction: Construction, lambda: number) =>
  construction === 'frame' || construction === 'roof' ? lambda * (1 - STUD_SHARE) + WOOD_LAMBDA * STUD_SHARE : lambda;
/** λ слоя с учётом дерева между плитами */
export const layerLambda = (construction: Construction, material: Material) => withStuds(construction, MATERIALS[material].lambda);

/** λ утеплителя, который уже лежит: как у лёгкой стекловаты 11 кг/м³ (СП РК, прил. А) — с запасом на усадку */
const OLD_LAMBDA = 0.05;
export const existingR = (construction: Construction, mm: number) => mm / 1000 / withStuds(construction, OLD_LAMBDA);

/** Коэффициент однородности фасада из примера СП РК 2.04-107-2022, прил. Ф: 250 мм кирпича + 150 мм минваты, дюбели, откосы окон */
export const FACADE_UNIFORMITY = 0.73;

/** Запас на подрезку */
export const WASTE = 0.05;
/** Мокрый фасад, ₸/м²: работа (SADI.KZ, Алматы) и клей, сетка, дюбели, штукатурка (Satu) */
export const FACADE_LABOUR = 7900;
export const FACADE_SYSTEM = 2500;
export const defaultFinish = (construction: Construction, material: Material) =>
  construction === 'wall' && material !== 'woolLight' ? FACADE_LABOUR + FACADE_SYSTEM : 0;

/** Температура, ниже которой на поверхности выпадает роса при влажности 55% (СП РК, прил. Ш) */
export const dewPoint = (c: InsulationCity) => (indoorTemp(c) === 21 ? 11.6 : 10.7);
/** Температура внутренней поверхности в самую холодную пятидневку */
export const surfaceTemp = (c: InsulationCity, r: number) => indoorTemp(c) - (indoorTemp(c) - c.cold) / (r * ALPHA_IN);

export type Fuel = 'gas' | 'coal' | 'electric' | 'central';
export const FUELS: Fuel[] = ['gas', 'coal', 'electric', 'central'];
/** Тепла с единицы топлива, кВт·ч: м³ газа, кг угля, кВт·ч, Гкал */
export const FUEL_HEAT: Record<Fuel, number> = {
  gas: HEAT_FUELS.gas.kwhPerUnit * HEAT_FUELS.gas.eff,
  coal: HEAT_FUELS.coal.kwhPerUnit * HEAT_FUELS.coal.eff,
  electric: HEAT_FUELS.electric.kwhPerUnit * HEAT_FUELS.electric.eff,
  central: 1163,
};
/** Цена единицы топлива в городе; где тарифа города нет — среднее */
export const fuelPrice = (fuel: Fuel, cityId: string): number => {
  if (fuel === 'gas') return (GAS_TARIFFS.find((c) => c.id === cityId) ?? GAS_TARIFFS[GAS_TARIFFS.length - 1]).tariffPerCubicMeter;
  if (fuel === 'central') return (HEATING_TARIFFS.find((c) => c.id === cityId) ?? HEATING_TARIFFS[HEATING_TARIFFS.length - 1]).tariffPerGcal;
  return HEAT_FUELS[fuel].price;
};

/** Ближайшая толщина из продажи, не меньше нужной; 1e-6 — от ошибки плавающей точки, когда толщина ровно на границе шага */
export const roundUp = (exact: number, material: Material) => {
  const { step, skip } = MATERIALS[material];
  let mm = Math.ceil(exact / step - 1e-6) * step;
  while (skip?.includes(mm)) mm += step;
  return mm;
};
/** Толщины для выбора и для таблицы сравнения */
export const THICKNESSES = [30, 50, 80, 100, 120, 150, 200, 250, 300];
export const thicknessOptions = (material: Material) => THICKNESSES.filter((mm) => mm % MATERIALS[material].step === 0);

export interface InsulationInput {
  city: InsulationCity;
  construction: Construction;
  /** R без нового утеплителя */
  before: number;
  material: Material;
  area: number;
  /** Толщина, мм; без неё — по норме */
  thickness?: number;
  /** Учесть дюбели, откосы и перекрытия коэффициентом 0,73 */
  bridges?: boolean;
  /** ₸/м³ */
  price?: number;
  /** Работа и отделка, ₸/м² */
  finish: number;
  /** ₸ за кВт·ч тепла */
  heatCost: number;
}

export interface InsulationResult {
  required: number;
  before: number;
  /** Толщина по формуле и по прайсу, мм */
  exact: number;
  thickness: number;
  after: number;
  meetsNorm: boolean;
  volume: number;
  units: number;
  layers: number;
  materialCost: number;
  finishCost: number;
  /** кВт·ч за отопительный период */
  lossBefore: number;
  lossAfter: number;
  saving: number;
}

export function insulate(p: InsulationInput): InsulationResult {
  const spec = MATERIALS[p.material];
  const lambda = layerLambda(p.construction, p.material);
  const uniformity = p.bridges ? FACADE_UNIFORMITY : 1;
  const required = requiredR(p.city, p.construction);
  const exact = p.before >= required ? 0 : (required / uniformity - p.before) * lambda * 1000;
  const thickness = p.thickness ?? roundUp(exact, p.material);
  const after = thickness > 0 ? (p.before + thickness / 1000 / lambda) * uniformity : p.before;
  const volume = p.area * (thickness / 1000) * (1 + WASTE);
  const layers = Math.ceil(thickness / spec.maxLayer);
  const { kind, size } = spec.unit;
  const units = thickness === 0 ? 0
    : kind === 'kg' ? volume * size
      : kind === 'pack' || kind === 'roll' ? Math.ceil(volume / size - 1e-6)
        : Math.ceil((p.area * (1 + WASTE)) / size - 1e-6) * layers;
  const season = (p.area * degreeDays(p.city) * 24) / 1000;
  const lossBefore = season / p.before;
  const lossAfter = season / after;
  return {
    required, before: p.before, exact, thickness, after,
    meetsNorm: after >= required - 1e-9,
    volume, units, layers,
    materialCost: volume * (p.price ?? spec.price),
    finishCost: thickness > 0 ? p.area * p.finish : 0,
    lossBefore, lossAfter,
    saving: (lossBefore - lossAfter) * p.heatCost,
  };
}

/** Пример страницы: стена в полтора кирпича в Алматы, 100 м², пенопласт, газ */
export const EXAMPLE = { city: 'almaty', construction: 'wall' as Construction, base: 'brickSolid' as BaseId, mm: 380, material: 'eps' as Material, area: 100, fuel: 'gas' as Fuel };
