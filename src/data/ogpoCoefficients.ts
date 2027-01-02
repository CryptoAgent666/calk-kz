/**
 * Коэффициенты ОГПО ВТС — единый справочник для InsuranceCalculator и
 * CarTransferCalculator.
 *
 * Первоисточник: Закон РК от 01.07.2003 № 446-II «Об обязательном страховании
 * гражданско-правовой ответственности владельцев транспортных средств»,
 * статья 19 (adilet.zan.kz/rus/docs/Z030000446_).
 *
 * Годовая премия (ст. 19 п. 1) = базовая премия 1,9 МРП (п. 2), к которой
 * применяются коэффициенты пунктов 3–10. Территориальная часть — ДВА
 * сомножителя, а не один:
 *   п. 3   — коэффициент по территории регистрации ТС (таблица в самом Законе:
 *            от 1,00 по Жамбылской области до 2,96 по Алматы);
 *   п. 3-1 — поправочный коэффициент, который «дополнительно применяется»
 *            к коэффициенту п. 3; рассчитывается по убыточности региона и
 *            ежегодно утверждается АРРФР (пост. Правления № 72 от 13.11.2025,
 *            действует с 01.01.2026; диапазон 0,48–1,85).
 *
 * До 09.2026 калькуляторы умножали базу ТОЛЬКО на поправочный коэффициент —
 * премия занижалась в 1–3 раза, а порядок регионов инвертировался (Алматы
 * 0,71 выглядел самым дешёвым регионом вместо одного из самых дорогих).
 * Дефект зафиксирован Tier-2 23.08.2026 в реестре (ogpo_territory_coeff).
 * Сверка эффективных значений с рынком: страховщик «Халык» называет для
 * Алматы 2,31 (≈2,96 × поправочный своего года), finratings.kz считает
 * пример «Алматы, класс 3, опытный водитель» ≈ 35 200 ₸ — это порядок
 * величины двухфакторной модели, а не однофакторной (≈12 200 ₸).
 */

export interface OgpoRegion {
  id: string;
  /** Ключ i18n в неймспейсе calculators, общий для всех калькуляторов ОГПО. */
  labelKey: string;
  /** Коэффициент по территории регистрации — ст. 19 п. 3 Закона № 446-II. */
  registrationCoeff: number;
  /** Поправочный коэффициент — ст. 19 п. 3-1; пост. Правления АРРФР № 72 от 13.11.2025. */
  correctionCoeff: number;
  /** Поправочный коэффициент из проекта на 2027 год (10.12.2026). Не утверждён: только для строки «по проекту». */
  draftCoeff: number;
  /**
   * Столица / город республиканского значения: для них коэффициент
   * корректировки п. 4 (0,8 для иных населённых пунктов области) неприменим.
   */
  isCity?: boolean;
}

/**
 * Какой акт задаёт correctionCoeff и что известно о следующем. Когда АРРФР утвердит коэффициенты на 2027 год:
 * перенести draftCoeff (или принятые значения) в correctionCoeff, поменять OGPO_CORRECTION_ACT и поставить
 * OGPO_DRAFT = null — строки «по проекту» исчезнут с калькулятора, из таблицы, FAQ и разбора.
 */
export const OGPO_CORRECTION_ACT = {
  year: 2026,
  ru: 'Постановление Правления АРРФР от 13.11.2025 № 72',
  kk: 'ҚНРДА Басқармасының 2025 жылғы 13 қарашадағы № 72 қаулысы',
  short: '№ 72',
  doc: 'G2500000072',
};

/** Проект коэффициентов: значения сверены по трём публикациям 02.01.2027 (the-tenge.kz, lada.kz, airpress.kz). */
export const OGPO_DRAFT: { year: number; published: { ru: string; kk: string }; checked: { ru: string; kk: string } } | null = {
  year: 2027,
  published: { ru: '10 декабря 2026 года', kk: '2026 жылғы 10 желтоқсанда' },
  checked: { ru: '2 января 2027 года', kk: '2027 жылғы 2 қаңтарда' },
};

/** Базовая страховая премия — ст. 19 п. 2 Закона № 446-II. */
export const OGPO_BASE_PREMIUM_MRP = 1.9;

/**
 * Коэффициент корректировки для иных городов и населённых пунктов области —
 * ст. 19 п. 4. Таблица п. 3 задана «для столицы, городов республиканского и
 * областного значения»; для остальных населённых пунктов области премия
 * дополнительно умножается на 0,8.
 */
export const OGPO_OTHER_SETTLEMENT_COEFF = 0.8;

/** Коэффициент по сроку эксплуатации свыше 7 лет — ст. 19 п. 9. */
export const OGPO_EXPLOITATION_OVER_7Y_COEFF = 1.1;

/** Порог срока эксплуатации: «до 7 лет включительно» — коэффициент 1,00. */
export const OGPO_EXPLOITATION_THRESHOLD_YEARS = 7;

/** Коэффициент возраста/стажа для юридических лиц — ст. 19 п. 8. */
export const OGPO_LEGAL_ENTITY_COEFF = 1.2;

/** Льгота ст. 20: участники ВОВ и приравненные, ветераны боевых действий, инвалидность I–II групп, пенсионеры. */
export const OGPO_BENEFIT_COEFF = 0.5;

/** Временный въезд: вместо коэффициента территории — 4,4 (ст. 19 п. 5), срок — таблица п. 14-1. */
export const OGPO_ENTRY_COEFF = 4.4;
/** До 15 дней; 16 дней – 1 месяц; 2, 3 … 9 месяцев; 10 месяцев и больше */
export const OGPO_ENTRY_TERMS = [0.2, 0.3, 0.4, 0.5, 0.6, 0.65, 0.7, 0.8, 0.9, 0.95, 1];

/**
 * Полис меньше чем на 12 месяцев закон допускает только в случаях ст. 13 п. 4: сезонная эксплуатация (не меньше
 * шести месяцев — самые короткие, с февраля по июль, это 181 день), срок до постановки на учёт и временный въезд
 * (не меньше пяти календарных дней). «Полиса на месяц» для машины на учёте нет.
 */
export const OGPO_TERM_DAYS = { season: { min: 181, max: 364 }, transit: { min: 5, max: 364 } };
export const OGPO_YEAR_DAYS = 365;

/**
 * Классы бонус-малус — приложение к Правилам (V1600013928) в ред. пост. Председателя АРРФР от 30.11.2026 № 171,
 * с 15.12.2026: 15 классов, М1 и М2 нет. «first» — первый договор, класс 3 + 20% (п. 4); «carrier» — ИП и
 * компании с ОКЭД аренды и лизинга легковых, автобусных перевозок, такси, класс 3 + 80% (п. 9); «Mplus» — класс
 * М + 20% за ДТП с погибшими или в опьянении (пп. 7, 14).
 */
export const OGPO_CLASSES = {
  first: 1.2,
  '13': 0.7, '12': 0.73, '11': 0.76, '10': 0.79, '9': 0.82, '8': 0.85, '7': 0.88, '6': 0.91, '5': 0.94, '4': 0.97,
  '3': 1, '2': 1.4, '1': 1.55, '0': 2.3, M: 2.45, Mplus: 2.94,
  carrier: 1.8,
};
export type OgpoClass = keyof typeof OGPO_CLASSES;
/** Порядок в списке: первый полис, дальше от самого дешёвого класса к самому дорогому */
export const OGPO_CLASS_ORDER: OgpoClass[] = ['first', '13', '12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0', 'M', 'Mplus'];

/** Страховщик вправе отклонить коэффициент класса (п. 16 Правил, кроме первого договора) и поправочный (п. 3-1) */
export const OGPO_INSURER_SPREAD = 0.1;

/**
 * Регионы с обоими территориальными коэффициентами.
 * Порядок — по убыванию произведения (от самого дорогого региона к дешёвому).
 */
export const OGPO_REGIONS: OgpoRegion[] = [
  { id: 'astana-city', labelKey: 'insurance-premium.regions.astanaCity', registrationCoeff: 2.20, correctionCoeff: 1.44, draftCoeff: 1.52, isCity: true },
  { id: 'almaty-region', labelKey: 'insurance-premium.regions.almatyRegion', registrationCoeff: 1.78, correctionCoeff: 1.44, draftCoeff: 1.51 },
  { id: 'zhetysu-region', labelKey: 'insurance-premium.regions.zhetysuRegion', registrationCoeff: 1.78, correctionCoeff: 1.20, draftCoeff: 1.18 },
  { id: 'kostanay-region', labelKey: 'insurance-premium.regions.kostanayRegion', registrationCoeff: 1.95, correctionCoeff: 1.11, draftCoeff: 1.20 },
  { id: 'almaty-city', labelKey: 'insurance-premium.regions.almatyCity', registrationCoeff: 2.96, correctionCoeff: 0.71, draftCoeff: 0.75, isCity: true },
  { id: 'kyzylorda-region', labelKey: 'insurance-premium.regions.kyzylordaRegion', registrationCoeff: 1.09, correctionCoeff: 1.85, draftCoeff: 2.19 },
  { id: 'zhambyl-region', labelKey: 'insurance-premium.regions.zhambylRegion', registrationCoeff: 1.00, correctionCoeff: 1.74, draftCoeff: 1.89 },
  { id: 'turkestan-region', labelKey: 'insurance-premium.regions.turkestanRegion', registrationCoeff: 1.01, correctionCoeff: 1.69, draftCoeff: 1.89 },
  { id: 'karaganda-region', labelKey: 'insurance-premium.regions.karagandaRegion', registrationCoeff: 1.39, correctionCoeff: 1.18, draftCoeff: 1.35 },
  { id: 'shymkent-city', labelKey: 'insurance-premium.regions.shymkentCity', registrationCoeff: 1.01, correctionCoeff: 1.61, draftCoeff: 1.86, isCity: true },
  { id: 'abay-region', labelKey: 'insurance-premium.regions.abayRegion', registrationCoeff: 1.96, correctionCoeff: 0.80, draftCoeff: 0.95 },
  { id: 'akmola-region', labelKey: 'insurance-premium.regions.akmolaRegion', registrationCoeff: 1.32, correctionCoeff: 1.08, draftCoeff: 1.19 },
  { id: 'east-kazakhstan', labelKey: 'insurance-premium.regions.eastKazakhstan', registrationCoeff: 1.96, correctionCoeff: 0.72, draftCoeff: 0.79 },
  { id: 'west-kazakhstan', labelKey: 'insurance-premium.regions.westKazakhstan', registrationCoeff: 1.17, correctionCoeff: 1.19, draftCoeff: 1.35 },
  { id: 'ulytau-region', labelKey: 'insurance-premium.regions.ulytauRegion', registrationCoeff: 1.39, correctionCoeff: 0.99, draftCoeff: 1.08 },
  { id: 'aktobe-region', labelKey: 'insurance-premium.regions.aktobeRegion', registrationCoeff: 1.35, correctionCoeff: 1.02, draftCoeff: 1.28 },
  { id: 'pavlodar-region', labelKey: 'insurance-premium.regions.pavlodarRegion', registrationCoeff: 1.63, correctionCoeff: 0.82, draftCoeff: 0.87 },
  { id: 'atyrau-region', labelKey: 'insurance-premium.regions.atyrauRegion', registrationCoeff: 2.69, correctionCoeff: 0.48, draftCoeff: 0.56 },
  { id: 'mangystau-region', labelKey: 'insurance-premium.regions.mangystauRegion', registrationCoeff: 1.15, correctionCoeff: 0.79, draftCoeff: 0.86 },
  { id: 'north-kazakhstan', labelKey: 'insurance-premium.regions.northKazakhstan', registrationCoeff: 1.33, correctionCoeff: 0.67, draftCoeff: 0.75 },
];

/** Округление до 4 знаков: 2,96 × 0,71 в double даёт хвост, а он лезет в разметку. */
const round4 = (value: number) => Math.round(value * 10000) / 10000;

/** Итоговый территориальный множитель: п. 3 × п. 3-1. */
export const ogpoTerritoryCoeff = (region: OgpoRegion) =>
  round4(region.registrationCoeff * region.correctionCoeff);

/** То же по проекту на следующий год */
export const ogpoDraftTerritoryCoeff = (region: OgpoRegion) =>
  round4(region.registrationCoeff * region.draftCoeff);

const CITY_IDS = ['astana-city', 'almaty-city', 'shymkent-city'];
const REGION_ORDER = {
  ru: ['abay-region', 'akmola-region', 'aktobe-region', 'almaty-region', 'atyrau-region', 'east-kazakhstan', 'zhambyl-region', 'zhetysu-region', 'west-kazakhstan', 'karaganda-region', 'kostanay-region', 'kyzylorda-region', 'mangystau-region', 'pavlodar-region', 'north-kazakhstan', 'turkestan-region', 'ulytau-region'],
  kk: ['abay-region', 'akmola-region', 'aktobe-region', 'almaty-region', 'atyrau-region', 'west-kazakhstan', 'zhambyl-region', 'zhetysu-region', 'karaganda-region', 'kostanay-region', 'kyzylorda-region', 'mangystau-region', 'pavlodar-region', 'north-kazakhstan', 'turkestan-region', 'ulytau-region', 'east-kazakhstan'],
};
/** Для списка: города, дальше области по алфавиту языка */
export const ogpoRegionsFor = (lang: 'ru' | 'kk') =>
  [...CITY_IDS, ...REGION_ORDER[lang]].map((id) => OGPO_REGIONS.find((r) => r.id === id) as OgpoRegion);

export const findOgpoRegion = (id: string) => OGPO_REGIONS.find((r) => r.id === id);

export interface OgpoVehicleType {
  id: string;
  labelKey: string;
  coefficient: number;
}

/**
 * Коэффициенты по типу ТС — ст. 19 п. 6 Закона № 446-II (не акт АРРФР:
 * в пост. Правления № 72 их нет, там только 20 строк поправочных
 * коэффициентов). Градация задана Законом:
 *  — «В» — полная масса ≤ 3500 кг и ≤ 8 сидячих мест помимо водителя → 2,09;
 *  — автобусы до 16 пассажирских мест включительно → 3,26, свыше 16 → 3,45;
 *  — «С» — грузовые полной массой СВЫШЕ 3500 кг → 3,98;
 *  — троллейбусы, трамваи → 2,33; мототранспорт «А» → 1,00; прицепы «Е» → 1,00.
 * Отдельной строки «такси» в Законе нет: легковое такси идёт по 2,09, а надбавка
 * 80% зависит от вида деятельности ИП или компании (класс «carrier» выше).
 */
export const OGPO_VEHICLE_TYPES: OgpoVehicleType[] = [
  { id: 'passenger-car', labelKey: 'insurance-premium.vehicleTypes.passengerCar', coefficient: 2.09 },
  { id: 'light-truck', labelKey: 'insurance-premium.vehicleTypes.lightTruckUpTo35t', coefficient: 2.09 },
  { id: 'truck', labelKey: 'insurance-premium.vehicleTypes.truckOver35t', coefficient: 3.98 },
  { id: 'bus-up-to-16', labelKey: 'insurance-premium.vehicleTypes.busUpTo16', coefficient: 3.26 },
  { id: 'bus-over-16', labelKey: 'insurance-premium.vehicleTypes.busOver16', coefficient: 3.45 },
  { id: 'trolleybus', labelKey: 'insurance-premium.vehicleTypes.trolleybus', coefficient: 2.33 },
  { id: 'tram', labelKey: 'insurance-premium.vehicleTypes.tram', coefficient: 2.33 },
  { id: 'motorcycle', labelKey: 'insurance-premium.vehicleTypes.motorcycle', coefficient: 1.0 },
  { id: 'trailer', labelKey: 'insurance-premium.vehicleTypes.trailer', coefficient: 1.0 },
];

/**
 * Комбинированный коэффициент возраста и стажа — ст. 19 п. 7. В Законе это
 * ОДНА таблица из четырёх строк, а не два независимых множителя.
 */
export const ogpoAgeExperienceCoeff = (age: number, experience: number) => {
  if (age < 25) return experience < 2 ? 1.1 : 1.05;
  return experience < 2 ? 1.05 : 1.0;
};
