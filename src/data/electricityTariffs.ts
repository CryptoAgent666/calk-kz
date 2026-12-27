/**
 * Тарифы на электроэнергию для населения, ₸ за кВт·ч с НДС — общие для калькулятора (ElectricityBillCalculator),
 * разбора (data/guides/electricity.ts), текстов (data/electricityVars.ts) и отопления (data/houseHeating.ts).
 * Модуль без импортов: его читает и node-сверка разбора.
 *
 * Пороги уровня — на ОДНОГО постоянно проживающего; для квартиры умножаются на число проживающих
 * (Правила дифференциации тарифов, приказ АРЕМ № 57-ОД, V090005602_, п. 8). До calkcheck 26.10.2026 (б17)
 * пороги считались на квартиру: для семьи из 3 человек в Алматы 200 кВт·ч выходили 7 979 ₸ вместо 6 856 ₸.
 *
 * Единый тариф (`flat`) — отпускной для населения, без уровней. Уровни считают от него: 2-й = 1,2 единого,
 * 3-й = 1,5 (приложение 1 к Правилам) — по этому и сверять новые цифры. Уровни применяют по заявлению (п. 7);
 * вернуться на единый тариф тоже можно заявлением (esalmaty.kz/ru/home-tariffs/change).
 *
 * `lone` — пороги для одиноко живущих пенсионеров по возрасту, людей с инвалидностью, ветеранов ВОВ и приравненных
 * к ним (п. 12 и 18 Правил), только если жильё у них одно. Указаны там, где поставщик их опубликовал.
 *
 * Источники, сверено 28.12.2026 (кроме Шымкента — 10.12.2026); без НДС × 1,16:
 * - Астана: «Астана-РЭК», заключение ДКРЕМ № 03-04/412-И от 09.10.2026; Алматы: «Энергосбыт» АЖК;
 * - Шымкент: ОЖТ, заключение ДКРЕМ № 61-04-13/1768 от 23.09.2026. С 01.11.2026 у ОЖТ вырос тариф на передачу
 *   (12,28 ₸ без НДС), розничного прайса после этого в открытом доступе нет — проверять при обходе;
 * - Караганда и Темиртау: k-zharyk.kz; Костанай: заключение № 39-03-09/403-И от 25.09.2026 (Аркалык — отдельно, дешевле);
 * - Павлодар, Экибастуз: таблица ДКРЕМ на 01.12.2026; Атырау: письмо ДКРЕМ № 23-03-13/520-И от 25.09.2026;
 * - Петропавловск: тарифы 15.06.2026 оставлены заключением № 59-03-09/1136 от 24.09.2026;
 * - Кокшетау: письмо ДКРЕМ № 11-03-11/747 от 03.08.2026; Кызылорда: таблица ДКРЕМ, пороги не делятся по плитам;
 * - Талдыкорган: филиал АО «ТАТЭК»; в таблице ДКРЕМ на 01.12.2026 второй уровень с опиской (32,77 вместо 33,77);
 * - Актау: АО «МРЭК», заключение № 47-02-08/667 от 25.09.2026 — единый тариф, уровней нет.
 * Не нашлось тарифов по уровням: Уральск (единый 35,37 ₸ с 01.10.2026), Тараз, Жезказган, Балхаш.
 */
export interface TariffTier {
  min: number;
  max: number;
  rate: number;
}

interface Names {
  ru: string;
  kk: string;
}

export interface CityTariff {
  id: string;
  name: Names;
  /** Подпись в списке, если тариф действует шире города */
  label?: Names;
  /** Дата начала действия тарифов, ДД.ММ.ГГГГ */
  since?: string;
  supplier?: string;
  /** Страница поставщика или регулятора с тарифами */
  source?: string;
  /** Единый тариф, без уровней */
  flat: number;
  electricStove: TariffTier[];
  gasStove: TariffTier[];
  lone?: { electricStove: TariffTier[]; gasStove: TariffTier[] };
}

type Rates = [number, number, number];
/** Верхние границы 1-го и 2-го уровня; одна граница — третьего уровня нет */
type Limits = [number, number?];
function tiers([r1, r2, r3]: Rates, [l1, l2]: Limits): TariffTier[] {
  const first = { min: 0, max: l1, rate: r1 };
  if (l2 === undefined) return [first, { min: l1, max: Infinity, rate: r2 }];
  return [first, { min: l1, max: l2, rate: r2 }, { min: l2, max: Infinity, rate: r3 }];
}
/** Ставки 1-го уровня с электроплитой и без неё, общие 2-й и 3-й уровни; пороги — в том же порядке */
function levels([first, firstGas]: [number, number], [r2, r3]: [number, number], stove: Limits, gas: Limits, lone?: [Limits, Limits]) {
  const a: Rates = [first, r2, r3];
  const b: Rates = [firstGas, r2, r3];
  return {
    electricStove: tiers(a, stove),
    gasStove: tiers(b, gas),
    ...(lone && { lone: { electricStove: tiers(a, lone[0]), gasStove: tiers(b, lone[1]) } }),
  };
}

const GOV = 'https://www.gov.kz/memleket/entities/krem/documents/details/';

const CITIES: CityTariff[] = [
  {
    id: 'astana', name: { ru: 'Астана', kk: 'Астана' },
    since: '15.10.2026', supplier: 'Астана-РЭК', source: 'https://astrec.kz/abonentam/tarify-dlia-fizicheskih-lits', flat: 31.19,
    ...levels([25.54, 26.98], [37.43, 46.79], [90, 180], [70, 140]),
  },
  {
    id: 'almaty', name: { ru: 'Алматы', kk: 'Алматы' }, label: { ru: 'Алматы и Алматинская область', kk: 'Алматы және Алматы облысы' },
    since: '12.09.2026', supplier: 'Алатау Жарық Компаниясы', source: 'https://esalmaty.kz/ru/home-tariffs', flat: 37.92,
    ...levels([34.28, 34.28], [45.51, 56.89], [115, 190], [90, 160]),
  },
  {
    id: 'shymkent', name: { ru: 'Шымкент', kk: 'Шымкент' }, label: { ru: 'Шымкент, Туркестан', kk: 'Шымкент, Түркістан' },
    since: '25.09.2026', supplier: 'Оңтүстік Жарық Транзит', source: 'https://energopotok.kz/', flat: 27.4,
    ...levels([26.1232, 25.4968], [32.8744, 41.0988], [110, 170], [90, 150]),
  },
  {
    id: 'aktau', name: { ru: 'Актау', kk: 'Ақтау' },
    since: '01.10.2026', supplier: 'МРЭК', source: 'https://www.mrek.kz/kompaniya/tarifyi.html', flat: 26.85,
    electricStove: [{ min: 0, max: Infinity, rate: 26.85 }],
    gasStove: [{ min: 0, max: Infinity, rate: 26.85 }],
  },
  {
    id: 'aktobe', name: { ru: 'Актобе', kk: 'Ақтөбе' },
    since: '01.10.2026', supplier: 'Энергосистема', source: 'https://sbyt.energosystema.kz/tariffs/', flat: 23.13,
    ...levels([20.62, 20.73], [27.76, 34.71], [90, 140], [70, 120], [[150], [130]]),
  },
  {
    id: 'atyrau', name: { ru: 'Атырау', kk: 'Атырау' },
    since: '01.10.2026', supplier: 'Атырау Жарық', source: `${GOV}1086250`, flat: 28.44,
    ...levels([26.94, 26.47], [34.13, 42.66], [110, 190], [90, 170]),
  },
  {
    id: 'karaganda', name: { ru: 'Караганда', kk: 'Қарағанды' }, label: { ru: 'Караганда, Сарань, Шахтинск, Абай', kk: 'Қарағанды, Саран, Шахтинск, Абай' },
    since: '15.12.2026', supplier: 'Қарағанды Жарық', source: 'https://k-zharyk.kz/ru/node/329', flat: 25.87,
    ...levels([23.35, 22.47], [31.04, 38.8], [100, 180], [80, 160], [[140, 180], [120, 160]]),
  },
  {
    id: 'kokshetau', name: { ru: 'Кокшетау', kk: 'Көкшетау' },
    since: '10.08.2026', supplier: 'Кокшетау Энерго',
    source: 'https://cabinet.kokshetau-energo.kz/storage/files/consumers_info/mW7XlFpWls_%D0%9A%D0%AD%20%D0%B4%D0%B8%D1%84%D1%84.%2011-03-11-747%20%D0%BE%D1%82%2003.08.2026%20%D1%81%2010.08.2026.pdf',
    flat: 32.61,
    ...levels([30.83, 30.83], [39.13, 48.91], [100, 190], [80, 170], [[140, 190], [120, 190]]),
  },
  {
    id: 'kostanay', name: { ru: 'Костанай', kk: 'Қостанай' },
    since: '01.10.2026', supplier: 'ЭПК-forfait', source: 'https://epk-forfait.kz/dejstvuyushhie-czeny-na-elektroenergiyu-s-01-oktyabrya-2026-goda/', flat: 38.51,
    ...levels([37.33, 36.47], [46.21, 57.77], [130, 190], [100, 150], [[140], [110]]),
  },
  {
    id: 'kyzylorda', name: { ru: 'Кызылорда', kk: 'Қызылорда' },
    since: '25.10.2026', supplier: 'КРЭК', source: `${GOV}1105788`, flat: 32.5,
    ...levels([30.81, 30.81], [39, 48.75], [70, 150], [70, 150]),
  },
  {
    id: 'pavlodar', name: { ru: 'Павлодар', kk: 'Павлодар' }, label: { ru: 'Павлодар, Аксу', kk: 'Павлодар, Ақсу' },
    since: '01.10.2026', supplier: 'Павлодарская РЭК', source: 'https://pavlodarenergo.kz/ru/pavlodarenergosbyt/tarifs.html', flat: 26.34,
    ...levels([23.76, 24.33], [31.61, 39.52], [110, 180], [90, 150]),
  },
  {
    id: 'petropavl', name: { ru: 'Петропавловск', kk: 'Петропавл' }, label: { ru: 'Петропавловск, СКО', kk: 'Петропавл, СҚО' },
    since: '15.06.2026', supplier: 'Северо-Казахстанская РЭК', source: 'https://www.sevkazenergo.kz/potrebitelyam/tarifyi.html', flat: 19.88,
    ...levels([18.42, 18.83], [23.86, 29.82], [90, 170], [70, 150]),
  },
  {
    id: 'taldykorgan', name: { ru: 'Талдыкорган', kk: 'Талдықорған' }, label: { ru: 'Талдыкорган, область Жетісу', kk: 'Талдықорған, Жетісу облысы' },
    since: '01.10.2026', supplier: 'ТАТЭК', source: 'https://tkjet.kz/page/podrobnoe_o_tarifah', flat: 32.64,
    ...levels([30.15, 30.15], [39.17, 48.96], [80, 150], [70, 130], [[120, 150], [100, 130]]),
  },
  {
    id: 'temirtau', name: { ru: 'Темиртау', kk: 'Теміртау' },
    since: '15.12.2026', supplier: 'Қарағанды Жарық', source: 'https://k-zharyk.kz/ru/node/329', flat: 11.12,
    ...levels([9.98, 9.22], [13.35, 16.69], [90, 180], [70, 160], [[140, 180], [120, 160]]),
  },
  {
    id: 'oskemen', name: { ru: 'Усть-Каменогорск', kk: 'Өскемен' }, label: { ru: 'Усть-Каменогорск, Семей, Риддер', kk: 'Өскемен, Семей, Риддер' },
    since: '15.08.2026', supplier: 'ОЭСК', source: 'https://besk.kz/ru/potrebitelyam/energosnabzhenie/potrebitelyam1/dlya-fizicheskikh-lits/3444-dejstvuyushchie-tarify', flat: 20.24,
    ...levels([18.067, 18.01], [24.286, 30.358], [90, 170], [85, 165], [[120, 170], [120, 165]]),
  },
  {
    id: 'ekibastuz', name: { ru: 'Экибастуз', kk: 'Екібастұз' },
    since: '01.10.2026', supplier: 'Горэлектросеть', source: `${GOV}1109480`, flat: 32.84,
    ...levels([31.97, 31.42], [39.41, 49.27], [110, 180], [90, 150]),
  },
];

/** Города, где тариф делится на уровни */
export const LEVEL_CITIES = CITIES.filter((c) => c.electricStove.length > 1);

const mean = (values: number[]) => values.reduce((sum, x) => sum + x, 0) / values.length;
const cents = (x: number) => Math.round(x * 100) / 100;
const tens = (x: number) => Math.round(x / 10) * 10;
const averageFlat = mean(LEVEL_CITIES.map((c) => c.flat));
const averageLimit = (key: 'electricStove' | 'gasStove', i: number) => tens(mean(LEVEL_CITIES.map((c) => c[key][i].max)));
/** Город, которого нет в списке: среднее по городам с уровнями */
const OTHER: CityTariff = {
  id: 'other', name: { ru: 'Другой город', kk: 'Басқа қала' }, label: { ru: 'Другой город (средний тариф)', kk: 'Басқа қала (орташа тариф)' },
  flat: cents(averageFlat),
  ...levels(
    [cents(mean(LEVEL_CITIES.map((c) => c.electricStove[0].rate))), cents(mean(LEVEL_CITIES.map((c) => c.gasStove[0].rate)))],
    [cents(averageFlat * 1.2), cents(averageFlat * 1.5)],
    [averageLimit('electricStove', 0), averageLimit('electricStove', 1)],
    [averageLimit('gasStove', 0), averageLimit('gasStove', 1)],
  ),
};

export const ELECTRICITY_TARIFFS: CityTariff[] = [...CITIES, OTHER];
export const cityTariff = (id: string): CityTariff => ELECTRICITY_TARIFFS.find((c) => c.id === id) ?? OTHER;

export interface TierCharge {
  tier: number;
  kwh: number;
  rate: number;
  amount: number;
}

/**
 * Счёт по уровням: пороги каждого уровня × число проживающих (п. 8 Правил), расход режется по уровням
 * сверху вниз; `days` ≠ 30 — пороги пропорционально периоду (п. 7).
 */
export function chargeByTiers(tiers: TariffTier[], kwh: number, residents: number, days = 30): TierCharge[] {
  const out: TierCharge[] = [];
  let rest = kwh;
  const k = residents * (days / 30);
  tiers.forEach((tier, i) => {
    if (rest <= 0) return;
    const q = tier.max === Infinity ? rest : Math.min((tier.max - tier.min) * k, rest);
    if (q > 0) {
      out.push({ tier: i + 1, kwh: q, rate: tier.rate, amount: q * tier.rate });
      rest -= q;
    }
  });
  return out;
}
export const billByTiers = (tiers: TariffTier[], kwh: number, residents: number, days?: number) =>
  chargeByTiers(tiers, kwh, residents, days).reduce((sum, c) => sum + c.amount, 0);

/** Расход на человека в месяц, с которого единый тариф дешевле уровней */
export function flatBreakEven(tiers: TariffTier[], flat: number): number {
  let saved = 0;
  for (const { min, max, rate } of tiers) {
    const next = saved + (flat - rate) * (max - min);
    if (rate > flat && next <= 0) return min + saved / (rate - flat);
    saved = next;
  }
  return Infinity;
}
