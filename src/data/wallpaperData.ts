/**
 * Обои: размеры рулонов, цены и раскрой. Общие данные калькулятора и разбора на странице.
 *
 * Прочитано 26.12.2026:
 * - ГОСТ 6810-2002 (принят и Казахстаном), п. 4.6: рулон не короче 10,05 м (допуск −1,5%), полезная ширина 530 ± 2 мм,
 *   другая ширина — по согласованию; прил. В — виды стыковки: свободная, прямая, смещённая («50/25»), встречная;
 * - 12.kz, 385 рулонов с 17 страниц каталога: 1,06 × 10,05 — медиана 10 990 ₸ (80% цен — 9 700–14 900), 0,53 × 10,05 бумажные
 *   и дуплекс — 1 150–3 550 (медиана 1 800), виниловые 0,53 — 2 950–4 500 (3 650), 1,06 × 25 — 10 200–16 285 (11 895);
 *   клей 250–300 г — 1 750–2 540 ₸;
 * - Quelyd «Спец-флизелин» (техописание): 300 г — до 40 м², под покраску 30–35; KLEO EXTRA: пачка — 35 м²;
 * - proff-remont.kz (Алматы): поклейка флизелиновых от 1 350, виниловых от 1 450 ₸/м², снятие старых от 515;
 *   naimi.kz: поклейка от 1 400 ₸/м².
 */
export type RollId = 'wide' | 'narrow' | 'long';
export type Pattern = 'none' | 'straight' | 'offset';
export type RoomMode = 'sides' | 'perimeter' | 'floor' | 'walls';

export interface Roll {
  /** м */
  width: number;
  /** м */
  length: number;
}

export const ROLLS: Record<RollId, Roll & { price: number }> = {
  wide: { width: 1.06, length: 10.05, price: 11_000 },
  narrow: { width: 0.53, length: 10.05, price: 1_800 },
  long: { width: 1.06, length: 25, price: 12_000 },
};
export const ROLL_IDS = Object.keys(ROLLS) as RollId[];
export const PATTERNS: Pattern[] = ['none', 'straight', 'offset'];
export const ROOM_MODES: RoomMode[] = ['sides', 'floor', 'perimeter', 'walls'];

/** Припуск на подрезку: по 5 см сверху и снизу, м */
export const TRIM = 0.1;
/** Комната по площади пола: длина в 1,4 раза больше ширины (например, 3,6 × 5 м) */
export const ROOM_RATIO = 1.4;
/** Сухой клей: пачка на 35 м² стен */
export const GLUE = { grams: 300, area: 35, price: 2_500 };
/** Поклейка, ₸ за м² стен */
export const LABOUR = 1_400;
export const EXAMPLE = { length: 4.5, width: 4, height: 2.7, floor: 18, repeat: 0.64 };

const EPS = 1e-9;

/** Периметр комнаты, если известна только площадь пола */
export const perimeterFromFloor = (area: number) => 2 * Math.sqrt(area) * (Math.sqrt(ROOM_RATIO) + 1 / Math.sqrt(ROOM_RATIO));

export interface Cut {
  /** Длина полосы с припуском, м */
  strip: number;
  /** Через сколько метров начинается следующая полоса: с рисунком — кратно раппорту, м */
  pitch: number;
  /** Полос из рулона, когда рисунок ложится удачно */
  most: number;
  /** Доля рулонов, в которых поместятся все `most` полос */
  share: number;
  /** Полос из рулона в среднем */
  average: number;
  /** Остаток после последней полосы (с рисунком — в среднем), м */
  tail: number;
}

/**
 * Раскрой рулона. Полосы с рисунком начинаются в одной и той же точке раппорта, поэтому шаг — длина полосы,
 * округлённая вверх до целого числа раппортов. При смещении 64/32 соседняя полоса сдвинута на полраппорта: шаг кратен
 * половине (если вышло целое число раппортов, чётные и нечётные полосы режут из разных рулонов).
 * Рисунок в рулоне начинается с любого места, до первой полосы пропадает от 0 до одного раппорта.
 * После последней полосы подгонять нечего — целый раппорт к каждой полосе не прибавляем.
 */
export function cutRoll(height: number, roll: Roll, pattern: Pattern, repeat: number): Cut | null {
  const strip = height + TRIM;
  if (height <= 0 || roll.width <= 0 || roll.length + EPS < strip) return null;
  const R = pattern === 'none' ? 0 : Math.max(0, repeat);
  const unit = pattern === 'offset' ? R / 2 : R;
  const pitch = unit > 0 ? Math.ceil(strip / unit - EPS) * unit : strip;
  const gaps = Math.floor((roll.length - strip) / pitch + EPS);
  const free = Math.max(0, roll.length - strip - gaps * pitch);
  const share = R > 0 ? Math.min(1, free / R) : 1;
  const average = gaps + share;
  if (average < 0.5) return null;
  return { strip, pitch, most: gaps + 1, share, average, tail: free - Math.min(free, R) / 2 };
}

export interface Need extends Cut {
  strips: number;
  rolls: number;
  /** Сколько целых полос останется */
  spare: number;
}

/** Рулоны на стены общей длиной `walls` м */
export function wallpaperFor(walls: number, height: number, roll: Roll, pattern: Pattern = 'none', repeat = 0): Need | null {
  const cut = cutRoll(height, roll, pattern, repeat);
  if (!cut || walls <= 0) return null;
  const strips = Math.ceil(walls / roll.width - EPS);
  const rolls = Math.ceil(strips / cut.average - EPS);
  return { ...cut, strips, rolls, spare: Math.max(0, Math.floor(rolls * cut.average + EPS) - strips) };
}

export const gluePacks = (area: number) => Math.ceil(area / GLUE.area - EPS);
