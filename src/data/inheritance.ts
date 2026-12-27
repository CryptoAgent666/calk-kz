/**
 * Наследство в РК: доли, обязательная доля, расходы у нотариуса. Общий расчёт калькулятора и разбора.
 *
 * Прочитано 27.12.2026 на old.adilet.zan.kz:
 *  - ГК (особенная часть) K990000409_, ст. 1040–1083: очереди 1061–1064, право представления 1067, иждивенцы 1068,
 *    обязательная доля 1069, срок 1072-2, свидетельство 1073, отказ 1074, приращение 1079, расходы и долги 1080–1081;
 *  - НП Верховного суда от 20.05.2026 № 4 (P260000004S, с 01.07.2026 вместо № 5 от 2009 года): п. 15 — кто нетрудоспособен
 *    (в том числе студенты-очники до 23 лет), п. 22 — обязательная доля от всех, кого призвал бы закон, п. 25 — сначала
 *    из незавещанной части, п. 30 — накопления в ЕНПФ не делятся с супругом;
 *  - Правила № 31 (V1200007447), п. 140: свидетельство — на каждый объект отдельно, всем вместе или каждому.
 *
 * ⚠️ Rollover: MRP. В ветке rollover-2027 — из budgetConstants.
 */
export const MRP = 4_325;

/** Ставки в МРП за одно свидетельство: приказ № 533, п. 2 пп. 10–11; НК ст. 667 п. 1 пп. 7–8 */
export const NOTARY = {
  private: { certificate: 4, spouse: 5 },
  state: { certificate: 1, spouse: 1 },
} as const;
export type Notary = keyof typeof NOTARY;

/** Регистрация права на квартиру или дом, физлицо, ₸ без НДС: приказ № 212/НҚ от 09.04.2024 (G24IPM00212) */
export const REGISTRATION = 1292.64;
export const VAT = 0.16;

/** Дальние очереди: 4 — прадеды, 5 и 6 — двоюродные, 7 — сводные и отчим с мачехой */
export const FAR_QUEUES = [4, 5, 6, 7] as const;
export type FarQueue = (typeof FAR_QUEUES)[number];

export interface Family {
  spouse: boolean;
  children: number;
  parents: number;
  siblings: number;
  grandparents: number;
  uncles: number;
  /** Умершие раньше дети, братья и сёстры, дяди и тёти: сколько потомков осталось у каждого */
  childBranches: number[];
  siblingBranches: number[];
  uncleBranches: number[];
  farQueue: FarQueue;
  far: number;
  /** Нетрудоспособные иждивенцы, ст. 1068 */
  dependents: number;
}

export const NOBODY: Family = {
  spouse: false, children: 0, parents: 0, siblings: 0, grandparents: 0, uncles: 0,
  childBranches: [], siblingBranches: [], uncleBranches: [], farQueue: 4, far: 0, dependents: 0,
};

export type HeirId = 'spouse' | 'child' | 'parent' | 'grandchild' | 'sibling' | 'grandparent' | 'nephew' | 'uncle' | 'cousin' | 'far' | 'dependent';

export interface Share {
  id: HeirId;
  /** Номер умершего раньше родственника, если наследуют его потомки */
  branch?: number;
  people: number;
  /** Доля каждого в наследстве — 1/den */
  den: number;
}

export interface Division {
  /** Какая очередь наследует: 1–7, 8 — только иждивенцы, 0 — никого */
  queue: number;
  /** На сколько равных частей делят наследство */
  parts: number;
  people: number;
  shares: Share[];
}

/** Доли по закону: одна очередь, поровну; потомки умершего раньше делят его часть между собой */
export function byLaw(f: Family): Division {
  const branches = (list: number[]) => list.filter((n) => n > 0);
  const count = (list: [HeirId, number][], tail: HeirId, dead: number[]) => ({ list, tail, dead: branches(dead) });
  const queues = [
    count([['spouse', f.spouse ? 1 : 0], ['child', f.children], ['parent', f.parents]], 'grandchild', f.childBranches),
    count([['sibling', f.siblings], ['grandparent', f.grandparents]], 'nephew', f.siblingBranches),
    count([['uncle', f.uncles]], 'cousin', f.uncleBranches),
    count([['far', f.far]], 'far', []),
  ];
  const size = (q: (typeof queues)[number]) => q.list.reduce((s, [, n]) => s + n, 0) + q.dead.length;
  const at = queues.findIndex((q) => size(q) > 0);
  const own = at < 0 ? 0 : size(queues[at]);
  const parts = own + f.dependents;
  if (parts === 0) return { queue: 0, parts: 0, people: 0, shares: [] };

  const shares: Share[] = [];
  if (at >= 0) {
    const q = queues[at];
    q.list.forEach(([id, people]) => { if (people > 0) shares.push({ id, people, den: parts }); });
    q.dead.forEach((people, i) => shares.push({ id: q.tail, branch: i + 1, people, den: parts * people }));
  }
  if (f.dependents > 0) shares.push({ id: 'dependent', people: f.dependents, den: parts });
  return { queue: at < 0 ? 8 : at === 3 ? f.farQueue : at + 1, parts, people: shares.reduce((s, x) => s + x.people, 0), shares };
}

export interface Property {
  total: number;
  /** Нажито в браке — половина принадлежит супругу и в наследство не входит */
  joint: number;
  /** Долги умершего и расходы на похороны, ст. 1080–1081 */
  debts: number;
}

export function estateOf(p: Property, spouse: boolean) {
  const joint = spouse ? Math.min(p.joint, p.total) : 0;
  const half = joint / 2;
  const gross = p.total - half;
  return { half, gross, net: Math.max(0, gross - p.debts) };
}

export interface Protected { children: number; spouse: boolean; parents: number }

/**
 * Обязательная доля (ст. 1069): не меньше половины доли по закону. Сначала её берут из незавещанной части,
 * недостающее — из завещанной (НП № 4, п. 25). willed — какая часть наследства завещана, 0…1.
 */
export function withWill(f: Family, who: Protected, estate: number, willed: number) {
  const { parts, queue } = byLaw(f);
  const first = queue === 1;
  const people = first ? Math.min(who.children, f.children) + (who.spouse && f.spouse ? 1 : 0) + Math.min(who.parents, f.parents) : 0;
  const den = parts * 2;
  const minimum = parts > 0 ? estate / den : 0;
  const open = estate * (1 - willed);
  const equal = parts > 0 ? open / parts : 0;
  const each = Math.max(minimum, equal);
  const need = people * (each - equal);
  const fromOpen = Math.min(need, equal * (parts - people));
  return {
    people, den, minimum,
    /** Сколько получит каждый, у кого есть обязательная доля */
    each,
    /** Остальным наследникам по закону из незавещанной части — всем вместе */
    others: equal * (parts - people) - fromOpen,
    /** Наследникам по завещанию — всем вместе */
    byWill: estate * willed - (need - fromOpen),
  };
}

/** Свидетельства: одно на всех или каждому своё, на каждый объект отдельно */
export function notaryCost(notary: Notary, objects: number, people: number, hasHalf: boolean) {
  const { certificate, spouse } = NOTARY[notary];
  const half = hasHalf ? spouse * MRP : 0;
  return { half, together: certificate * objects * MRP + half, separate: certificate * objects * people * MRP + half };
}

/** Доля каждого во всём имуществе, если оно целиком общее (супругу — вместе с его половиной) или целиком личное */
export function wholeShare(share: Share, joint: boolean): [number, number] {
  if (!joint) return [1, share.den];
  if (share.id !== 'spouse') return [1, share.den * 2];
  return share.den % 2 === 1 ? [(share.den + 1) / 2, share.den] : [share.den + 1, share.den * 2];
}
