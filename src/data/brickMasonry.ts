/**
 * Кладка из кирпича и блоков: расход, раствор, клей, дом целиком.
 * Общий расчёт калькулятора и разбора «на цифрах». Файл ничего не импортирует.
 *
 * Прочитано 26.12.2026:
 * - СП РК 5.03-107-2013, п. 4.7.1.3 — швы 12 мм (горизонтальный) и 10 мм (вертикальный); п. 4.7.6.4 — шов на клею 2 мм
 *   (пункт о силикатных блоках, отдельного для газобетона в СП РК нет);
 * - ГОСТ 530-2012, табл. 2–3 — размеры и форматы; камень 2,1НФ («двойной кирпич») бывает только пустотелым;
 * - ТНКСН РК 8.07-06-2019, табл. 3–6 — контроль расхода: перегородка в полкирпича из утолщённого — 3 850 шт на 100 м²
 *   (здесь 38,5 шт/м²), стена — 1 208 шт на 4 м³; раствора карта закладывает больше (0,28 м³ на 1 м³), клея — 25 кг на 1 м³;
 * - техописание Ceresit CT 21 — 1,2–1,4 кг сухого клея на 1 м² шва на каждый мм толщины.
 *
 * Цены (26.12.2026; обновлять вместе с таблицей цен в guides/brick.ts и FAQ a7, a9):
 * - satu.kz, 390 предложений: лицевой 1НФ — медиана 430 ₸ (50 предложений, 230–550), 0,7НФ — 305 (32, 140–410),
 *   0,5НФ — 245 (25, 190–360), полуторный 110, силикатный полуторный 100, керамзитоблок 320–450, газоблок 600×300×200 — 890–950,
 *   Ecoton D500 — 30 750 ₸/м³;
 * - sadi.kz/ceny (расчётный индекс, Алматы, 25.12.2026): одинарный М100 — 78, М125–М150 — 92, полуторный — 105, силикатный — 88,
 *   газоблок — 36 000 ₸/м³, клей 25 кг — 1 650, цемент М400 50 кг — 2 150–2 450; работа — см. LABOUR.
 *   Цены на двойной кирпич в каталогах не нашлось: 150 ₸ — ориентир.
 */

export type BrickType = 'single' | 'oneAndHalf' | 'double' | 'block' | 'gasBlock';
export type Masonry = 'brick' | 'block' | 'gasBlock';
export type FacingType = 'f05' | 'f07' | 'f1';

export const BRICK_TYPES: BrickType[] = ['single', 'oneAndHalf', 'double', 'block', 'gasBlock'];

/** Швы, м */
const JOINT_H = 0.012;
const JOINT_V = 0.01;
const JOINT_GLUE = 0.002;

/** Раствор для кирпича: геометрия швов + 10% на потери (заполнение пустот, подрезка) */
const BRICK_MORTAR_LOSS = 1.1;
export const CEMENT_KG_PER_M3 = 320;
export const SAND_KG_PER_M3 = 1200;
export const CEMENT_PRICE = 45; // ₸/кг — как в калькуляторе бетона (мешок 50 кг ≈ 2 250 ₸)
export const SAND_PRICE = 5; // ₸/кг
const GLUE_KG_PER_M2_MM = 1.4; // верхняя граница техописания
export const GLUE_BAG_KG = 25;
export const GLUE_BAG_PRICE = 1650;

interface Unit {
  /** мм */
  length: number;
  width: number;
  height: number;
  /** ₸/шт при указанной ширине */
  price: number;
}

const UNITS: Record<BrickType, Unit> = {
  single: { length: 250, width: 120, height: 65, price: 80 },
  oneAndHalf: { length: 250, width: 120, height: 88, price: 110 },
  double: { length: 250, width: 120, height: 140, price: 150 },
  block: { length: 390, width: 190, height: 188, price: 320 },
  gasBlock: { length: 600, width: 300, height: 200, price: 1100 }, // ≈ 30 600 ₸/м³
};

export const MASONRY: Record<BrickType, Masonry> = {
  single: 'brick', oneAndHalf: 'brick', double: 'brick', block: 'block', gasBlock: 'gasBlock',
};

/** Объёмный вес кладки, кг/м³ */
const DENSITY: Record<BrickType, number> = { single: 1800, oneAndHalf: 1800, double: 1500, block: 1200, gasBlock: 500 };
const FACING_DENSITY = 1500;

export interface WallOption {
  mm: number;
  /** Сколько изделий в толщине стены */
  across: number;
  /** Ключ подписи brick.thicknessLabels.*; без него подпись «N мм» */
  label?: string;
}

export const WALLS: Record<Masonry, WallOption[]> = {
  // n × 120 мм + продольные швы по 10 мм
  brick: [
    { mm: 120, across: 1, label: 'half' },
    { mm: 250, across: 2, label: 'one' },
    { mm: 380, across: 3, label: 'oneAndHalf' },
    { mm: 510, across: 4, label: 'two' },
  ],
  // 90 мм — перегородочный блок; 390 мм — два блока по 190 с продольным швом 10 мм
  block: [
    { mm: 90, across: 1 },
    { mm: 190, across: 1, label: 'block190' },
    { mm: 390, across: 2, label: 'block390' },
  ],
  // Газоблок кладут в один ряд: ширину блока берут по толщине стены, лицо 600 × 200 мм
  gasBlock: [100, 150, 200, 250, 300, 375, 400].map((mm) => ({ mm, across: 1 })),
};

/** Перегородки в режиме «Дом» */
export const PARTITION_MM: Record<Masonry, number> = { brick: 120, block: 90, gasBlock: 100 };

/** Лицевой кирпич: лицо у всех 250 × 65 мм, разная только ширина */
export const FACING: Record<FacingType, { width: number; price: number }> = {
  f05: { width: 60, price: 245 },
  f07: { width: 85, price: 305 },
  f1: { width: 120, price: 430 },
};
export const FACING_TYPES: FacingType[] = ['f05', 'f07', 'f1'];

/** Работа, ₸: [бригада от, компания] — sadi.kz/rascenki, Алматы, 25.12.2026 */
export const LABOUR = {
  wallM3: [18300, 21500],
  partitionM2: [3900, 4600],
  facingM2: [9800, 11500],
  gasM3: [14000, 16500],
} as const;

export const wallOption = (type: BrickType, mm: number): WallOption => {
  const options = WALLS[MASONRY[type]];
  return options.find((o) => o.mm === mm) ?? options[0];
};

/** Изделие под толщину стены: у газоблока и перегородочного блока меняется ширина */
export function unitFor(type: BrickType, mm: number): Unit {
  const unit = UNITS[type];
  const width = type === 'gasBlock' ? mm : type === 'block' && mm === 90 ? 90 : unit.width;
  return { ...unit, width, price: Math.round((unit.price * width) / unit.width) };
}

/** Изделий на 1 м² стены: каждое со швами занимает (длина + шов) × (высота + шов) */
export function perM2(type: BrickType, mm: number): number {
  const { length, height } = UNITS[type];
  const glue = type === 'gasBlock';
  return wallOption(type, mm).across / ((length / 1000 + (glue ? JOINT_GLUE : JOINT_V)) * (height / 1000 + (glue ? JOINT_GLUE : JOINT_H)));
}

export const perM3 = (type: BrickType, mm: number) => perM2(type, mm) / (mm / 1000);

/** Раствор, м³ на 1 м³ кладки: всё, что в стене не изделие, — шов. Для газоблока 0: его кладут на клей */
export function mortarPerM3(type: BrickType, mm: number): number {
  if (type === 'gasBlock') return 0;
  const u = unitFor(type, mm);
  const joints = 1 - (perM2(type, mm) * u.length * u.width * u.height) / 1e9 / (mm / 1000);
  return MASONRY[type] === 'brick' ? joints * BRICK_MORTAR_LOSS : joints;
}

/** Клей, кг на 1 м³ кладки: площадь швов (1/L + 1/H) × шов × расход. От толщины стены не зависит */
export function gluePerM3(type: BrickType): number {
  if (type !== 'gasBlock') return 0;
  const { length, height } = UNITS[type];
  return (1000 / length + 1000 / height) * JOINT_GLUE * 1000 * GLUE_KG_PER_M2_MM;
}

export interface Layer {
  area: number; // м²
  volume: number; // м³
  pieces: number;
  mortar: number; // м³
  glue: number; // кг
  weight: number; // кг
}

/** Слой кладки: площадь без проёмов → штуки (с запасом), раствор или клей, вес */
export function masonryLayer(type: BrickType, mm: number, area: number, reservePct: number): Layer {
  const volume = (area * mm) / 1000;
  return {
    area,
    volume,
    pieces: Math.ceil(area * perM2(type, mm) * (1 + reservePct / 100) - 1e-9),
    mortar: volume * mortarPerM3(type, mm),
    glue: volume * gluePerM3(type),
    weight: volume * DENSITY[type],
  };
}

export const FACING_PER_M2 = perM2('single', 120);

export function facingLayer(type: FacingType, area: number, reservePct: number): Layer {
  const width = FACING[type].width / 1000;
  const volume = area * width;
  const joints = 1 - FACING_PER_M2 * 0.25 * 0.065;
  return {
    area,
    volume,
    pieces: Math.ceil(area * FACING_PER_M2 * (1 + reservePct / 100) - 1e-9),
    mortar: volume * joints * BRICK_MORTAR_LOSS,
    glue: 0,
    weight: volume * FACING_DENSITY,
  };
}

export interface House {
  /** Наружные размеры, м */
  length: number;
  width: number;
  floors: number;
  /** Высота стен одного этажа, м */
  height: number;
  /** Окна и наружные двери на весь дом, м² */
  openings: number;
  /** Кирпичные фронтоны, м² */
  gables: number;
  /** Длина внутренних несущих стен и перегородок на один этаж, м (без дверных проёмов) */
  inner: number;
  partitions: number;
}

/** Дом по умолчанию: калькулятор, разбор, FAQ, примеры */
export const HOUSE: House & { outerMm: number; innerMm: number } = {
  length: 10, width: 10, floors: 1, height: 3, openings: 20, gables: 0, inner: 9, partitions: 15, outerMm: 380, innerMm: 250,
};
export const RESERVE = 5;

/**
 * Площади стен дома, м². Наружные — по осям: периметр минус четыре толщины, чтобы углы не посчитать дважды.
 * Облицовка — по наружному периметру плюс её собственные углы.
 */
export function houseAreas(h: House, outerMm: number, facing?: FacingType) {
  const t = outerMm / 1000;
  const wallHeight = h.floors * h.height;
  const perimeter = 2 * (h.length + h.width);
  const cut = (axis: number) => Math.max(0, axis * wallHeight - h.openings + h.gables);
  return {
    axis: perimeter - 4 * t,
    outer: cut(perimeter - 4 * t),
    inner: h.inner * wallHeight,
    partitions: h.partitions * wallHeight,
    facing: facing ? cut(perimeter + (4 * FACING[facing].width) / 1000) : 0,
    floorArea: h.length * h.width * h.floors,
  };
}

/** Раствор и клей → материалы и их цена */
export function binder(mortar: number, glue: number) {
  const cementKg = mortar * CEMENT_KG_PER_M3;
  const sandKg = mortar * SAND_KG_PER_M3;
  const glueBags = Math.max(0, Math.ceil(glue / GLUE_BAG_KG - 1e-9));
  return {
    cementKg,
    sandKg,
    glueBags,
    price: cementKg * CEMENT_PRICE + sandKg * SAND_PRICE + glueBags * GLUE_BAG_PRICE,
  };
}

/** Высота этажа к толщине несущей кирпичной стены в сейсмических районах — не больше 12 (СП РК 2.03-30-2017*, п. 9.9.19) */
export const SEISMIC_RATIO = 12;
