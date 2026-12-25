/**
 * Пропись → число для калькулятора «Цифры и сумма прописью» (обратный режим).
 * Понимает русский и казахский, в том числе казахский без спецбукв («елу мын», «кырык»)
 * и частую опечатку «елю», половины («полтора миллиона», «бір жарым миллион») и родительный
 * падеж («двухсот тысяч»). Примеры: «двести пятьдесят тысяч» → 250 000,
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
  // родительный падеж: «в размере двухсот пятидесяти тысяч»
  'одного': 1, 'одной': 1, 'двух': 2, 'трех': 3, 'четырех': 4, 'пяти': 5, 'шести': 6, 'семи': 7,
  'восьми': 8, 'девяти': 9, 'десяти': 10, 'одиннадцати': 11, 'двенадцати': 12, 'тринадцати': 13,
  'четырнадцати': 14, 'пятнадцати': 15, 'шестнадцати': 16, 'семнадцати': 17, 'восемнадцати': 18,
  'девятнадцати': 19, 'двадцати': 20, 'тридцати': 30, 'сорока': 40, 'пятидесяти': 50,
  'шестидесяти': 60, 'семидесяти': 70, 'восьмидесяти': 80, 'девяноста': 90, 'ста': 100,
  'двухсот': 200, 'трехсот': 300, 'четырехсот': 400, 'пятисот': 500, 'шестисот': 600,
  'семисот': 700, 'восьмисот': 800, 'девятисот': 900,
};
// «полтора миллиона», «полмиллиона»; «с половиной» и «жарым» прибавляют половину к названному числу
const HALF_WORDS: Record<string, number> = { 'полтора': 1.5, 'полторы': 1.5, 'полутора': 1.5 };
const HALF_SCALES: Record<string, number> = { 'полтысячи': 500, 'полмиллиона': 5e5, 'полмиллиарда': 5e8 };
const HALF = new Set(['половиной', 'жарым', 'жарты']);
// «жүз» в казахском — множитель: «екі жүз» = 2 × 100
const KK_HUNDRED = 'жуз';
const SCALES: Record<string, number> = {
  'тысяча': 1e3, 'тысячи': 1e3, 'тысяч': 1e3, 'тыс': 1e3, 'тыщ': 1e3, 'мын': 1e3,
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
// Слова из вопроса целиком: «как пишется миллион двести в цифрах», «елу мың теңге орысша»
const SKIP = new Set([
  'и', 'жане', 'это', 'будет', 'сколько', 'кандай', 'канша', 'с', 'в', 'на', 'как', 'пишется', 'написать',
  'размере', 'сумма', 'сумме', 'сумму', 'цифрах', 'цифрами', 'прописью', 'перевод', 'русском', 'русский', 'казахском',
  'орысша', 'казакша', 'калай', 'жазылады', 'санмен',
]);

export interface WordsNumber {
  /** Значение с копейками/тиынами: 50000.5 */
  value: number;
  /** Во вводе была валюта («тенге», «теңге», «тиын»…) */
  money: boolean;
  /** Какая валюта названа (по основной единице, иначе по разменной); «центы» без основной — доллар */
  currency: WordsCurrency | null;
  negative: boolean;
  /** «Миллион двести» в разговоре — 1 200 000 (слово «тысяч» пропущено); null, если второго прочтения нет */
  spoken: number | null;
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
  let lastScale = 0; // последний разряд в текущей части
  let spoken: number | null = null;

  const flush = () => {
    const v = total + current;
    if (lastScale >= 1e6 && current >= 10 && current % 10 === 0) spoken = total + current * (lastScale / 1000);
    total = 0; current = 0; seen = false; lastScale = 0;
    return v;
  };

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
    if (tok in HALF_WORDS) { current += HALF_WORDS[tok]; seen = true; anyNumber = true; continue; }
    if (tok in HALF_SCALES) { total += HALF_SCALES[tok]; anyNumber = true; continue; }
    if (HALF.has(tok)) {
      // «миллион с половиной» — половина миллиона, «два с половиной» — половина единицы
      if (!seen && total > 0) total += lastScale / 2;
      else { current += 0.5; seen = true; }
      anyNumber = true;
      continue;
    }
    if (tok === KK_HUNDRED) { current = (seen ? current : 1) * 100; seen = true; anyNumber = true; continue; }
    if (tok in SCALES) {
      total += (seen ? current : 1) * SCALES[tok];
      lastScale = SCALES[tok];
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
  return { value: negative ? -value : value, money, currency, negative, spoken: negative ? null : spoken };
}
