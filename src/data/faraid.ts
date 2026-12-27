/**
 * Наследство по шариату (фараид, мирас), ханафитский мазхаб. Общий расчёт калькулятора и разбора. От года и МРП не зависит.
 *
 * Прочитано 27.12.2026:
 *  - Коран 4:11, 4:12, 4:176;
 *  - Р. М. Нургалеев, «Наследственное право в исламе» (учебное пособие, Казань, 2009): доли — гл. II, остаток и исключение —
 *    гл. III (3.1–3.2), аул и радд — 3.3, дедушка с братьями — 4.1;
 *  - ДУМК, пятничная проповедь о мирасе, 18.08.2023: порядок «похороны → долги → завещание до трети → наследники».
 *
 * С шафиитами расчёт расходится в двух случаях, оба помечены полем shafii: дедушка вместе с братьями и сёстрами
 * и аль-мушарака (муж, мать или бабушка, двое и больше единоутробных, родной брат).
 */
import { byLaw, NOBODY } from './inheritance';

export type Frac = readonly [number, number];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const fr = (n: number, d: number): Frac => { const g = gcd(n, d) || 1; return [n / g, d / g]; };
const add = (a: Frac, b: Frac) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a: Frac, b: Frac) => fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a: Frac, b: Frac) => fr(a[0] * b[0], a[1] * b[1]);
const div = (a: Frac, b: Frac) => fr(a[0] * b[1], a[1] * b[0]);
export const value = (a: Frac) => a[0] / a[1];
const ZERO: Frac = [0, 1];
const ONE: Frac = [1, 1];

/** Родня по отцовской линии после братьев: наследует только самый близкий вид */
export const AGNATES = ['nephew', 'halfNephew', 'uncle', 'halfUncle', 'cousin', 'halfCousin'] as const;
export type Agnate = (typeof AGNATES)[number];

export type HeirKey =
  | 'husband' | 'wife' | 'son' | 'daughter' | 'grandson' | 'granddaughter' | 'father' | 'mother' | 'grandfather'
  | 'grandmaMother' | 'grandmaFather' | 'brother' | 'sister' | 'halfBrother' | 'halfSister' | 'uterine' | Agnate;

/** Сколько кого осталось. Внуки — дети сына; дедушка — отец отца; half — общий только отец; uterine — общая только мать */
export type Kin = Record<Exclude<HeirKey, Agnate>, number> & { agnate: Agnate; agnates: number };

export const NO_KIN: Kin = {
  husband: 0, wife: 0, son: 0, daughter: 0, grandson: 0, granddaughter: 0, father: 0, mother: 0, grandfather: 0,
  grandmaMother: 0, grandmaFather: 0, brother: 0, sister: 0, halfBrother: 0, halfSister: 0, uterine: 0, agnate: 'nephew', agnates: 0,
};

/** Почему доля такая: ключ подписи. rest — весь остаток, restMan и restWoman — остаток братьев с сёстрами 2 : 1 */
export type Rule =
  | 'spouseKids' | 'spouseAlone' | 'rest' | 'restMan' | 'restWoman' | 'one' | 'many' | 'completes' | 'afterDaughters'
  | 'parentKids' | 'fatherBoth' | 'fatherRest' | 'motherSiblings' | 'motherThird' | 'motherRest' | 'grandma' | 'uterineOne' | 'uterineMany';

export interface Portion {
  key: HeirKey;
  people: number;
  /** Доля всей группы и одного человека */
  share: Frac;
  each: Frac;
  /** Доля одного человека до аула или радда, если она изменилась */
  was?: Frac;
  rule: Rule;
}

export interface Excluded { key: HeirKey; people: number; by: HeirKey | 'rest' }

export interface Division {
  portions: Portion[];
  excluded: Excluded[];
  /** Аул: сумма долей больше целого, знаменатель вырос с from до to */
  awl?: { from: number; to: number };
  radd: boolean;
  shafii?: 'grandfather' | 'mushtaraka';
  /** Нераспределённый остаток: остались только супруг или дальние родственники */
  remainder: Frac;
  /** На сколько равных частей удобно разделить имущество, чтобы каждому досталось целое число */
  parts: number;
}

interface Entry { key: HeirKey; people: number; share: Frac; rule: Rule; units?: number }

export function faraid(k: Kin): Division {
  const sons = k.son > 0;
  const grandsons = !sons && k.grandson > 0;
  const male = sons || grandsons;
  const female = !sons && k.daughter + k.granddaughter > 0;
  const kids = male || female;
  const father = k.father > 0;
  const grandfather = !father && k.grandfather > 0;
  const spouse = k.husband > 0 || k.wife > 0;
  const siblings = k.brother + k.sister + k.halfBrother + k.halfSister + k.uterine;

  const fixed: Entry[] = [];
  const excluded: Excluded[] = [];
  const out = (key: HeirKey, people: number, by: Excluded['by']) => { if (people > 0) excluded.push({ key, people, by }); };
  const fix = (key: HeirKey, people: number, n: number, d: number, rule: Rule) => fixed.push({ key, people, share: fr(n, d), rule });
  /** Дочери и сёстры без брата: одной половина, двум и больше — 2/3 на всех */
  const women = (key: HeirKey, people: number) => (people === 1 ? fix(key, 1, 1, 2, 'one') : fix(key, people, 2, 3, 'many'));

  // 1. Супруги
  if (k.husband > 0) fix('husband', 1, 1, kids ? 4 : 2, kids ? 'spouseKids' : 'spouseAlone');
  if (k.wife > 0) fix('wife', k.wife, 1, kids ? 8 : 4, kids ? 'spouseKids' : 'spouseAlone');

  // 2. Дети и внуки от сына. rest — кто забирает остаток, units — сколько частей у группы
  let rest: Entry[] = [];
  const pair = (man: HeirKey, men: number, woman: HeirKey, sisters: number) => {
    rest = [{ key: man, people: men, share: ZERO, rule: sisters > 0 ? 'restMan' : 'rest', units: men * 2 }];
    if (sisters > 0) rest.push({ key: woman, people: sisters, share: ZERO, rule: 'restWoman', units: sisters });
  };
  if (sons) pair('son', k.son, 'daughter', k.daughter);
  else if (k.daughter > 0) women('daughter', k.daughter);

  const closerChild = sons ? 'son' : 'daughter';
  if (sons) out('grandson', k.grandson, 'son');
  else if (grandsons) pair('grandson', k.grandson, 'granddaughter', k.granddaughter);
  if (k.granddaughter > 0 && !grandsons) {
    if (sons || k.daughter > 1) out('granddaughter', k.granddaughter, closerChild);
    else if (k.daughter === 1) fix('granddaughter', k.granddaughter, 1, 6, 'completes');
    else women('granddaughter', k.granddaughter);
  }

  // 3. Отец, без него — дедушка: 1/6 при детях, при одних дочерях ещё и остаток, без детей — весь остаток
  const elder: HeirKey | null = father ? 'father' : grandfather ? 'grandfather' : null;
  if (father) out('grandfather', k.grandfather, 'father');
  if (elder) {
    if (kids) fix(elder, 1, 1, 6, male ? 'parentKids' : 'fatherBoth');
    if (!male) rest = [{ key: elder, people: 1, share: ZERO, rule: kids ? 'fatherBoth' : 'fatherRest', units: 1 }];
  }

  // 4. Мать и бабушки. Умарийя: супруг, отец и мать без детей — матери треть того, что осталось после супруга
  const umariyya = k.mother > 0 && father && spouse && !kids && siblings < 2;
  if (k.mother > 0) {
    if (kids) fix('mother', 1, 1, 6, 'parentKids');
    else if (siblings >= 2) fix('mother', 1, 1, 6, 'motherSiblings');
    else if (umariyya) fixed.push({ key: 'mother', people: 1, share: mul(fr(1, 3), sub(ONE, fixed[0].share)), rule: 'motherRest' });
    else fix('mother', 1, 1, 3, 'motherThird');
    out('grandmaMother', k.grandmaMother, 'mother');
    out('grandmaFather', k.grandmaFather, 'mother');
  } else {
    const paternal = father ? 0 : k.grandmaFather;
    if (father) out('grandmaFather', k.grandmaFather, 'father');
    const n = k.grandmaMother + paternal;
    if (k.grandmaMother > 0) fix('grandmaMother', 1, 1, 6 * n, 'grandma');
    if (paternal > 0) fix('grandmaFather', 1, 1, 6 * n, 'grandma');
  }

  // 5. Братья и сёстры. Всех исключают отец, дедушка, сын и внук; единоутробных — ещё и дочери
  const blocker: HeirKey | null = sons ? 'son' : grandsons ? 'grandson' : elder;
  if (blocker || kids) out('uterine', k.uterine, blocker ?? (k.daughter > 0 ? 'daughter' : 'granddaughter'));
  else if (k.uterine > 0) fix('uterine', k.uterine, 1, k.uterine === 1 ? 6 : 3, k.uterine === 1 ? 'uterineOne' : 'uterineMany');

  let closed: HeirKey | null = blocker;
  if (closed) {
    out('brother', k.brother, closed); out('sister', k.sister, closed);
  } else if (k.brother > 0) {
    pair('brother', k.brother, 'sister', k.sister);
    closed = 'brother';
  } else if (k.sister > 0) {
    if (kids) {
      rest = [{ key: 'sister', people: k.sister, share: ZERO, rule: 'afterDaughters', units: 1 }];
      closed = 'sister';
    } else women('sister', k.sister);
  }

  if (closed) {
    out('halfBrother', k.halfBrother, closed); out('halfSister', k.halfSister, closed);
  } else if (k.halfBrother > 0) {
    pair('halfBrother', k.halfBrother, 'halfSister', k.halfSister);
    closed = 'halfBrother';
  } else if (k.halfSister > 0) {
    if (kids) {
      rest = [{ key: 'halfSister', people: k.halfSister, share: ZERO, rule: 'afterDaughters', units: 1 }];
      closed = 'halfSister';
    } else if (k.sister > 1) out('halfSister', k.halfSister, 'sister');
    else if (k.sister === 1) fix('halfSister', k.halfSister, 1, 6, 'completes');
    else women('halfSister', k.halfSister);
  }

  // 6. Племянники, дяди и двоюродные братья по отцу
  if (closed) out(k.agnate, k.agnates, closed);
  else if (k.agnates > 0) rest = [{ key: k.agnate, people: k.agnates, share: ZERO, rule: 'rest', units: 1 }];

  // 7. Аул, остаток, радд
  const before = fixed.map((e) => e.share);
  const total = before.reduce(add, ZERO);
  let left = value(total) > 1 ? ZERO : sub(ONE, total);
  let awl: Division['awl'];
  if (value(total) > 1) {
    const from = before.reduce((m, s) => (m * s[1]) / gcd(m, s[1]), 1);
    awl = { from, to: before.reduce((m, s) => m + (s[0] * from) / s[1], 0) };
    fixed.forEach((e) => { e.share = div(e.share, total); });
  }
  const nothing = value(left) === 0;
  const units = rest.reduce((s, e) => s + (e.units ?? 0), 0);
  rest.forEach((e) => {
    e.share = mul(left, fr(e.units ?? 0, units));
    const own = fixed.find((x) => x.key === e.key);
    if (own) own.share = add(own.share, e.share);
    else if (nothing) out(e.key, e.people, 'rest');
    else fixed.push(e);
  });
  if (rest.length > 0) left = ZERO;

  let radd = false;
  if (value(left) > 0) {
    const kin = fixed.filter((e) => e.key !== 'husband' && e.key !== 'wife');
    const base = kin.map((e) => e.share).reduce(add, ZERO);
    if (kin.length > 0) {
      kin.forEach((e) => { e.share = add(e.share, mul(left, div(e.share, base))); });
      left = ZERO;
      radd = true;
    }
  }

  const portions = fixed.map((e, i): Portion => {
    const n = fr(1, e.people);
    const old = before[i];
    const changed = (awl || radd) && old && value(old) !== value(e.share);
    return { key: e.key, people: e.people, share: e.share, each: mul(e.share, n), ...(changed ? { was: mul(old, n) } : {}), rule: e.rule };
  });

  const agnateSiblings = k.brother + k.sister + k.halfBrother + k.halfSister;
  const shafii = grandfather && !male && agnateSiblings > 0 ? 'grandfather'
    : !elder && !kids && k.husband > 0 && k.mother + k.grandmaMother + k.grandmaFather > 0 && k.uterine > 1 && k.brother > 0 ? 'mushtaraka'
      : undefined;

  return {
    portions, excluded, awl, radd, shafii, remainder: left,
    parts: [...portions.map((p) => p.each), left].reduce((m, s) => (m * s[1]) / gcd(m, s[1]), 1),
  };
}

/**
 * Кого из родни имеет смысл спрашивать: остальных исключают уже указанные наследники.
 * Скрытое поле в расчёт не попадает.
 */
export function asked(k: Kin): Record<'grandchildren' | 'grandfather' | 'grandmaMother' | 'grandmaFather' | 'siblings' | 'half' | 'uterine' | 'agnates', boolean> {
  const male = k.son > 0 || k.grandson > 0;
  const kids = male || k.daughter + k.granddaughter > 0;
  const elder = k.father > 0 || k.grandfather > 0;
  // Двое братьев или сестёр уменьшают долю матери, даже если сами ничего не получают
  const count = k.mother > 0 && !kids;
  // При дедушке братьев спрашиваем: у ханафитов он их исключает, у шафиитов — нет
  const siblings = !male && k.father === 0;
  const half = siblings && k.brother === 0 && !(k.sister > 0 && kids);
  return {
    grandchildren: k.son === 0,
    grandfather: k.father === 0,
    grandmaMother: k.mother === 0,
    grandmaFather: k.mother === 0 && k.father === 0,
    siblings: siblings || count,
    half: half || count,
    uterine: !kids && (!elder || count),
    agnates: half && !elder && k.halfBrother === 0 && !(k.halfSister > 0 && kids),
  };
}

/** Оставляет только тех, кого спрашивали */
export function visible(k: Kin): Kin {
  const a = asked(k);
  const only = (show: boolean, n: number) => (show ? n : 0);
  return {
    ...k,
    grandson: only(a.grandchildren, k.grandson), granddaughter: only(a.grandchildren, k.granddaughter), grandfather: only(a.grandfather, k.grandfather),
    grandmaMother: only(a.grandmaMother, k.grandmaMother), grandmaFather: only(a.grandmaFather, k.grandmaFather),
    brother: only(a.siblings, k.brother), sister: only(a.siblings, k.sister), halfBrother: only(a.half, k.halfBrother), halfSister: only(a.half, k.halfSister),
    uterine: only(a.uterine, k.uterine), agnates: only(a.agnates, k.agnates),
  };
}

/** Доля одного человека по Гражданскому кодексу РК для той же семьи: очереди, поровну; внуков и племянников считаем детьми одного умершего */
export function byCode(k: Kin): Partial<Record<HeirKey, Frac>> {
  const is = (...kinds: Agnate[]) => (kinds.includes(k.agnate) ? k.agnates : 0);
  const d = byLaw({
    ...NOBODY,
    spouse: k.husband + k.wife > 0,
    children: k.son + k.daughter,
    parents: k.father + k.mother,
    childBranches: [k.grandson + k.granddaughter],
    siblings: k.brother + k.sister + k.halfBrother + k.halfSister + k.uterine,
    grandparents: k.grandfather + k.grandmaMother + k.grandmaFather,
    siblingBranches: [is('nephew', 'halfNephew')],
    uncles: is('uncle', 'halfUncle'),
    uncleBranches: [is('cousin', 'halfCousin')],
  });
  const of = (id: string): Frac => { const s = d.shares.find((x) => x.id === id); return s ? [1, s.den] : ZERO; };
  const all: Record<Exclude<HeirKey, Agnate>, Frac> = {
    husband: of('spouse'), wife: of('spouse'), son: of('child'), daughter: of('child'), grandson: of('grandchild'), granddaughter: of('grandchild'),
    father: of('parent'), mother: of('parent'), grandfather: of('grandparent'), grandmaMother: of('grandparent'), grandmaFather: of('grandparent'),
    brother: of('sibling'), sister: of('sibling'), halfBrother: of('sibling'), halfSister: of('sibling'), uterine: of('sibling'),
  };
  const far = k.agnate === 'nephew' || k.agnate === 'halfNephew' ? of('nephew') : k.agnate === 'uncle' || k.agnate === 'halfUncle' ? of('uncle') : of('cousin');
  const res: Partial<Record<HeirKey, Frac>> = {};
  (Object.keys(all) as (keyof typeof all)[]).forEach((key) => { if (k[key] > 0) res[key] = all[key]; });
  if (k.agnates > 0) res[k.agnate] = far;
  return res;
}

/** Из имущества сначала платят за похороны и долги, затем исполняют завещание — не больше трети того, что осталось */
export function estate(total: number, debts: number, will: number) {
  const clean = Math.max(0, total - debts);
  const limit = clean / 3;
  const given = Math.min(will, limit);
  return { clean, limit, given, cut: will > limit + 0.5, net: clean - given };
}
