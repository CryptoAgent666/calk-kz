import {
  OGPO_BASE_PREMIUM_MRP,
  OGPO_BENEFIT_COEFF,
  OGPO_CLASSES,
  OGPO_ENTRY_COEFF,
  OGPO_ENTRY_TERMS,
  OGPO_EXPLOITATION_OVER_7Y_COEFF,
  OGPO_INSURER_SPREAD,
  OGPO_LEGAL_ENTITY_COEFF,
  OGPO_OTHER_SETTLEMENT_COEFF,
  OGPO_VEHICLE_TYPES,
  OGPO_YEAR_DAYS,
  findOgpoRegion,
  ogpoAgeExperienceCoeff,
  ogpoDraftTerritoryCoeff,
  ogpoTerritoryCoeff,
  type OgpoClass,
  type OgpoRegion,
} from '../data/ogpoCoefficients';
import { MRP } from '../data/budgetConstants';

/** Кто страхует: человек, ИП или крестьянское хозяйство, компания */
export type OgpoOwner = 'person' | 'ip' | 'company';
/** Год; сезон; до постановки на учёт; временный въезд — ст. 13 п. 3–4 Закона № 446-II */
export type OgpoPlan = 'year' | 'season' | 'transit' | 'entry';

export interface OgpoDriver {
  /** Младше 25 лет */
  young: boolean;
  /** Стаж меньше 2 лет */
  novice: boolean;
  bmClass: OgpoClass;
}

export interface OgpoInput {
  region: string;
  /** Не город областного значения: ещё × 0,8 (п. 4) */
  village?: boolean;
  vehicle: string;
  /** Машине больше 7 лет (п. 9) */
  old?: boolean;
  owner?: OgpoOwner;
  /** Такси, аренда и лизинг легковых, автобусы — для ИП и компаний */
  carrier?: boolean;
  drivers: OgpoDriver[];
  /** Льгота 50% (ст. 20), только для человека */
  benefit?: boolean;
  plan?: OgpoPlan;
  /** Дней в полисе — для сезонного и до постановки на учёт */
  days?: number;
  /** Строка таблицы п. 14-1 — для въезда */
  entryTerm?: number;
}

export interface OgpoDriverResult {
  ageExp: number;
  bmClass: OgpoClass;
  bonus: number;
  premium: number;
  min: number;
  max: number;
}

export interface OgpoResult {
  base: number;
  region: OgpoRegion;
  /** Регион участвует в цене: при въезде вместо него 4,4, до постановки на учёт его нет (п. 5) */
  usesRegion: boolean;
  settlement: number;
  vehicle: number;
  exploitation: number;
  benefit: number;
  term: number;
  drivers: OgpoDriverResult[];
  /** Чью премию платят: самую большую из посчитанных по каждому (п. 16) */
  payer: number;
  total: number;
  /** Пределы, в которых цену может менять страховщик */
  min: number;
  max: number;
  /** Цена по проекту коэффициентов на следующий год; null — регион в цене не участвует */
  draft: number | null;
}

/** Какой класс применят: при въезде всегда 13 (п. 6 Правил), ИП и компаниям — 3 или 3 + 80% (пп. 8, 9) */
const appliedClass = (chosen: OgpoClass, owner: OgpoOwner, carrier: boolean, plan: OgpoPlan, vehicle: string): OgpoClass => {
  if (plan === 'entry') return '13';
  if (owner !== 'person') return carrier ? 'carrier' : '3';
  // Первый договор на мотоцикл — класс 3 без надбавки (п. 5)
  return chosen === 'first' && vehicle === 'motorcycle' ? '3' : chosen;
};

export function ogpoPremium({
  region: regionId, village = false, vehicle: vehicleId, old = false, owner = 'person', carrier = false,
  drivers, benefit: hasBenefit = false, plan = 'year', days = OGPO_YEAR_DAYS, entryTerm = 0,
}: OgpoInput): OgpoResult {
  const region = findOgpoRegion(regionId) as OgpoRegion;
  const vehicle = (OGPO_VEHICLE_TYPES.find((v) => v.id === vehicleId) as { coefficient: number }).coefficient;
  const base = OGPO_BASE_PREMIUM_MRP * MRP;
  const usesRegion = plan === 'year' || plan === 'season';
  const settlement = usesRegion && village && !region.isCity ? OGPO_OTHER_SETTLEMENT_COEFF : 1;
  const exploitation = old ? OGPO_EXPLOITATION_OVER_7Y_COEFF : 1;
  const benefit = hasBenefit && owner === 'person' ? OGPO_BENEFIT_COEFF : 1;
  const term = plan === 'year' ? 1 : plan === 'entry' ? OGPO_ENTRY_TERMS[entryTerm] : days / OGPO_YEAR_DAYS;
  const territory = usesRegion ? ogpoTerritoryCoeff(region) : plan === 'entry' ? OGPO_ENTRY_COEFF : 1;

  const common = base * territory * settlement * vehicle * exploitation * benefit * term;
  // Компанию считают один раз: вместо возраста и стажа водителей — 1,2 (п. 8)
  const list = owner === 'company' ? drivers.slice(0, 1) : drivers;
  const results = list.map((d) => {
    const bmClass = appliedClass(d.bmClass, owner, carrier, plan, vehicleId);
    const ageExp = owner === 'company' ? OGPO_LEGAL_ENTITY_COEFF : ogpoAgeExperienceCoeff(d.young ? 24 : 25, d.novice ? 1 : 2);
    const premium = common * ageExp * OGPO_CLASSES[bmClass];
    // Поправочный коэффициент и коэффициент класса страховщик меняет на ±10%, надбавку первого договора — нет
    const steps = (usesRegion ? 1 : 0) + (bmClass === 'first' ? 0 : 1);
    return {
      ageExp, bmClass, bonus: OGPO_CLASSES[bmClass], premium,
      min: premium * (1 - OGPO_INSURER_SPREAD) ** steps,
      max: premium * (1 + OGPO_INSURER_SPREAD) ** steps,
    };
  });
  const payer = results.reduce((best, d, i) => (d.premium > results[best].premium ? i : best), 0);
  const total = results[payer].premium;
  return {
    base, region, usesRegion, settlement, vehicle, exploitation, benefit, term, drivers: results, payer, total,
    min: Math.max(...results.map((d) => d.min)),
    max: Math.max(...results.map((d) => d.max)),
    draft: usesRegion ? (total / ogpoTerritoryCoeff(region)) * ogpoDraftTerritoryCoeff(region) : null,
  };
}
