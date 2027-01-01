/**
 * Тарифы на тепловую энергию для населения и нормы потребления без приборов учёта — общие для
 * калькулятора (components/calculators/HeatingBillCalculator.tsx) и разбора (data/guides/heating.ts).
 * Модуль без импортов: его читает и node-сверка разбора.
 *
 * Ветка rollover-2027: здесь уже тарифы с 01.01.2027 (Алматы № 162-ОД, Астана № 23-НҚ прил. 1),
 * since = '01.01.2027' у этих городов; в main до 01.01.2027 — тарифы 2026 года.
 */
export interface MonthlyNorm {
  month: string;
  norm: number;
  descriptionKey: string;
}

export interface CityHeatingData {
  id: string;
  nameKey: string;
  /** С какой даты действуют тарифы, ДД.ММ.ГГГГ (для разбора) */
  since?: string;
  /** Страница поставщика с тарифами */
  source?: string;
  /** Среднеотпускной тариф для населения (с НДС). */
  tariffPerGcal: number;
  /** Дифференцированные тарифы: дом с общедомовым прибором учёта (ОДПУ) / без ОДПУ. */
  tariffWithOdpu?: number;
  tariffNoOdpu?: number;
  /** Без ОДПУ поставщик берёт фиксированную плату за м² в месяц (Караганда). */
  perM2NoOdpu?: number;
  monthlyNorms: MonthlyNorm[];
  averageNorm: number;
}

// Тарифы на тепловую энергию для населения, ВСЕ с НДС 16%.
// Сверено Tier-2 23.08.2026 по приказам ДКРЕМ и прейскурантам поставщиков.
// До сверки Алматы/Шымкент/Караганда были помечены в коде как «оценка по региону»
// и связаны ровными множителями с «прочими регионами» (×0,9 и ×1,1) — то есть
// таблица была сгенерирована от одного числа, а не выписана из тарифов.
export const HEATING_TARIFFS: CityHeatingData[] = [
  {
    id: 'astana',
    nameKey: 'calculators:heating.cityAstana',
    since: '01.01.2027',
    source: 'https://a-tranzit.kz/tarif-i-tarifnaya-smeta',
    // АО «Астана-Теплотранзит» (сбыт населению с 01.07.2025), приказ ДКРЕМ по г. Астане от 10.07.2026
    // № 23-НҚ (приложение 1, тарифы 2026–2030), с 01.01.2027: средний по населению 3 941,90 без НДС
    // (с приборами учёта 3 915,15 / без приборов 4 730,28) → 4 572,60 с НДС 16 %. Тариф 2027 НИЖЕ, чем
    // 16.07–31.12.2026 (4 130,00 / 4 061,11 / 4 956,00). Скан приказа сверен 02.12.2026; на a-tranzit.kz
    // в таблице нет столбца 16.07–31.12.2026, поэтому «3 754,19» там — период 01.04–15.07.2026.
    // 2028 — 4 138,99 / 4 110,91 / 4 966,79 без НДС.
    tariffPerGcal: 4572.60,
    tariffWithOdpu: 4541.57, // 3 915,15 без НДС
    tariffNoOdpu: 5487.12,   // 4 730,28 без НДС
    averageNorm: 0.0185,
    monthlyNorms: [
      { month: 'october', norm: 0.015, descriptionKey: 'calculators:heating.octoberStart' },
      { month: 'november', norm: 0.0175, descriptionKey: 'calculators:heating.november' },
      { month: 'december', norm: 0.021, descriptionKey: 'calculators:heating.december' },
      { month: 'january', norm: 0.023, descriptionKey: 'calculators:heating.januaryPeak' },
      { month: 'february', norm: 0.021, descriptionKey: 'calculators:heating.february' },
      { month: 'march', norm: 0.018, descriptionKey: 'calculators:heating.march' },
      { month: 'april', norm: 0.013, descriptionKey: 'calculators:heating.aprilEnd' }
    ]
  },
  {
    id: 'almaty',
    nameKey: 'calculators:heating.cityAlmaty',
    since: '01.01.2027',
    source: 'https://alts.kz/tarify',
    // ТОО «АлТС» с 01.01.2027 (приказ ДКРЕМ по Алматы от 30.11.2026 № 162-ОД, тарифы на 2027–2031,
    // alts.kz/tarify, сверено 02.12.2026), без НДС: в среднем 10 418,54, с ОДПУ 10 280,64, без ОДПУ 12 502,25;
    // с 01.01.2028 — 11 106,17 / 10 959,16 / 13 327,40. До 31.12.2026 (№ 108-ОД) было 8 682,12 / 8 542,66 / 10 418,54.
    tariffPerGcal: 12085.51,
    tariffWithOdpu: 11925.54,
    tariffNoOdpu: 14502.61,
    // Нормы для потребителей без приборов учёта — alts.kz (сезон 0,153 Гкал/м²); на сайте стояли
    // 0,012…0,021 (сезон ~0,115), и январь без ОДПУ для 60 м² выходил 11 515 ₸ вместо ~26 000 ₸.
    averageNorm: 0.0219,
    monthlyNorms: [
      { month: 'october', norm: 0.00517, descriptionKey: 'calculators:heating.octoberRegular' },
      { month: 'november', norm: 0.02387, descriptionKey: 'calculators:heating.november' },
      { month: 'december', norm: 0.03246, descriptionKey: 'calculators:heating.december' },
      { month: 'january', norm: 0.03587, descriptionKey: 'calculators:heating.januaryRegular' },
      { month: 'february', norm: 0.03022, descriptionKey: 'calculators:heating.february' },
      { month: 'march', norm: 0.02424, descriptionKey: 'calculators:heating.march' },
      { month: 'april', norm: 0.00117, descriptionKey: 'calculators:heating.aprilRegular' }
    ]
  },
  {
    id: 'shymkent',
    nameKey: 'calculators:heating.cityShymkent',
    since: '01.01.2026',
    source: 'https://kzho.kz/tariffs',
    // ГКП «Қуатжылуорталық-3» (kzho.kz), прейскурант на 01.01–31.03.2026 — более свежего не нашли: средний для
    // населения 6 428,11 без НДС, с ОДПУ 4 272,71, без ОДПУ 8 404,06.
    tariffPerGcal: 7456.61,
    tariffWithOdpu: 4956.34,
    tariffNoOdpu: 9748.71,
    averageNorm: 0.0145,
    monthlyNorms: [
      { month: 'november', norm: 0.013, descriptionKey: 'calculators:heating.novemberStart' },
      { month: 'december', norm: 0.016, descriptionKey: 'calculators:heating.december' },
      { month: 'january', norm: 0.018, descriptionKey: 'calculators:heating.januaryRegular' },
      { month: 'february', norm: 0.016, descriptionKey: 'calculators:heating.february' },
      { month: 'march', norm: 0.012, descriptionKey: 'calculators:heating.marchEnd' }
    ]
  },
  {
    id: 'karaganda',
    nameKey: 'calculators:heating.cityKaraganda',
    since: '15.08.2026',
    source: 'https://teplotranzit.kz',
    tariffPerGcal: 5735.27, // ТОО «Теплотранзит Караганда» с 15.08.2026: 4 944,20 без НДС
    // Без приборов учёта — не норматив × тариф, а фиксированная плата 195,00 ₸/м² в месяц с НДС (teplotranzit.kz).
    perM2NoOdpu: 195.00,
    averageNorm: 0.0195,
    monthlyNorms: [
      { month: 'october', norm: 0.016, descriptionKey: 'calculators:heating.octoberRegular' },
      { month: 'november', norm: 0.019, descriptionKey: 'calculators:heating.november' },
      { month: 'december', norm: 0.022, descriptionKey: 'calculators:heating.december' },
      { month: 'january', norm: 0.025, descriptionKey: 'calculators:heating.januaryColdest' },
      { month: 'february', norm: 0.023, descriptionKey: 'calculators:heating.february' },
      { month: 'march', norm: 0.019, descriptionKey: 'calculators:heating.march' },
      { month: 'april', norm: 0.012, descriptionKey: 'calculators:heating.aprilRegular' }
    ]
  },
  {
    id: 'other',
    nameKey: 'calculators:heating.otherRegions',
    // Единого тарифа «по РК» нет — ДКРЕМ утверждает по каждому субъекту. Здесь среднее по четырём
    // городам выше ((4 572,60 + 12 085,51 + 7 456,61 + 5 735,27) / 4). Пересчитано 02.12.2026 под тарифы 2027.
    tariffPerGcal: 7462.50,
    averageNorm: 0.017,
    monthlyNorms: [
      { month: 'october', norm: 0.014, descriptionKey: 'calculators:heating.octoberRegular' },
      { month: 'november', norm: 0.017, descriptionKey: 'calculators:heating.november' },
      { month: 'december', norm: 0.020, descriptionKey: 'calculators:heating.december' },
      { month: 'january', norm: 0.022, descriptionKey: 'calculators:heating.januaryRegular' },
      { month: 'february', norm: 0.020, descriptionKey: 'calculators:heating.february' },
      { month: 'march', norm: 0.016, descriptionKey: 'calculators:heating.march' },
      { month: 'april', norm: 0.012, descriptionKey: 'calculators:heating.aprilRegular' }
    ]
  }
];
