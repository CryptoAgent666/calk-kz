// Римские числа: запись, чтение, разбор по разрядам. Общее для калькулятора и разбора (data/guides/roman-numerals.ts).
//
// Прочитано 27.12.2026:
// - правила и черта над числом (×1000): MathWorld, mathworld.wolfram.com/RomanNumerals.html;
// - предел 3999 и функция РИМСКОЕ: support.microsoft.com/ru-ru/excel/functions/roman-function.
// Номера законов на «Әділет» набраны кириллической «І» («№ 14-І»), поэтому кириллицу читаем наравне с латиницей.

/** Год в поле ввода и в примерах. Меняется вместе с переходом на новый год */
export const SAMPLE_YEAR = 2027;

const MAP: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];
const VALUE: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
/** Больше трёх M подряд не пишут */
export const MAX_PLAIN = 3999;
/** С чертой над тысячами */
export const MAX_ROMAN = 3_999_999;
export const LETTERS = ['I', 'V', 'X', 'L', 'C', 'D', 'M'];
const BAR = '\u0305';

export function toRoman(n: number): string {
  let rest = n;
  return MAP.reduce((out, [value, sign]) => {
    const times = Math.floor(rest / value);
    rest -= times * value;
    return out + sign.repeat(times);
  }, '');
}

export interface Roman {
  /** Тысячи под чертой: 4000 — IV с чертой. Пусто для чисел до 3999 */
  over: string;
  plain: string;
}
export const romanParts = (n: number): Roman => (n <= MAX_PLAIN
  ? { over: '', plain: toRoman(n) }
  : { over: toRoman(Math.floor(n / 1000)), plain: toRoman(n % 1000) });
/** Одной строкой: черта — знаком U+0305 после каждой буквы */
export const joinRoman = ({ over, plain }: Roman): string => [...over].map((c) => c + BAR).join('') + plain;
export const romanText = (n: number): string => joinRoman(romanParts(n));

export interface Digit {
  value: number;
  roman: Roman;
  /** «1000 − 100» для CM; пусто, если вычитания нет */
  minus: [number, number] | null;
}
/** Разряды слева направо: 1994 → 1000, 900, 90, 4 */
export function digits(n: number): Digit[] {
  const s = String(n);
  return [...s].flatMap((c, i) => {
    const place = 10 ** (s.length - 1 - i);
    const value = Number(c) * place;
    if (!value) return [];
    const minus: [number, number] | null = c === '4' ? [5 * place, place] : c === '9' ? [10 * place, place] : null;
    // В числах от 4000 тысячи стоят под чертой, даже если самих тысяч одна–три: 23 000 = XX + III под чертой
    const roman = n > MAX_PLAIN && place >= 1000 ? { over: toRoman(value / 1000), plain: '' } : { over: '', plain: toRoman(value) };
    return [{ value, roman, minus }];
  });
}

/** Русские и казахские буквы, похожие на римские цифры, плюс знаки вроде «Ⅳ» */
const LOOKALIKE: Record<string, string> = { 'І': 'I', 'Х': 'X', 'С': 'C', 'М': 'M' };
export const cleanRoman = (s: string): string => s.normalize('NFKC').toUpperCase().replace(/[ІХСМ]/g, (c) => LOOKALIKE[c]);

/** Чтение без проверки: знаки перед большим вычитаем, даже если их два (IIX → 8) */
const loose = (s: string): number => [...s].reduce((sum, c, i) => {
  const next = [...s.slice(i + 1)].find((x) => x !== c);
  return sum + (next && VALUE[next] > VALUE[c] ? -VALUE[c] : VALUE[c]);
}, 0);

export type Item =
  | { kind: 'number'; n: number; from: 'arabic' | 'roman'; source: string }
  | { kind: 'date'; d: number; m: number; y: number; from: 'arabic' | 'roman'; source: string }
  /** Буквы римские, но так не пишут; fix — на какое число похоже */
  | { kind: 'wrong'; source: string; fix: number | null }
  | { kind: 'range'; source: string };

const isDate = (d: number, m: number, y: number) =>
  m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(2000 + (y % 400), m, 0)).getUTCDate() && y >= 1 && y <= MAX_PLAIN;

function readRoman(source: string): number | null {
  const m = cleanRoman(source).match(new RegExp(`^((?:[IVXLCDM]${BAR})*)([IVXLCDM]*)$`));
  if (!m || !(m[1] || m[2])) return null;
  const over = m[1].split(BAR).join('');
  const n = loose(over) * 1000 + loose(m[2]);
  return n > 0 && n <= MAX_ROMAN && romanText(n) === m[1] + m[2] ? n : null;
}

function readOne(source: string): Item | null {
  if (/^\d+$/.test(source)) {
    const n = Number(source);
    return n >= 1 && n <= MAX_ROMAN ? { kind: 'number', n, from: 'arabic', source } : { kind: 'range', source };
  }
  const parts = source.split(/[./-]/);
  if (parts.length === 3) {
    const arabic = parts.every((p) => /^\d+$/.test(p));
    const [d, m, y] = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : readRoman(p) ?? 0));
    if (isDate(d, m, y)) return { kind: 'date', d, m, y, from: arabic ? 'arabic' : 'roman', source };
  }
  if (/^[-−]?\d/.test(source)) return { kind: 'range', source };
  const roman = cleanRoman(source).split(BAR).join('');
  if (!/^[IVXLCDM]+$/.test(roman)) return null;
  const n = readRoman(source);
  if (n) return { kind: 'number', n, from: 'roman', source };
  const fix = loose(roman);
  return { kind: 'wrong', source, fix: fix >= 1 && fix <= MAX_ROMAN ? fix : null };
}

export const MAX_ITEMS = 30;
/** Всё, что похоже на число или дату. Слова пропускаем: из «XXI век» берём XXI */
export const readInput = (text: string): Item[] => text
  .replace(/(\d)\s(?=000(?!\d))/g, '$1') // «10 000» — одно число
  .replace(/(^|\s)[сС](?=\s+\d)/g, '$1') // «с 1 до 10»: здесь «с» — предлог, а не сто
  .split(/[\s,;=]+/)
  .map((s) => s.replace(/^[([«"№]+|[)\]»".?!:]+$/g, ''))
  // «258-VIII» и «XIX–XX» — два числа, а «14-05-1998» — дата
  .flatMap((s) => (/^[-−]/.test(s) || readOne(s)?.kind === 'date' ? [s] : s.split(/[-–—]/)))
  .filter(Boolean)
  .slice(0, MAX_ITEMS)
  .map(readOne)
  .filter((x): x is Item => x !== null);

const two = (n: number) => String(n).padStart(2, '0');
export const itemAnswer = (it: Item): string => {
  if (it.kind === 'number') return it.from === 'arabic' ? romanText(it.n) : String(it.n);
  if (it.kind === 'date') {
    return it.from === 'arabic' ? `${toRoman(it.d)}.${toRoman(it.m)}.${toRoman(it.y)}` : `${two(it.d)}.${two(it.m)}.${it.y}`;
  }
  return it.kind === 'wrong' && it.fix ? romanText(it.fix) : '';
};

/** Для FAQ: подключены в i18n/config.ts, чтобы подставлялись и на странице, и в разметке */
export const romanVars = { romanYear: SAMPLE_YEAR, romanYearText: toRoman(SAMPLE_YEAR) };

/** Век года: 1900 — XIX, 1901 — XX */
export const century = (year: number): number => Math.ceil(year / 100);
