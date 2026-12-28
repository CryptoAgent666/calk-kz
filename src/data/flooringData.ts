// Напольные покрытия: размеры, цены и раскладка. Общий файл калькулятора и разбора.
//
// Цены — каталог 12.kz (Алматы), 28.12.2026, медианы: ламинат 32 класса 4 005 ₸/м² (26 моделей), 33 класса 5 330 (46), линолеум
// 3 350 (168 артикулов), керамогранит 60×60 — 3 612 (17), 120×60 — 4 990 (25), ковролин 3 480 (31), SPC 7 290 (4), паркетная
// доска 21 900–25 900 (2). Плинтус ПВХ 70 мм, 2,2 м — 1 200 ₸, подложка 3 мм — 5 140 ₸ за 10,5 м², плёнка 200 мкм — 4 420 ₸ за 10 м²,
// клей CM 11 Plus 25 кг — 3 650 ₸, затирка CE 33 2 кг — 2 250 ₸.
// Работа — Алматы, 12.2026: proff-remont.kz (ламинат 1 150, по диагонали 1 700, ёлочкой 2 400, плитка на пол 5 300, плинтус 455 ₸/м),
// kromvel.kz (ламинат от 1 400), profi.kz (от 1 500), naimi.kz (от 2 800; линолеум от 1 550), sadi.kz (керамогранит 60×60 — 5 200,
// линолеум и ПВХ-плитка с плинтусом — 2 400).
// Правила укладки — руководство Tarkett: зазор у стен не менее 8 мм; торцевые стыки соседних рядов — не ближе 20 см у ламината, 25 у SPC,
// 30 у паркетной доски; рулонные покрытия — плюс 5–10 см к размерам комнаты; под ламинат и паркет подложка обязательна, до 3 мм.
// Последний ряд уже 5 см не кладут (Quick-Step): подрезают первый, число рядов от этого не меняется.

export type Material = 'laminate' | 'vinyl' | 'parquet' | 'tile' | 'linoleum';
export type Laying = 'straight' | 'diagonal' | 'herringbone';
export const MATERIALS: Material[] = ['laminate', 'vinyl', 'parquet', 'tile', 'linoleum'];

export interface Piece { length: number; width: number; perPack: number }
/** Готовые размеры: длина и ширина в метрах, штук в упаковке */
export const SIZES: Record<Exclude<Material, 'linoleum'>, Piece[]> = {
  laminate: [{ length: 1.38, width: 0.191, perPack: 8 }, { length: 1.292, width: 0.193, perPack: 8 }, { length: 1.285, width: 0.192, perPack: 9 }],
  vinyl: [{ length: 1.22, width: 0.184, perPack: 10 }],
  parquet: [{ length: 1.116, width: 0.188, perPack: 8 }],
  tile: [
    { length: 0.6, width: 0.6, perPack: 4 }, { length: 1.2, width: 0.6, perPack: 2 },
    { length: 0.45, width: 0.45, perPack: 10 }, { length: 0.3, width: 0.3, perPack: 18 },
  ],
};

/** Цена покрытия, ₸/м² */
export const PRICE: Record<Material, number> = { laminate: 5_200, vinyl: 7_300, parquet: 22_000, tile: 3_600, linoleum: 3_350 };
/** Работа, ₸/м² */
export const LABOUR: Record<Material, number> = { laminate: 1_500, vinyl: 2_400, parquet: 4_000, tile: 5_200, linoleum: 1_550 };

export const UNDERLAY = { area: 10.5, price: 5_140 };
export const FILM = { area: 10, price: 4_420, overlap: 0.2 };
export const SKIRTING = { length: 2.2, price: 1_200, spare: 0.05 };
export const ADHESIVE = { bag: 25, price: 3_650 };
export const GROUT = { pack: 2, price: 2_250, density: 1.6 };

export const GAP = 0.01; // зазор у стены, м
export const MIN_PIECE = 0.3; // короче куски в ряд не ставят, м
const KERF = 0.003; // пропил, м
export const JOINT: Record<Exclude<Material, 'linoleum' | 'tile'>, number> = { laminate: 0.2, vinyl: 0.25, parquet: 0.3 };
export const TILE_JOINT = 0.002; // шов между плитками, м

/** Запас на брак и ошибки распила сверх раскладки, % */
export const SPARE: Record<Exclude<Material, 'linoleum'>, number> = { laminate: 3, vinyl: 3, parquet: 3, tile: 5 };
/** Ёлочку не раскладываем: запас к площади, % (инструкции производителей называют 15–20) */
export const HERRINGBONE = 20;

const EPS = 1e-9;
const MAX_ROWS = 2000;
const MAX_PIECES = 100_000; // длинный ряд из случайно введённого числа вешал страницу
const HIDDEN = 0.005; // полоску до 5 мм закроет плинтус, м
const ceil = (x: number) => Math.ceil(x - 1e-6);

export interface Row { from: number; pieces: { length: number; fresh: boolean }[]; width: number }
export interface Layout { count: number; rows: Row[]; lastRow: number }
interface Strip { from: number; to: number; width: number }

/**
 * Ряды досок с замком: обрезок конца ряда начинает следующий. Кусок с правым замком годится только в начало ряда,
 * с левым — только в конец; торцевые стыки соседних рядов не ближе joint.
 */
function layRows(strips: Strip[], P: number, joint: number): { count: number; rows: Row[] } {
  const starts: number[] = []; // куски с правым замком
  const ends: number[] = []; // куски с левым замком
  let count = 0;
  let previous: number | null = null; // место стыка в прошлом ряду
  const rows: Row[] = [];

  for (const { from, to, width } of strips) {
    const A = to - from;
    const pieces: Row['pieces'] = [];

    if (A <= P + EPS) { // ряд из одного куска, замки по торцам не нужны
      let k = -1;
      starts.forEach((o, j) => { if (o >= A - EPS && (k < 0 || o < starts[k])) k = j; });
      const source = k >= 0 ? starts.splice(k, 1)[0] : P;
      if (k < 0) count += 1;
      if (source - A - KERF > 0.05) starts.push(source - A - KERF);
      rows.push({ from, pieces: [{ length: A, fresh: k < 0 }], width });
      previous = null;
      continue;
    }

    const rest = (s: number) => {
      const full = Math.floor((A - s) / P + EPS);
      const end = A - s - full * P;
      return { full, end: end < 1e-6 ? 0 : end };
    };
    const fits = (s: number) => {
      const { end } = rest(s);
      if (end > 0 && end < MIN_PIECE - EPS) return false;
      if (previous === null) return true;
      const d = Math.abs(from + s - previous) % P;
      return Math.min(d, P - d) >= joint - EPS;
    };
    /** Самый длинный подходящий кусок не длиннее max */
    const longest = (max: number) => {
      for (let s = max; s >= MIN_PIECE - EPS; s -= 0.01) if (fits(s)) return s;
      return 0;
    };

    let best = -1;
    let bestCut = 0;
    starts.forEach((o, k) => {
      const s = longest(o);
      if (!s) return;
      const loss = o - s - (best < 0 ? Infinity : starts[best] - bestCut);
      if (loss < -EPS || (Math.abs(loss) <= EPS && o < starts[best])) {
        best = k;
        bestCut = s;
      }
    });
    let s: number;
    if (best >= 0) {
      s = bestCut;
      starts.splice(best, 1);
      pieces.push({ length: s, fresh: false });
    } else {
      s = longest(P) || P;
      count += 1;
      if (P - s - KERF >= MIN_PIECE) ends.push(P - s - KERF);
      pieces.push({ length: s, fresh: true });
    }
    const { full, end } = rest(s);
    count += full;
    for (let k = 0; k < full; k += 1) pieces.push({ length: P, fresh: true });
    if (end > 0) {
      let k = -1;
      ends.forEach((e, j) => { if (e >= end - EPS && (k < 0 || e < ends[k])) k = j; });
      if (k >= 0) ends.splice(k, 1);
      else {
        count += 1;
        if (P - end - KERF > 0.05) starts.push(P - end - KERF);
      }
      pieces.push({ length: end, fresh: k < 0 });
    }
    previous = from + s;
    rows.push({ from, pieces, width });
  }
  return { count, rows };
}

/** Прямая укладка досок: along — размер комнаты вдоль доски, across — поперёк */
export function layPlanks(along: number, across: number, piece: { length: number; width: number }, joint: number): Layout | null {
  const A = along - 2 * GAP;
  const B = across - 2 * GAP;
  if (!(A > 0 && B > 0 && piece.length > MIN_PIECE && piece.width > 0)) return null;
  const n = ceil(B / piece.width);
  if (n > MAX_ROWS || n * (A / piece.length) > MAX_PIECES) return null;
  const lastRow = B - (n - 1) * piece.width;
  const strips = Array.from({ length: n }, (_, i) => ({ from: 0, to: A, width: i === n - 1 ? lastRow : piece.width }));
  return { ...layRows(strips, piece.length, joint), lastRow };
}

/** Доски под 45°: длину ряда берём по его длинной кромке, скошенный торец обрезка в другой ряд не подгоняем */
export function layPlanksDiagonal(length: number, width: number, piece: { length: number; width: number }, joint: number): number | null {
  const A = length - 2 * GAP;
  const B = width - 2 * GAP;
  if (!(A > 0 && B > 0 && piece.length > MIN_PIECE && piece.width > 0)) return null;
  const R = Math.SQRT2;
  const n = ceil((A + B) / R / piece.width);
  if (n > MAX_ROWS) return null;
  const peak = (B - A) / R;
  const strips = Array.from({ length: n }, (_, i) => {
    const lo = -A / R + i * piece.width;
    const hi = Math.min(lo + piece.width, B / R);
    const v = Math.min(hi, Math.max(lo, peak));
    return { from: lo <= 0 && hi >= 0 ? 0 : Math.min(Math.abs(lo), Math.abs(hi)), to: Math.min(R * A + v, R * B - v), width: hi - lo };
  });
  return layRows(strips, piece.length, joint).count;
}

export interface TileLayout { count: number; columns: number; rows: number; cutColumn: number; cutRow: number }

/** Плитка от угла: подрезка только у двух стен. К соседней плитке кусок кладут заводским краем, поэтому из плитки выходит не больше двух кусков. */
export function layTiles(along: number, across: number, piece: { length: number; width: number }, joint = TILE_JOINT): TileLayout | null {
  const { length: a, width: b } = piece;
  if (!(along > 0 && across > 0 && a > 0 && b > 0)) return null;
  const side = (room: number, tile: number) => {
    const full = Math.floor((room + joint) / (tile + joint) + EPS);
    const cut = room - full * (tile + joint);
    return { full, cut: cut > HIDDEN ? cut : 0 };
  };
  const x = side(along, a);
  const y = side(across, b);
  const share = (cut: number, tile: number) => (cut === 0 ? 0 : cut <= (tile - KERF) / 2 ? 0.5 : 1);
  const columnTiles = ceil(y.full * share(x.cut, a));
  const rowTiles = ceil(x.full * share(y.cut, b));
  const corner = x.cut && y.cut ? 1 : 0;
  return {
    count: x.full * y.full + columnTiles + rowTiles + corner,
    columns: x.full + (x.cut ? 1 : 0),
    rows: y.full + (y.cut ? 1 : 0),
    cutColumn: x.cut,
    cutRow: y.cut,
  };
}

/** Плитка под 45°: целые, плюс подрезка у стен. Из одной плитки выходят два куска, если вместе они не длиннее её самой. */
export function layTilesDiagonal(length: number, width: number, piece: { length: number; width: number }, joint = TILE_JOINT): number | null {
  const { length: a, width: b } = piece;
  if (!(length > 0 && width > 0 && a > 0 && b > 0)) return null;
  const R = Math.SQRT2;
  const [ca, cb] = [a + joint, b + joint];
  const columns = ceil((length + width) / R / ca);
  const from = Math.floor(-length / R / cb);
  const to = ceil(width / R / cb);
  if (columns * (to - from) > 40_000) return null;
  const reach = (a + b) / R; // размер плитки поперёк стены
  const cuts: [number[], number[]] = [[], []];
  let count = 0;
  for (let i = 0; i < columns; i += 1) {
    for (let j = from; j < to; j += 1) {
      const [u, v] = [i * ca, j * cb];
      const x: [number, number] = [(u - v - b) / R, (u + a - v) / R];
      const y: [number, number] = [(u + v) / R, (u + a + v + b) / R];
      if (x[1] <= HIDDEN || y[1] <= HIDDEN || x[0] >= length - HIDDEN || y[0] >= width - HIDDEN) continue;
      if (u >= (length + width) / R - HIDDEN || v + b <= -length / R + HIDDEN || v >= width / R - HIDDEN) continue;
      // сколько плитки остаётся в комнате поперёк каждой из стен, за которую она выходит
      const kept = [
        x[0] < -HIDDEN ? [0, x[1]] : null, x[1] > length + HIDDEN ? [0, length - x[0]] : null,
        y[0] < -HIDDEN ? [1, y[1]] : null, y[1] > width + HIDDEN ? [1, width - y[0]] : null,
      ].filter((k): k is number[] => k !== null);
      if (kept.length === 1) cuts[a === b ? 0 : kept[0][0]].push(kept[0][1]);
      else count += 1;
    }
  }
  for (const list of cuts) {
    list.sort((p, q) => p - q);
    let lo = 0;
    for (let hi = list.length - 1; hi >= lo; hi -= 1) {
      count += 1;
      if (lo < hi && list[lo] + list[hi] <= reach - KERF) lo += 1;
    }
  }
  return count;
}

export const ROLL_WIDTHS = [1.5, 2, 2.5, 3, 3.5, 4, 5];
/** Припуск: по ширине рулона 5 см, по длине отреза 10 см (Tarkett: плюс 5–10 см к размерам комнаты) */
export const ROLL_ALLOWANCE = { width: 0.05, length: 0.1 };
export interface RollCut { roll: number; strips: number; cut: number; area: number }

/** Все варианты отреза: сначала без стыка, внутри — по площади */
export function rollCuts(length: number, width: number, widest: number): RollCut[] {
  if (!(length > 0 && width > 0)) return [];
  const found = new Map<string, RollCut>();
  for (const [across, along] of [[width, length], [length, width]]) {
    for (const roll of ROLL_WIDTHS) {
      if (roll > widest + EPS) continue;
      const strips = ceil((across + ROLL_ALLOWANCE.width) / roll);
      const cut = along + ROLL_ALLOWANCE.length;
      found.set(`${roll}x${cut}`, { roll, strips, cut, area: strips * roll * cut });
    }
  }
  return [...found.values()].sort((p, q) => p.strips - q.strips || p.area - q.area || p.roll - q.roll);
}

/** Плиточный клей, кг/м²: таблица Ceresit CM 11 Plus по стороне плитки, см */
export const adhesivePerM2 = (sideM: number) => {
  const cm = sideM * 100;
  if (cm <= 5) return 2;
  if (cm <= 10) return 2.5;
  if (cm <= 15) return 3;
  if (cm <= 25) return 3.7;
  if (cm <= 30) return 4.2;
  return 5.2;
};
/** Затирка, кг/м²: периметр шва × ширина × толщина плитки. На плитке 5–20 см сходится с таблицей Ceresit CE 33 */
export const groutPerM2 = (piece: { length: number; width: number }, joint: number, thickness: number) =>
  ((piece.length + piece.width) / (piece.length * piece.width)) * joint * thickness * 1000 * GROUT.density;

/** Плинтус: периметр без дверей, в целых планках */
export function skirtingFor(perimeter: number, doors: number, doorWidth = 0.8) {
  const metres = Math.max(0, perimeter - doors * doorWidth);
  return { metres, pieces: ceil((metres * (1 + SKIRTING.spare)) / SKIRTING.length) };
}
/** Плёнка: полотна внахлёст 20 см */
export const filmPacks = (area: number) => ceil((area * 1.1) / FILM.area);
export const underlayPacks = (area: number) => ceil(area / UNDERLAY.area);

export const EXAMPLE = { length: 5, width: 3.6, area: 18 };

export type Hard = Exclude<Material, 'linoleum'>;
export interface Room { length: number; width: number }

/** Штук на комнату по раскладке, без запаса. along — вдоль какой стены лежит длинная сторона доски */
export function piecesFor(room: Room, material: Hard, piece: Piece, laying: Laying, along: 'long' | 'short' = 'long', joint = TILE_JOINT): number | null {
  if (laying === 'herringbone') {
    const area = room.length * room.width;
    return area > 0 && piece.length > 0 && piece.width > 0 ? ceil((area * (1 + HERRINGBONE / 100)) / (piece.length * piece.width)) : null;
  }
  const long = Math.max(room.length, room.width);
  const short = Math.min(room.length, room.width);
  const [x, y] = along === 'long' ? [long, short] : [short, long];
  if (material === 'tile') return laying === 'diagonal' ? layTilesDiagonal(long, short, piece, joint) : layTiles(x, y, piece, joint)?.count ?? null;
  return laying === 'diagonal' ? layPlanksDiagonal(long, short, piece, JOINT[material]) : layPlanks(x, y, piece, JOINT[material])?.count ?? null;
}

const RATIOS = Array.from({ length: 21 }, (_, i) => 1 + i * 0.05);
/** Известна только площадь: раскладываем в 21 комнате от квадратной до вдвое вытянутой и берём число, которого хватит в девяти из десяти */
export function piecesForArea(area: number, material: Hard, piece: Piece, laying: Laying, joint = TILE_JOINT): number | null {
  if (!(area > 0)) return null;
  const counts = RATIOS
    .map((r) => piecesFor({ length: Math.sqrt(area * r), width: Math.sqrt(area / r) }, material, piece, laying, 'long', joint))
    .filter((c): c is number => c !== null)
    .sort((p, q) => p - q);
  return counts.length === RATIOS.length ? counts[Math.floor(RATIOS.length * 0.9)] : null;
}
/** Периметр комнаты, если известна только площадь: длина в 1,4 раза больше ширины */
export const perimeterOf = (area: number) => 2 * (Math.sqrt(area * 1.4) + Math.sqrt(area / 1.4));
export const withSpare = (pieces: number, material: Hard) => ceil(pieces * (1 + SPARE[material] / 100));
export const packArea = (p: Piece) => p.length * p.width * p.perPack;

/** Работа, ₸/м²: диагональ дороже в 1,5 раза у досок и на 5% у плитки, ёлочка — вдвое (прайс proff-remont.kz) */
export const labourFor = (material: Material, laying: Laying) => {
  if (material === 'linoleum' || laying === 'straight') return LABOUR[material];
  const times = laying === 'herringbone' ? 2 : material === 'tile' ? 1.05 : 1.5;
  return Math.round((LABOUR[material] * times) / 100) * 100;
};
export const TILE_THICKNESS = 0.009; // м
/** Комната без деформационного шва, м (Tarkett): длина и ширина */
export const LIMITS: Record<'laminate' | 'vinyl' | 'parquet', [number, number]> = { laminate: [10, 10], vinyl: [15, 15], parquet: [20, 12] };

export interface Order {
  material: Material;
  laying: Laying;
  along: 'long' | 'short';
  /** Комнаты с размерами либо только площади */
  rooms: Room[] | number[];
  piece: Piece;
  price: number;
  labour: number;
  widest: number;
  joint: number;
  doors: number;
  underlay: boolean;
  film: boolean;
  skirting: boolean;
}
export interface Extra { id: 'underlay' | 'film' | 'skirting' | 'adhesive' | 'grout'; count: number; cost: number }
export interface Estimate {
  area: number;
  /** Штук по раскладке и вместе с запасом; у линолеума нули */
  pieces: number;
  order: number;
  packs: number;
  /** Сколько м² покупаем */
  bought: number;
  cuts: RollCut[];
  cover: number;
  extras: Extra[];
  materials: number;
  work: number;
}

export function estimate(o: Order): Estimate | null {
  if (o.rooms.length === 0) return null;
  const areas = o.rooms.map((r) => (typeof r === 'number' ? r : r.length * r.width));
  const area = areas.reduce((a, b) => a + b, 0);
  const perimeter = o.rooms.reduce<number>((sum, r) => sum + (typeof r === 'number' ? perimeterOf(r) : 2 * (r.length + r.width)), 0);
  if (!(area > 0)) return null;

  let [pieces, order, packs, bought] = [0, 0, 0, 0];
  const cuts: RollCut[] = [];
  if (o.material === 'linoleum') {
    for (const r of o.rooms) {
      if (typeof r === 'number') return null;
      const [cut] = rollCuts(r.length, r.width, o.widest);
      if (!cut) return null;
      cuts.push(cut);
      bought += cut.area;
    }
  } else {
    if (!(o.piece.perPack > 0)) return null;
    for (const r of o.rooms) {
      const n = typeof r === 'number'
        ? piecesForArea(r, o.material, o.piece, o.laying, o.joint)
        : piecesFor(r, o.material, o.piece, o.laying, o.along, o.joint);
      if (n === null) return null;
      pieces += n;
    }
    order = o.laying === 'herringbone' ? pieces : withSpare(pieces, o.material);
    packs = ceil(order / o.piece.perPack);
    bought = packs * packArea(o.piece);
  }

  const extras: Extra[] = [];
  const add = (id: Extra['id'], count: number, price: number) => { if (count > 0) extras.push({ id, count, cost: count * price }); };
  if (o.material === 'laminate' || o.material === 'parquet') {
    if (o.underlay) add('underlay', underlayPacks(area), UNDERLAY.price);
    if (o.film) add('film', filmPacks(area), FILM.price);
  }
  if (o.material === 'tile') {
    add('adhesive', ceil((area * adhesivePerM2(Math.max(o.piece.length, o.piece.width))) / ADHESIVE.bag), ADHESIVE.price);
    add('grout', ceil((area * groutPerM2(o.piece, o.joint, TILE_THICKNESS)) / GROUT.pack), GROUT.price);
  }
  if (o.skirting) add('skirting', skirtingFor(perimeter, o.doors).pieces, SKIRTING.price);

  const cover = bought * o.price;
  return {
    area, pieces, order, packs, bought, cuts, cover, extras,
    materials: cover + extras.reduce((sum, e) => sum + e.cost, 0),
    work: area * o.labour,
  };
}

/** Заказ по умолчанию: готовый размер, средняя цена, прямая укладка */
export const orderFor = (material: Material, rooms: Order['rooms'], over: Partial<Order> = {}): Order => ({
  material,
  laying: 'straight',
  along: 'long',
  rooms,
  piece: SIZES[material === 'linoleum' ? 'laminate' : material][0],
  price: PRICE[material],
  labour: labourFor(material, over.laying ?? 'straight'),
  widest: 4,
  joint: TILE_JOINT,
  doors: rooms.length,
  underlay: true,
  film: true,
  skirting: material !== 'tile',
  ...over,
});
