/**
 * Цены умры и хаджа — единственное место: калькулятор, разбор, FAQ, примеры, быстрый ответ и description
 * берут их отсюда (в calculators.json — через {{umraStdKzt}} и др., см. pilgrimageVars и i18n/config.ts).
 *
 * Как обновить: посмотреть открытые вылеты, поправить константы и таблицы в guides/hajj.ts.
 * Источники на 25.12.2026:
 * - hajj-umra.kz/tury — 65 вылетов умры трёх операторов: стандарт 685 600–870 500 ₸, премиум 5★ 1 078 700–1 407 000 ₸;
 * - muzdalifa.kz/umra-price — 24 вылета: 575 000–820 000 ₸ за 7–14 дней, медиана 620 000 ₸; весь Рамадан 990 000 ₸;
 * - kaaba-travel.kz — $1 450 / 1 550 / 2 500 / 2 800; atlas.kz — $1 750;
 * - хадж 2027: informburo.kz 12.11.2026 (опрос четырёх операторов) — от $6 500, в среднем $7 500, премиум до $30 000;
 * - курбан (хадй): 720 риалов — единая цена проекта Adahi на хадж 2026 (saudigazette.com.sa), цена 2027 не объявлена;
 * - прививка ACWY: 15 000–30 000 ₸ (hajj-umra.kz), от 33 000 ₸ (103.kz, Алматы).
 */
export type TripType = 'hajj' | 'umra';
export type TourClass = 'economy' | 'standard' | 'premium';

export const PRICES_DATE = '2026-12-25';
/** Курс НБРК на 25.12.2026 — 459,23; после загрузки страницы калькулятор подставляет курс дня. */
export const USD_RATE = 459;
/** Риал привязан к доллару: 3,75 за доллар. */
export const SAR_PER_USD = 3.75;

export const TOUR_USD: Record<TripType, Record<TourClass, number>> = {
  umra: { economy: 1350, standard: 1750, premium: 2500 },
  hajj: { economy: 6500, standard: 7500, premium: 12000 },
};
export const HAJJ_MAX_USD = 30000;
/** Самый дешёвый открытый вылет на умру (Астана, 4–13 января 2027). */
export const UMRA_FROM_KZT = 575000;
export const KURBAN_SAR = 720;
export const KURBAN_USD = KURBAN_SAR / SAR_PER_USD; // 192
export const VACCINE_KZT = 30000;
export const POCKET_USD = 300;

export interface TripInput {
  tourKzt: number;
  usdRate: number;
  kurbanUsd: number;
  vaccineKzt: number;
  pocketUsd: number;
  persons: number;
  months: number;
}

/** Расход на человека, на всех и сколько откладывать в месяц — в целых тенге. */
export function tripTotal(i: TripInput) {
  const kurban = Math.round(i.kurbanUsd * i.usdRate);
  const pocket = Math.round(i.pocketUsd * i.usdRate);
  const perPerson = Math.round(i.tourKzt) + kurban + Math.round(i.vaccineKzt) + pocket;
  const total = perPerson * i.persons;
  return { kurban, pocket, perPerson, total, monthly: i.months > 0 ? Math.ceil(total / i.months) : 0 };
}

const NBSP = String.fromCharCode(160);
const n = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
const thousand = (x: number) => n(Math.round(x / 1000) * 1000);
const mln = (x: number) => (Math.round(x / 100000) / 10).toFixed(1).replace('.', ',');
const one = (trip: TripType, cls: TourClass, persons = 1) => tripTotal({
  tourKzt: TOUR_USD[trip][cls] * USD_RATE,
  usdRate: USD_RATE,
  kurbanUsd: trip === 'hajj' ? KURBAN_USD : 0,
  vaccineKzt: VACCINE_KZT,
  pocketUsd: POCKET_USD,
  persons,
  months: 12,
});

/** Значения для текстов ({{…}} в calculators.json, примеры, быстрый ответ, description). */
export const pilgrimageVars = {
  tripRate: USD_RATE,
  umraFrom: n(UMRA_FROM_KZT),
  umraEcoUsd: n(TOUR_USD.umra.economy),
  umraStdUsd: n(TOUR_USD.umra.standard),
  umraPremUsd: n(TOUR_USD.umra.premium),
  umraEcoKzt: thousand(TOUR_USD.umra.economy * USD_RATE),
  umraStdKzt: thousand(TOUR_USD.umra.standard * USD_RATE),
  umraPremKzt: thousand(TOUR_USD.umra.premium * USD_RATE),
  hajjMinUsd: n(TOUR_USD.hajj.economy),
  hajjAvgUsd: n(TOUR_USD.hajj.standard),
  hajjVipUsd: n(TOUR_USD.hajj.premium),
  hajjMaxUsd: n(HAJJ_MAX_USD),
  hajjMinMln: mln(TOUR_USD.hajj.economy * USD_RATE),
  hajjAvgMln: mln(TOUR_USD.hajj.standard * USD_RATE),
  hajjMaxMln: mln(HAJJ_MAX_USD * USD_RATE),
  hajjMinTotalMln: mln(one('hajj', 'economy').total),
  hajjAvgTotalMln: mln(one('hajj', 'standard').total),
  tripVaccine: n(VACCINE_KZT),
  tripPocketUsd: n(POCKET_USD),
  tripPocketKzt: n(one('umra', 'standard').pocket),
  tripKurbanSar: n(KURBAN_SAR),
  tripKurbanUsd: n(KURBAN_USD),
  tripKurbanKzt: n(one('hajj', 'economy').kurban),
  umraStdTour: n(TOUR_USD.umra.standard * USD_RATE),
  umraStdTotal: n(one('umra', 'standard').total),
  umraStdTotalApprox: thousand(one('umra', 'standard').total),
  umraEcoTour2: n(TOUR_USD.umra.economy * USD_RATE * 2),
  umraEcoTotal2: n(one('umra', 'economy', 2).total),
  umraEcoMonthly2: n(one('umra', 'economy', 2).monthly),
  hajjMinTour: n(TOUR_USD.hajj.economy * USD_RATE),
  hajjMinTotal: n(one('hajj', 'economy').total),
  hajjMinMonthly: n(one('hajj', 'economy').monthly),
  hajjAvgTour: n(TOUR_USD.hajj.standard * USD_RATE),
  hajjAvgTotal: n(one('hajj', 'standard').total),
};
