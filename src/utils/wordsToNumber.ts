/**
 * Пропись → число для калькулятора «Цифры и сумма прописью» (обратный режим).
 * Понимает русский и казахский, в том числе казахский без спецбукв («елу мын», «кырык»)
 * и частую опечатку «елю». Примеры: «двести пятьдесят тысяч» → 250 000,
 * «екі жүз отыз мың» → 230 000, «елу мың теңге 50 тиын» → 50 000,50.
 */

// Казахские буквы → ближайшие русские: «мың» и «мын», «қырық» и «кырык» считаются одним словом
const KK_FOLD: Record<string, string> = { 'қ': 'к', 'ң': 'н', 'ү': 'у', 'ұ': 'у', 'ө': 'о', 'ғ': 'г', 'і': 'и', 'ә': 'а', 'һ': 'х', 'ё': 'е' };
const fold = (s: string) => s.toLowerCase().replace(/[қңүұөғіәһё]/g, (c) => KK_FOLD[c]);

const SMALL: Record<string, number> = {
  // русский
  'ноль': 0, 'нуль': 0,
  'один': 1, 'одна': 1, 'одно': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5,
  'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10, 'одиннадцать': 11,
  'двенадцать': 12, 'тринадцать': 13, 'четырнадцать': 14, 'пятнадцать': 15, 'шестнадцать': 16,
  'семнадцать': 17, 'восемнадцать': 18, 'девятнадцать': 19, 'двадцать': 20, 'тридцать': 30,
  'сорок': 40, 'пятьдесят': 50, 'шестьдесят': 60, 'семьдесят': 70, 'восемьдесят': 80,
  'девяносто': 90, 'сто': 100, 'двести': 200, 'триста': 300, 'четыреста': 400, 'пятьсот': 500,
  'шестьсот': 600, 'семьсот': 700, 'восемьсот': 800, 'девятьсот': 900,
  // казахский (после fold)
  'нол': 0, 'бир': 1, 'еки': 2, 'уш': 3, 'торт': 4, 'бес': 5, 'алты': 6, 'жети': 7, 'сегиз': 8,
  'тогыз': 9, 'он': 10, 'жиырма': 20, 'отыз': 30, 'кырык': 40, 'елу': 50, 'елю': 50, 'алпыс': 60,
  'жетпис': 70, 'сексен': 80, 'токсан': 90,
};
// «жүз» в казахском — множитель: «екі жүз» = 2 × 100
const KK_HUNDRED = 'жуз';
const SCALES: Record<string, number> = {
  'тысяча': 1e3, 'тысячи': 1e3, 'тысяч': 1e3, 'тыс': 1e3, 'мын': 1e3,
  'миллион': 1e6, 'миллиона': 1e6, 'миллионов': 1e6, 'млн': 1e6,
  'миллиард': 1e9, 'миллиарда': 1e9, 'миллиардов': 1e9, 'млрд': 1e9,
  'триллион': 1e12, 'триллиона': 1e12, 'триллионов': 1e12, 'трлн': 1e12,
};
const MAJOR = /^(тенге|тг|₸|рубл[ьяей]+|руб|доллар(а|ов)?|евро)$/;
const MINOR = /^(тиын(а|ов)?|тиин|копе(йка|йки|ек)|коп|цент(а|ов)?)$/;
export type WordsCurrency = 'kzt' | 'rub' | 'usd' | 'eur';
const currencyOf = (tok: string): WordsCurrency | null =>
  /^(тенге|тг|₸|тиын|тиына|тиынов|тиин)$/.test(tok) ? 'kzt'
    : /^(рубл|руб|копе|коп)/.test(tok) ? 'rub'
      : /^доллар/.test(tok) ? 'usd'
        : tok === 'евро' ? 'eur' : null;
const SKIP = new Set(['и', 'жане', 'это', 'будет', 'сколько', 'кандай', 'канша']);

export interface WordsNumber {
  /** Значение с копейками/тиынами: 50000.5 */
  value: number;
  /** Во вводе была валюта («тенге», «теңге», «тиын»…) */
  money: boolean;
  /** Какая валюта названа (по основной единице, иначе по разменной); «центы» без основной — доллар */
  currency: WordsCurrency | null;
  negative: boolean;
}

/** Число словами (ru/kk) → значение; null, если есть нераспознанные слова или нет ни одного числа. */
export function wordsToNumber(text: string): WordsNumber | null {
  const tokens = fold(text).split(/[\s,;:!?()«»"\u2013\u2014-]+/).map((t) => t.replace(/\.$/, '')).filter(Boolean);
  if (!tokens.length) return null;

  let total = 0;
  let current = 0;
  let seen = false; // было хотя бы одно число в текущей части
  let anyNumber = false;
  let negative = false;
  let money = false;
  let currency: WordsCurrency | null = null;
  let major: number | null = null;
  let minor: number | null = null;

  const flush = () => { const v = total + current; total = 0; current = 0; seen = false; return v; };

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    if (SKIP.has(tok)) continue;
    if (tok === 'минус' && idx === 0) { negative = true; continue; }
    if (MAJOR.test(tok)) {
      if (major !== null) return null;
      money = true;
      currency = currencyOf(tok);
      major = flush();
      continue;
    }
    if (MINOR.test(tok)) {
      if (minor !== null) return null;
      money = true;
      if (!currency) currency = currencyOf(tok) ?? 'usd';
      minor = flush();
      if (major === null) major = 0;
      continue;
    }
    if (/^\d+$/.test(tok)) { current += Number(tok); seen = true; anyNumber = true; continue; }
    if (tok in SMALL) { current += SMALL[tok]; seen = true; anyNumber = true; continue; }
    if (tok === KK_HUNDRED) { current = (seen ? current : 1) * 100; seen = true; anyNumber = true; continue; }
    if (tok in SCALES) {
      total += (seen ? current : 1) * SCALES[tok];
      current = 0; seen = false; anyNumber = true;
      continue;
    }
    return null;
  }
  if (!anyNumber) return null;

  const rest = flush();
  if (major === null) major = rest;
  else if (minor === null && rest > 0) minor = rest; // «сто тенге пятьдесят»
  if (minor !== null && minor > 99) return null;

  const value = major + (minor ?? 0) / 100;
  return { value: negative ? -value : value, money, currency, negative };
}
