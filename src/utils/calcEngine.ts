/**
 * Движок обычного онлайн-калькулятора (online-calculator и виджет на главной).
 * Без eval: рекурсивный разбор выражения с приоритетами.
 *
 * Внутренняя запись: цифры, '.', '+', '-', '*', '/', '(', ')', '%', '√', '²'.
 * Процент — как на телефонных калькуляторах:
 *   200 + 10% = 220, 200 − 10% = 180 (процент от левой части),
 *   200 × 10% = 20, 200 ÷ 10% = 2000 (процент = доля), 50% = 0,5.
 */

export const OPERATORS = ['+', '-', '*', '/'] as const;

class CalcError extends Error {}

interface Val { v: number; pct: boolean }

function parse(src: string): number {
  let i = 0;
  const peek = () => src[i];

  function primary(): Val {
    const c = peek();
    if (c === '(') {
      i++;
      const r = expr();
      if (peek() === ')') i++; // незакрытую скобку в конце закрываем сами
      return { v: r.pct ? r.v / 100 : r.v, pct: false };
    }
    if (c === '√') {
      i++;
      const r = unary();
      const x = r.pct ? r.v / 100 : r.v;
      if (x < 0) throw new CalcError('sqrt');
      return { v: Math.sqrt(x), pct: false };
    }
    const m = /^\d*\.?\d*/.exec(src.slice(i));
    const s = m ? m[0] : '';
    if (!s || s === '.') throw new CalcError('number');
    i += s.length;
    return { v: parseFloat(s), pct: false };
  }

  function postfix(): Val {
    let r = primary();
    for (;;) {
      if (peek() === '²') { i++; const x = r.pct ? r.v / 100 : r.v; r = { v: x * x, pct: false }; continue; }
      if (peek() === '%' && !r.pct) { i++; r = { v: r.v, pct: true }; continue; }
      return r;
    }
  }

  function unary(): Val {
    if (peek() === '-') { i++; const r = unary(); return { v: -r.v, pct: r.pct }; }
    if (peek() === '+') { i++; return unary(); }
    return postfix();
  }

  function term(): Val {
    let left = unary();
    let single = true;
    while (peek() === '*' || peek() === '/') {
      const op = src[i++];
      const r = unary();
      const a = left.pct ? left.v / 100 : left.v;
      const b = r.pct ? r.v / 100 : r.v;
      if (op === '/' && b === 0) throw new CalcError('div0');
      left = { v: op === '*' ? a * b : a / b, pct: false };
      single = false;
    }
    return single ? left : { v: left.v, pct: false };
  }

  function expr(): Val {
    let left = term();
    let single = true;
    while (peek() === '+' || peek() === '-') {
      const op = src[i++];
      const r = term();
      const a = left.pct ? left.v / 100 : left.v;
      const b = r.pct ? (a * r.v) / 100 : r.v;
      left = { v: op === '+' ? a + b : a - b, pct: false };
      single = false;
    }
    return single ? left : { v: left.v, pct: false };
  }

  const r = expr();
  if (i < src.length) throw new CalcError('tail');
  const v = r.pct ? r.v / 100 : r.v;
  if (!Number.isFinite(v)) throw new CalcError('inf');
  // 0,1 + 0,2 = 0,3, а не 0,30000000000000004
  return parseFloat(v.toPrecision(12));
}

export type EvalResult = { ok: true; value: number } | { ok: false; error: 'div0' | 'invalid' };

/** Считает выражение; хвостовой оператор («12 +») игнорируется. */
export function evaluate(expr: string): EvalResult | null {
  const trimmed = expr.replace(/[+\-*/(√]+$/, '');
  if (!trimmed) return null;
  try {
    return { ok: true, value: parse(trimmed) };
  } catch (e) {
    return { ok: false, error: e instanceof CalcError && e.message === 'div0' ? 'div0' : 'invalid' };
  }
}

const isDigit = (c: string | undefined) => c !== undefined && /[\d.]/.test(c);
const closesValue = (c: string | undefined) => c !== undefined && /[\d.)%²]/.test(c);

/** Начало последнего числа в выражении (или длина строки, если в конце не число). */
function lastNumberStart(expr: string): number {
  let j = expr.length;
  while (j > 0 && isDigit(expr[j - 1])) j--;
  return j;
}

/**
 * Применяет нажатие клавиши к выражению. key: цифра, '.', оператор, '(', ')', '%', '√', '²',
 * '±' (смена знака последнего числа), 'back'.
 */
export function pressKey(expr: string, key: string): string {
  const last = expr[expr.length - 1];
  if (/^\d$/.test(key)) {
    if (last === ')' || last === '%' || last === '²') return expr + '*' + key;
    const start = lastNumberStart(expr);
    const num = expr.slice(start);
    if (num === '0') return expr.slice(0, start) + key; // без «007»
    if (num.length >= 15) return expr;
    return expr + key;
  }
  if (key === '.') {
    const num = expr.slice(lastNumberStart(expr));
    if (num.includes('.')) return expr;
    if (last === ')' || last === '%' || last === '²') return expr + '*0.';
    return expr + (num ? '.' : '0.');
  }
  if ((OPERATORS as readonly string[]).includes(key)) {
    if (!expr) return key === '-' ? '-' : '0' + key;
    if (last === '(' || last === '√') return key === '-' ? expr + '-' : expr;
    if ((OPERATORS as readonly string[]).includes(last)) {
      const before = expr[expr.length - 2];
      if (expr.length === 1 || before === '(' || before === '√') return key === '-' ? expr : expr.slice(0, -1);
      // «5 × −3»: минус после умножения/деления — знак числа, а не замена оператора
      if ((last === '*' || last === '/') && key === '-') return expr + '-';
      // «5 × −» + «+» → «5 +»: убираем и знак, и оператор
      if (last === '-' && (before === '*' || before === '/')) return expr.slice(0, -2) + key;
      return expr.slice(0, -1) + key;
    }
    if (last === '.') return expr + '0' + key;
    return expr + key;
  }
  if (key === '(' || key === '√') {
    if (closesValue(last)) return expr + '*' + key;
    return expr + key;
  }
  if (key === ')') {
    const open = (expr.match(/\(/g) || []).length - (expr.match(/\)/g) || []).length;
    return open > 0 && closesValue(last) ? expr + ')' : expr;
  }
  if (key === '%' || key === '²') {
    if (!closesValue(last) || last === '%') return expr;
    return expr + key;
  }
  if (key === '±') {
    const start = lastNumberStart(expr);
    if (start === expr.length) return expr;
    const before = expr[start - 1];
    const prev = expr[start - 2];
    const unaryMinus = before === '-' && (start - 1 === 0 || (OPERATORS as readonly string[]).includes(prev) || prev === '(' || prev === '√');
    if (unaryMinus) return expr.slice(0, start - 1) + expr.slice(start);
    if (before === '-') return expr.slice(0, start - 1) + '+' + expr.slice(start);
    if (before === '+') return expr.slice(0, start - 1) + '-' + expr.slice(start);
    return expr.slice(0, start) + '-' + expr.slice(start);
  }
  if (key === 'back') return expr.slice(0, -1);
  return expr;
}

/** Число → строка для дисплея: «1 234 567,89», большие и крошечные — в экспоненте. */
export function formatNumber(v: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e15 || a < 1e-9) return v.toExponential(8).replace(/\.?0+e/, 'e').replace('.', ',');
  return v.toLocaleString('ru-KZ', { maximumFractionDigits: 10 });
}

/** Внутренняя запись → читаемая: «12 500 × 3 + 10%». Числа с разделителями разрядов. */
export function formatExpr(expr: string): string {
  return expr
    .replace(/\d+(\.\d*)?/g, (m) => {
      const [int, frac] = m.split('.');
      const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
      return frac !== undefined ? `${grouped},${frac}` : grouped;
    })
    .replace(/\*/g, ' × ')
    .replace(/\//g, ' ÷ ')
    .replace(/(^|[(√ ×÷])-/g, '$1−') // унарный минус без пробелов
    .replace(/-/g, ' − ')
    .replace(/\+/g, ' + ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Результат → внутренняя запись, чтобы продолжить считать от него. */
export function toExpr(v: number): string {
  const s = String(v);
  return /e/i.test(s) ? v.toFixed(10).replace(/\.?0+$/, '') : s;
}
