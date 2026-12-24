/**
 * Разбор госномера «777 ABC» и госпошлина за него — НК РК ст. 667 п. 3 пп. 7 (K2500000214).
 * Ставки в МРП от года не зависят; МРП — в FancyPlatesCalculator.tsx и в data/guides/fancy-plates.ts.
 */
export type PlateCategoryId =
  | 'premiumLetters' | 'premium' | 'roundLetters' | 'round' | 'popularLetters'
  | 'mirrorLetters' | 'triplet' | 'mirror' | 'custom' | 'standard';

export const PLATE_MRP: Record<PlateCategoryId, number> = {
  premiumLetters: 285,
  premium: 228,
  roundLetters: 194,
  round: 137,
  popularLetters: 114,
  mirrorLetters: 72,
  triplet: 57,
  mirror: 15,
  custom: 10,
  standard: 2.8,
};

const ELITE = ['001', '002', '003', '004', '005', '006', '007', '008', '009', '777'];
const ROUND = ['100', '111', '200', '222', '300', '333', '400', '444', '500', '555', '600', '666', '700', '800', '888', '900', '999'];
const TENS = ['010', '020', '030', '040', '050', '060', '070', '077', '080', '090', '707'];
/** 80 чисел 101…989: крайние цифры равны, средняя другая. 707 закон относит к десяткам, 0x0 — тоже. */
const isMirror = (d: string) => d[0] !== '0' && d[0] === d[2] && d[1] !== d[0] && d !== '707';

/** Разряд номера, который владелец выбрал сам; случайный номер — всегда standard. */
export function classifyPlate(digits: string, letters: string): PlateCategoryId {
  const same = letters.length === 3 && letters[0] === letters[1] && letters[1] === letters[2];
  if (ELITE.includes(digits)) return same ? 'premiumLetters' : 'premium';
  if (ROUND.includes(digits)) return same ? 'roundLetters' : 'round';
  if (TENS.includes(digits)) return same ? 'popularLetters' : 'triplet';
  if (isMirror(digits)) return same ? 'mirrorLetters' : 'mirror';
  return same ? 'triplet' : 'custom';
}

/**
 * Сочетания, которые МВД не выдаёт физлицам даже по заказу (ответ пресс-службы, kolesa.kz, 04.02.2026).
 * Перечень ведомственный и может меняться — на странице это предупреждение, а не отказ.
 */
const NOT_ISSUED = new Set((
  'GEI GEY GAY JID GON GAD CON QUM GOD EBI EPT IIM ISK GOS IIN QYS JUN BOQ SIK SYK QOR QAS QOI JOI JYN HUI XUI HUY HYI XUY '
  + 'QUL QAN JUT QYQ TYQ JMI GAI VOR BOP FUK FAK FUC FAC LOH LOX IOX IOH COX KOX AAM AMM BOK CEX FBP FBR HER KAL KOT MAL OON '
  + 'SOR SOP SOS SEX USA XER XYE ZEK'
).split(' '));

export const isLettersNotIssued = (letters: string) => NOT_ISSUED.has(letters);

/** Кириллица, которую не отличить на вид от латиницы: «777 АВС» с русской раскладки. */
const LOOKALIKE: Record<string, string> = {
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X', І: 'I', Һ: 'H',
};

export type PlateParse =
  | { status: 'empty' | 'digits' | 'letters' | 'zero' | 'format' }
  | { status: 'ok'; digits: string; letters: string; region: string; text: string };

/** «777», «777 abc», «777-АВС 02» → цифры, буквы, регион. */
export function parsePlate(raw: string): PlateParse {
  const s = [...raw.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '')].map((c) => LOOKALIKE[c] ?? c).join('');
  if (!s) return { status: 'empty' };
  if (/[^A-Z0-9]/.test(s)) return { status: 'letters' };
  if (/^\d{1,2}$/.test(s)) return { status: 'digits' };
  const m = /^(\d{3})(?:([A-Z]{1,3})(\d{0,2}))?$/.exec(s);
  if (!m) return { status: 'format' };
  const [, digits, letters = '', region = ''] = m;
  if (digits === '000') return { status: 'zero' };
  return { status: 'ok', digits, letters, region, text: [digits, letters, region].filter(Boolean).join(' ') };
}
