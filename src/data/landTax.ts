/**
 * Земельный налог и налог граждан на землю: общий расчёт калькулятора и разбора.
 *
 * Прочитано 27.12.2026 на old.adilet.zan.kz, русский и казахский тексты совпали:
 * — Налоговый кодекс (K2500000214): ст. 576 (сельхозземли), 577 (населённые пункты), 578 (промышленность вне
 *   населённых пунктов), 581 (АЗС, казино, паркинги, неиспользуемые участки), 582 (поправка маслихата ±50%),
 *   583–587 (порядок и сроки), 597, 599, 602–604 (земля граждан), 728–733 (спецрежим КФХ);
 * — решения маслихатов о ставках (MASLIKHAT ниже) — проверять каждый декабрь: новые принимают до 1 декабря,
 *   действуют они с 1 января.
 * Поправка маслихата не касается сельхозземель (ст. 576) и участков из ст. 581.
 *
 * При смене года: DEFAULT_YEAR сдвинуть после 12 апреля 2027 года, добавить год в YEARS и DUE.
 */

export type Zone = 'steppe' | 'desert';
export type LandType = 'farm' | 'house' | 'garden' | 'city' | 'industry';
export const LAND_TYPES: LandType[] = ['farm', 'house', 'garden', 'city', 'industry'];

/** Ст. 576 п. 2, ₸ за 1 га: баллы 1–100. */
const STEPPE = [
  2.4, 3.35, 4.35, 5.3, 6.25, 7.25, 8.4, 9.65, 10.8, 12.05,
  14.45, 15.45, 16.4, 17.35, 18.35, 19.3, 20.45, 21.7, 22.85, 24.1,
  26.55, 28.95, 31.35, 33.75, 36.2, 38.6, 41, 43.4, 45.85, 48.25,
  72.35, 77.7, 82.95, 90.4, 93.8, 99.1, 104.4, 110, 115.3, 120.6,
  144.75, 150.05, 155.35, 160.85, 166.15, 171.45, 176.8, 182.4, 187.7, 193,
  217.1, 222.45, 227.75, 233.25, 238.55, 243.85, 249.15, 254.75, 260.05, 265.35,
  289.5, 303.15, 316.3, 329.75, 343.05, 356.55, 369.8, 383.3, 396.6, 410.1,
  434.25, 447.75, 460.95, 474.45, 487.8, 501.3, 514.55, 528.05, 541.35, 554.85,
  579, 595.1, 611.05, 627.25, 643.35, 659.3, 675.5, 691.6, 707.55, 723.75,
  747.85, 772, 796.1, 820.25, 844.35, 868.5, 892.6, 916.75, 940.85, 965,
];
/** Ст. 576 п. 3, ₸ за 1 га: баллы 1–100. Балл 91 = 210,9 — так в обеих редакциях кодекса. */
const DESERT = [
  2.4, 2.7, 2.9, 3.1, 3.35, 3.65, 3.85, 4.05, 4.35, 4.8,
  7.25, 9.15, 11.1, 12.75, 14.65, 16.6, 18.55, 20.25, 22.2, 24.1,
  26.55, 28.95, 31.35, 33.75, 36.2, 38.6, 41, 43.4, 45.85, 48.25,
  50.65, 53.05, 55.45, 57.9, 60.3, 62.7, 65.15, 67.55, 69.95, 72.35,
  74.8, 77.2, 79.6, 82, 84.45, 86.85, 89.25, 91.65, 94.1, 96.5,
  98.9, 101.3, 103.75, 106.15, 108.55, 110.95, 113.4, 115.8, 118.2, 120.6,
  123.05, 126.4, 129.1, 132.2, 135.1, 138.2, 141.1, 144.25, 147.45, 150.35,
  153.45, 156.35, 159.4, 162.3, 165.45, 168.4, 171.55, 174.65, 177.55, 180.75,
  183.55, 186.7, 189.6, 192.8, 195.9, 198.8, 201.9, 204.75, 207.95, 210.85,
  210.9, 216.95, 220, 223.1, 226, 229.2, 231.9, 235.15, 238.05, 241.25,
];
/** Ст. 578 п. 1, ₸ за 1 га: баллы 0–100. Балл 47 ниже соседних — так в обеих редакциях кодекса. */
const INDUSTRY = [
  48.25, 91.67, 135.1, 178.52, 221.95, 265.37, 308.8, 352.22, 395.65, 439.07,
  482.5, 530.75, 592.41, 654.08, 715.68, 777.35, 839.01, 900.67, 962.29, 1023.96,
  1084.66, 1138.7, 1189.07, 1239.35, 1287.73, 1340.29, 1390.66, 1441.07, 1491.45, 1541.88,
  1592.25, 1646.29, 1693.03, 1740.76, 1788.47, 1836.2, 1883.87, 1931.58, 1979.31, 2027.02,
  2074.75, 2126.86, 2178.19, 2228.61, 2278.98, 2329.41, 2379.79, 2340.22, 2480.57, 2531,
  2582.34, 2634.45, 2690.23, 2745.95, 2801.72, 2857.46, 2913.24, 2968.96, 3024.73, 3080.47,
  3136.25, 3188.36, 3247.75, 3325.49, 3364.61, 3423.05, 3489.25, 3539.95, 3598.39, 3656.81,
  3715.25, 3769.29, 3829.64, 3890.53, 3951.67, 4012.79, 4073.88, 4135.02, 4196.15, 4257.23,
  4319.34, 4371.45, 4432.57, 4493.66, 4554.8, 4615.92, 4677.01, 4738.15, 4799.27, 4860.36,
  4921.5, 4975.54, 5054.48, 5134.32, 5214.22, 5294.09, 5373.99, 5453.83, 5533.73, 5613.59,
  5693.5,
];
const OVER_100 = { steppe: 1013.3, desert: 250.9, industry: 5790 };

const byScore = (table: number[], over: number, index: number) => (index >= table.length ? over : table[index]);

/** Ст. 576: ставка за гектар. Балл меньше 1 ставки не имеет. */
export function farmRate(zone: Zone, score: number): number {
  if (!(score >= 1)) return 0;
  if (score > 100) return OVER_100[zone];
  return byScore(zone === 'steppe' ? STEPPE : DESERT, OVER_100[zone], Math.floor(score) - 1);
}
/** Ст. 578: ставка за гектар, балл от 0. */
export function industryRate(score: number): number {
  if (!(score >= 0)) return 0;
  return score > 100 ? OVER_100.industry : INDUSTRY[Math.floor(score)];
}

export interface Settlement {
  id: string;
  ru: string;
  kk: string;
  /** Ст. 577, графа 3, ₸ за 1 м². У «остальных городов» — доля от ставки областного центра */
  rate: number;
  share?: true;
  /** Ст. 577, графа 4 = ст. 602 п. 2: земля под жильём, ₸ за 1 м² */
  home: number;
  /** Столица, города республиканского и областного значения: порог двора 1 000 м² (ст. 602 п. 3) */
  big?: true;
  /** Строки 27–30 таблицы ст. 577: ставка × 10 за неиспользование не применяется (ст. 581 п. 4) */
  noPenalty?: true;
}
const city = (id: string, ru: string, kk: string, rate: number, home = 0.58): Settlement => ({ id, ru, kk, rate, home, big: true });
export const SETTLEMENTS: Settlement[] = [
  city('almaty', 'Алматы', 'Алматы', 28.95, 0.96),
  city('astana', 'Астана', 'Астана', 19.3, 0.96),
  city('shymkent', 'Шымкент', 'Шымкент', 9.17),
  city('aktau', 'Актау', 'Ақтау', 9.65),
  city('aktobe', 'Актобе', 'Ақтөбе', 6.75),
  city('atyrau', 'Атырау', 'Атырау', 8.2),
  city('zhezkazgan', 'Жезказган', 'Жезқазған', 8.2),
  city('karaganda', 'Караганда', 'Қарағанды', 9.65),
  city('kokshetau', 'Кокшетау', 'Көкшетау', 5.79),
  city('konaev', 'Қонаев', 'Қонаев', 9.17),
  city('kostanay', 'Костанай', 'Қостанай', 6.27),
  city('kyzylorda', 'Кызылорда', 'Қызылорда', 8.68),
  city('pavlodar', 'Павлодар', 'Павлодар', 9.65),
  city('petropavl', 'Петропавловск', 'Петропавл', 5.79),
  city('semey', 'Семей', 'Семей', 8.68),
  city('taldykorgan', 'Талдыкорган', 'Талдықорған', 9.17),
  city('taraz', 'Тараз', 'Тараз', 9.17),
  city('turkestan', 'Туркестан', 'Түркістан', 7.79, 0.39),
  city('oral', 'Уральск', 'Орал', 5.79),
  city('oskemen', 'Усть-Каменогорск', 'Өскемен', 9.65),
  city('alm-obl', 'Алматинская область: город областного значения', 'Алматы облысы: облыстық маңызы бар қала', 6.75, 0.39),
  { id: 'alm-ray', ru: 'Алматинская область: город районного значения', kk: 'Алматы облысы: аудандық маңызы бар қала', rate: 5.79, home: 0.39 },
  city('akm-obl', 'Акмолинская область: город областного значения', 'Ақмола облысы: облыстық маңызы бар қала', 5.79, 0.39),
  { id: 'akm-ray', ru: 'Акмолинская область: город районного значения', kk: 'Ақмола облысы: аудандық маңызы бар қала', rate: 5.02, home: 0.39 },
  { id: 'obl', ru: 'Другой город областного значения', kk: 'Басқа облыстық маңызы бар қала', rate: 0.85, share: true, home: 0.39, big: true, noPenalty: true },
  { id: 'ray', ru: 'Другой город районного значения', kk: 'Басқа аудандық маңызы бар қала', rate: 0.75, share: true, home: 0.19, noPenalty: true },
  { id: 'kent', ru: 'Посёлок', kk: 'Кент', rate: 0.96, home: 0.13, noPenalty: true },
  { id: 'aul', ru: 'Село', kk: 'Ауыл', rate: 0.48, home: 0.09, noPenalty: true },
];
export const settlementOf = (id: string) => SETTLEMENTS.find((s) => s.id === id) ?? SETTLEMENTS[0];
/** Областные центры, от ставки которых считают 85% и 75% (у Алматинской и Акмолинской областей ставки свои) */
export const CENTRES = SETTLEMENTS.filter((s) => s.big && !s.share && !s.id.includes('-')
  && !['almaty', 'astana', 'shymkent', 'konaev', 'kokshetau'].includes(s.id)).map((s) => s.id);

export const YEARS = [2026, 2027] as const;
export type Year = typeof YEARS[number];
export const DEFAULT_YEAR: Year = 2026;
/** Крайние даты: выходной переносит срок на следующий рабочий день (10.04.2027 — суббота, 01.10.2028 — воскресенье) */
export const DUE: Record<Year, { declaration: string; pay: string; notice: string; citizen: string; regimeFirst: string; regimeSecond: string }> = {
  2026: { declaration: '2027-03-31', pay: '2027-04-12', notice: '2027-07-01', citizen: '2027-10-01', regimeFirst: '2026-11-10', regimeSecond: '2027-04-12' },
  2027: { declaration: '2028-03-31', pay: '2028-04-10', notice: '2028-07-01', citizen: '2028-10-02', regimeFirst: '2027-11-10', regimeSecond: '2028-04-10' },
};

export interface Decision {
  doc: string;
  /** Зона и поправка в процентах; пустое имя — весь город */
  zones: [string, number][];
}
const D = {
  astana2018: 'V18AAZ01197', astana2026: 'G26AAZ4776M', almaty2020: 'V20R0001661', almaty2026: 'G26R000360M',
};
const same = (d: Decision): Record<Year, Decision | null> => ({ 2026: d, 2027: d });
const ASTANA: [string, number][] = [['1', 50], ['2', 40], ['3', 20], ['4', 0], ['5', -30], ['6', -50]];
/** Поправки маслихатов к ст. 577 для обычных участков. null — решения на этот год нет: ставка кодекса */
export const MASLIKHAT: Record<string, Record<Year, Decision | null>> = {
  almaty: {
    2026: { doc: D.almaty2020, zones: [['I', 50], ['II', 43], ['III', 35], ['IV', 27], ['V', 20], ['VI', 10], ['VII', 3]] },
    2027: { doc: D.almaty2026, zones: [['I', 50], ['II', 40], ['III', 30], ['IV', 20], ['V', 10]] },
  },
  astana: { 2026: { doc: D.astana2018, zones: ASTANA }, 2027: { doc: D.astana2026, zones: ASTANA } },
  shymkent: same({ doc: 'V22E0027553', zones: [['1–3', 50], ['4', 40], ['5–7', 0]] }),
  atyrau: same({ doc: 'G26TA00231M', zones: [['I', 50], ['II', 30], ['III', 0]] }),
  karaganda: same({ doc: 'G22KA00218M', zones: [['I', 50], ['II', 45], ['III', 20]] }),
  kokshetau: same({ doc: 'V18BA006944', zones: [
    ['I-1', 50], ['I-2', 46], ['I-3', 39], ['I-4', 38], ['II-1', 37], ['II-2', 36], ['III-1', 31], ['III-2', 26], ['III-3', 11], ['III-4', 10],
    ['IV-1', 2], ['IV-2', -13], ['I-П', 46], ['II-П', 39], ['III-П', 30], ['IV-П', 17],
  ] }),
  // Прежние решения отменены с 01.01.2026 (V26NA037813), новое действует с 2027 года
  kostanay: { 2026: null, 2027: { doc: 'G26NA00277M', zones: [['1', 50], ['2', 45], ['3', 40], ['4', 35], ['5', 30], ['6', 10]] } },
  kyzylorda: same({ doc: 'G25LA31144M', zones: [['', 35]] }),
  pavlodar: same({ doc: 'G25PA27432M', zones: [['1', 50], ['2', 40], ['3', 30], ['4', 20]] }),
  petropavl: same({ doc: 'G25SA00629M', zones: [['', 50]] }),
  // Отменено с 01.01.2026 (V26IA037948)
  taldykorgan: { 2026: null, 2027: null },
  turkestan: same({ doc: 'V18UD004802', zones: [['1–6', 50]] }),
  oskemen: same({ doc: 'V19VA006321', zones: [['1', 31], ['2', 33], ['3', 35], ['4', 38], ['5', 41], ['6', 44], ['7', 46], ['8', 50]] }),
};
export const decisionOf = (id: string, year: Year) => MASLIKHAT[id]?.[year] ?? null;

export const FARM_PENALTY = 40;
export const PLOT_PENALTY = 10;
/** Месяцы владения и месяцы после предписания: вторые входят в первые */
export interface Period { months: number; penaltyMonths: number }
const spread = (year: number, penalty: number, p: Period) => {
  const bad = Math.min(p.penaltyMonths, p.months);
  return { base: (year * (p.months - bad)) / 12, extra: (year * penalty * bad) / 12 };
};
const total = (x: { base: number; extra: number }) => ({ ...x, tax: x.base + x.extra });

/** Земельный налог ИП и юрлица на сельхозземлю */
export function farmTax(ha: number, zone: Zone, score: number, p: Period) {
  const rate = farmRate(zone, score);
  return { rate, year: rate * ha, ...total(spread(rate * ha, FARM_PENALTY, p)) };
}

/** Земля граждан: дача, огород, ЛПХ, сельхозземля (ст. 602 п. 4). Сотка = 0,01 га */
export const GARDEN = { limit: 50, low: 20, high: 100 };
export function gardenTax(sotki: number, months = 12) {
  const first = Math.min(sotki, GARDEN.limit);
  const over = Math.max(0, sotki - GARDEN.limit);
  const year = first * GARDEN.low + over * GARDEN.high;
  return { first, over, year, tax: (year * months) / 12 };
}

/** Участок с жилым домом у гражданина (ст. 602 п. 2 и 3) */
export const YARD = { low: 0.2, big: { limit: 1000, high: 6 }, small: { limit: 5000, high: 1 } };
export function houseTax(s: Settlement, plot: number, house: number, months = 12) {
  const under = Math.min(house, plot);
  const yard = plot - under;
  const rule = s.big ? YARD.big : YARD.small;
  const first = Math.min(yard, rule.limit);
  const over = Math.max(0, yard - rule.limit);
  const year = under * s.home + first * YARD.low + over * rule.high;
  return { under, first, over, rule, year, tax: (year * months) / 12 };
}

export type Use = 'plain' | 'homes' | 'fuel' | 'casino' | 'parking';
export const USES: Use[] = ['plain', 'homes', 'fuel', 'casino', 'parking'];
/** Участок ИП или юрлица в населённом пункте (ст. 577, 581, 582) */
export function cityRate(s: Settlement, centre: Settlement, use: Use): number {
  if (use === 'homes') return s.home;
  const base = s.share ? s.rate * centre.rate : s.rate;
  return use === 'fuel' || use === 'casino' ? base * 10 : base;
}
export const correctable = (use: Use) => use === 'plain' || use === 'homes';
/** Штраф × 10 считают от ставки кодекса: поправка маслихата на участки ст. 581 не действует */
export function plotTax(rate: number, area: number, percent: number, p: Period) {
  const code = rate * area;
  const year = code * (1 + percent / 100);
  const x = spread(1, PLOT_PENALTY, p);
  return { year, ...total({ base: year * x.base, extra: code * x.extra }) };
}

/** Спецрежим КФХ: ИПН 0,5% дохода и предел площади по территориальным зонам (ст. 728 п. 2, ст. 730) */
export const REGIME_RATE = 0.005;
export const REGIME_LIMITS = [5000, 3500, 1500, 500];
