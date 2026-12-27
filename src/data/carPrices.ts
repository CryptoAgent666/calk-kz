/**
 * Рыночная стоимость подержанных авто: цены из объявлений, общий расчёт калькулятора и разбора.
 *
 * Источник — открытые объявления Mycar.kz и Aster.kz, собраны 27.12.2026: 10 883 карточки без повторов, в таблицу
 * вошли 8 904 объявления 47 моделей 2005–2026 годов. Сборщик и расчёт — tools/car-prices в памяти проекта,
 * обновлять раз в полгода.
 *
 * Как получена таблица: каждую цену привели к обычному пробегу этого года (TYPICAL_KM), к самой частой коробке и
 * приводу модели и к середине между двумя сайтами (на Aster цены выше на 5,6%), затем взяли медиану по году.
 * Сглаживание одно: старший год не дороже младшего. Год без объявлений (ads = 0) — между соседними годами.
 *
 * Поправки посчитаны внутри одной модели и одного года, 8 543 объявления с пробегом:
 * — 10 000 км: −1,1% у машин 2021–2026 годов, −0,65% у 2015–2020, −0,5% у более старых;
 * — механика вместо автомата: −11,6% (95% интервал −12,9…−10,7%); полный привод: +4,8% (+3,5…+5,8%);
 * — город: Астана к Алматы +0,6% (разницы нет), области +2,8% — поправку на город не вводим;
 * — остаток: четверть объявлений дешевле середины на 7,8% и больше, четверть дороже на 8,8% и больше.
 */

export const CAR_DATE = '2026-12-27';
export const TOTAL_ADS = 8904;

export type Gear = 'auto' | 'manual';
export type Drive = 'awd' | 'two';
export type Level = 'worse' | 'usual' | 'better';
export const LEVELS: Level[] = ['worse', 'usual', 'better'];

export interface CarModel {
  id: string;
  brand: string;
  name: string;
  /** Самый новый год в таблице; дальше цены идут по убыванию лет */
  from: number;
  /** Самая частая коробка, если в продаже есть обе */
  gear?: Gear;
  /** Самый частый привод, если в продаже есть оба */
  drive?: Drive;
  /** Медиана объявлений, тыс. ₸ */
  prices: number[];
  /** Сколько объявлений этого года */
  ads: number[];
}

export const CARS: CarModel[] = [
  { id: 'toyota-camry', brand: 'Toyota', name: 'Camry', from: 2026,
    prices: [21100, 20700, 16800, 15900, 13300, 13300, 12500, 12000, 12000, 11600, 10600, 9550, 8550, 8250, 8150, 7800, 6750, 5850, 5150, 4900, 4550, 4150],
    ads: [8, 13, 24, 31, 14, 42, 46, 69, 47, 18, 25, 47, 49, 47, 41, 19, 0, 3, 5, 21, 12, 7] },
  { id: 'toyota-corolla', brand: 'Toyota', name: 'Corolla', from: 2023, gear: 'auto',
    prices: [10100, 9300, 8800, 8500, 8400, 8100, 7400, 7400, 6350, 6350, 5750, 5750, 5250, 5000, 4600, 4600, 4150, 3900],
    ads: [4, 21, 18, 14, 13, 7, 11, 7, 6, 24, 25, 17, 24, 19, 5, 14, 23, 11] },
  { id: 'toyota-rav4', brand: 'Toyota', name: 'RAV4', from: 2026, drive: 'awd',
    prices: [19800, 18100, 18100, 16400, 16400, 15000, 13800, 12300, 11500, 10900, 10900, 9550, 9000, 8850, 7850, 7300, 7300, 6800, 6400, 6050, 5550],
    ads: [3, 9, 6, 18, 12, 25, 26, 19, 25, 23, 10, 8, 9, 18, 6, 12, 4, 0, 5, 16, 11] },
  { id: 'toyota-highlander', brand: 'Toyota', name: 'Highlander', from: 2024, drive: 'awd',
    prices: [27700, 24600, 23500, 23500, 22700, 17500, 16600, 16500, 16400, 15000, 15000, 12900, 11600, 11600, 10200, 10000, 9850, 9000, 7400, 6050],
    ads: [7, 6, 14, 20, 6, 8, 14, 7, 5, 4, 13, 13, 17, 18, 6, 0, 6, 5, 0, 4] },
  { id: 'toyota-land-cruiser-prado', brand: 'Toyota', name: 'Land Cruiser Prado', from: 2024,
    prices: [34100, 27400, 26700, 24900, 23500, 22100, 20900, 19700, 18200, 18200, 16000, 15100, 13700, 13700, 13700, 12800, 11900, 10600, 10500, 9750],
    ads: [7, 6, 5, 9, 6, 11, 0, 3, 5, 6, 15, 21, 17, 7, 9, 9, 15, 19, 19, 17] },
  { id: 'hyundai-accent', brand: 'Hyundai', name: 'Accent', from: 2023, gear: 'auto',
    prices: [7700, 7200, 7000, 6800, 6550, 6250, 6150, 5200, 4850, 4550, 4300, 4300, 4150],
    ads: [9, 20, 86, 54, 41, 18, 12, 5, 37, 72, 56, 34, 7] },
  { id: 'hyundai-solaris', brand: 'Hyundai', name: 'Solaris', from: 2022, gear: 'auto',
    prices: [7400, 6750, 6750, 6750, 5950, 5550, 5250, 4900, 4900, 4300, 3850, 3850],
    ads: [4, 6, 3, 3, 3, 0, 0, 46, 18, 5, 11, 9] },
  { id: 'hyundai-elantra', brand: 'Hyundai', name: 'Elantra', from: 2026,
    prices: [9900, 9900, 8900, 8900, 8550, 8400, 7500, 7250, 6950, 6400, 6000, 5600, 5600, 5000, 4950, 4850],
    ads: [3, 27, 86, 61, 42, 49, 28, 31, 33, 22, 16, 23, 34, 23, 10, 3] },
  { id: 'hyundai-sonata', brand: 'Hyundai', name: 'Sonata', from: 2026,
    prices: [13900, 13900, 13100, 12000, 11200, 10700, 10300, 8650, 7700, 7400, 7400, 7400, 7400, 5700, 5700, 5150, 5000, 4500, 4000, 3600],
    ads: [4, 19, 50, 48, 70, 48, 42, 27, 13, 25, 25, 33, 24, 8, 17, 11, 14, 0, 0, 3] },
  { id: 'hyundai-creta', brand: 'Hyundai', name: 'Creta', from: 2022, drive: 'two',
    prices: [9500, 8450, 8350, 8000, 7500, 7100],
    ads: [16, 30, 33, 35, 18, 5] },
  { id: 'hyundai-tucson', brand: 'Hyundai', name: 'Tucson', from: 2026, drive: 'awd',
    prices: [14400, 14400, 13300, 12700, 11900, 11500, 10100, 9750, 9350, 8850, 8650, 8250, 6950, 6800, 6800],
    ads: [19, 56, 91, 89, 44, 17, 42, 62, 42, 19, 4, 3, 14, 8, 9] },
  { id: 'hyundai-santa-fe', brand: 'Hyundai', name: 'Santa Fe', from: 2026, drive: 'awd',
    prices: [20000, 19600, 19400, 16400, 15500, 14300, 12300, 11800, 11400, 9300, 9250, 8800, 8300, 8300, 8200, 7550, 6100, 5950, 5850, 5700, 5200],
    ads: [9, 35, 71, 81, 34, 48, 39, 25, 19, 12, 14, 0, 18, 20, 7, 8, 4, 0, 0, 9, 5] },
  { id: 'hyundai-palisade', brand: 'Hyundai', name: 'Palisade', from: 2025, drive: 'awd',
    prices: [28500, 24800, 24500, 19500, 19100],
    ads: [11, 6, 8, 3, 14] },
  { id: 'kia-rio', brand: 'Kia', name: 'Rio', from: 2022, gear: 'auto',
    prices: [7850, 7250, 6950, 6700, 6200, 5800, 5350, 5000, 4500, 4500, 4300],
    ads: [9, 29, 23, 13, 8, 4, 0, 34, 70, 23, 8] },
  { id: 'kia-cerato', brand: 'Kia', name: 'Cerato', from: 2025, gear: 'auto',
    prices: [10700, 10700, 10100, 8750, 8700, 8600, 8550, 7850, 6900, 6400, 5900, 5750, 5300, 4550, 3850, 3850],
    ads: [6, 19, 41, 10, 15, 0, 3, 7, 7, 0, 8, 33, 24, 27, 12, 4] },
  { id: 'kia-k5', brand: 'Kia', name: 'K5', from: 2026,
    prices: [14100, 14100, 14000, 12900, 11600, 11100, 10700, 9350, 9350, 8300, 8300, 8250, 7400, 7300, 7300, 6850, 6850],
    ads: [4, 10, 23, 18, 18, 34, 13, 4, 8, 6, 4, 5, 7, 9, 8, 14, 5] },
  { id: 'kia-sportage', brand: 'Kia', name: 'Sportage', from: 2026, drive: 'awd',
    prices: [14500, 14500, 14300, 12700, 12700, 10700, 9850, 9650, 9000, 8450, 7900, 7450, 7200, 7200, 6900, 6800],
    ads: [5, 27, 29, 37, 13, 19, 13, 10, 13, 0, 0, 16, 20, 16, 4, 4] },
  { id: 'kia-sorento', brand: 'Kia', name: 'Sorento', from: 2025, drive: 'awd',
    prices: [21600, 18100, 18100, 16200, 16200, 13500, 11900, 11400, 10500, 9500, 9400, 8150, 8050, 8050, 6200],
    ads: [11, 23, 16, 17, 28, 11, 18, 10, 8, 8, 14, 17, 11, 14, 9] },
  { id: 'chevrolet-cobalt', brand: 'Chevrolet', name: 'Cobalt', from: 2026, gear: 'auto',
    prices: [6300, 6100, 5950, 5800, 5600, 5150, 4900],
    ads: [12, 24, 41, 66, 57, 42, 24] },
  { id: 'chevrolet-nexia', brand: 'Chevrolet', name: 'Nexia', from: 2023, gear: 'auto',
    prices: [5450, 5000, 4700, 4450],
    ads: [24, 62, 71, 36] },
  { id: 'chevrolet-onix', brand: 'Chevrolet', name: 'Onix', from: 2025,
    prices: [6350, 6200, 6000],
    ads: [15, 15, 86] },
  { id: 'lada-granta', brand: 'LADA', name: 'Granta', from: 2025, gear: 'manual',
    prices: [5550, 4800, 4800, 4000, 3900, 3550, 3550, 2880, 2600, 2500, 2400, 2280, 2280, 2160],
    ads: [6, 23, 19, 9, 15, 32, 21, 16, 9, 0, 12, 19, 19, 8] },
  { id: 'lada-vesta', brand: 'LADA', name: 'Vesta', from: 2025, gear: 'manual',
    prices: [7700, 6400, 6100, 5800, 5000, 4450, 4350, 4150, 3550, 3550, 3500],
    ads: [7, 14, 0, 24, 38, 41, 34, 31, 15, 0, 3] },
  { id: 'lada-largus', brand: 'LADA', name: 'Largus', from: 2022,
    prices: [6450, 6350, 5450, 4650, 4200, 3900, 3650, 3450, 3450, 3400],
    ads: [10, 21, 17, 8, 10, 12, 0, 16, 42, 12] },
  { id: 'lada-priora', brand: 'LADA', name: 'Priora', from: 2015,
    prices: [2840, 2530, 1980, 1950, 1570, 1420, 1020, 1020, 1020],
    ads: [21, 41, 69, 45, 9, 7, 3, 0, 3] },
  { id: 'volkswagen-polo', brand: 'Volkswagen', name: 'Polo', from: 2021, gear: 'auto',
    prices: [7350, 6700, 5850, 5850, 5350, 5250, 4700, 4250, 4000, 3700, 3500],
    ads: [27, 19, 10, 18, 7, 6, 34, 37, 19, 15, 7] },
  { id: 'volkswagen-passat', brand: 'Volkswagen', name: 'Passat', from: 2020, gear: 'auto',
    prices: [8900, 8700, 8500, 8300, 7350, 6500, 5750, 5750, 5050, 5050, 4450, 3850, 3300, 3200, 2910, 2840],
    ads: [3, 0, 0, 4, 0, 0, 12, 4, 3, 7, 9, 0, 4, 10, 9, 8] },
  { id: 'nissan-qashqai', brand: 'Nissan', name: 'Qashqai', from: 2021, drive: 'two',
    prices: [9600, 9250, 8300, 7050, 6750, 6750, 6400, 6350, 5550, 5350, 5350, 5300, 4750, 4250, 4050],
    ads: [18, 9, 19, 8, 4, 6, 4, 18, 51, 22, 8, 7, 5, 9, 15] },
  { id: 'nissan-x-trail', brand: 'Nissan', name: 'X-Trail', from: 2021, drive: 'awd',
    prices: [11500, 10100, 9850, 8750, 8550, 7900, 7300, 7250, 7100, 5900, 5900, 5900, 5900, 5900, 5000, 4200],
    ads: [19, 16, 9, 17, 15, 8, 13, 10, 10, 7, 3, 4, 0, 5, 10, 5] },
  { id: 'mitsubishi-outlander', brand: 'Mitsubishi', name: 'Outlander', from: 2023, drive: 'awd',
    prices: [16100, 11900, 10800, 9800, 9500, 8700, 8500, 8300, 8300, 7000, 7000, 6650, 5450, 5450, 5400, 5350, 5200, 4000, 3400],
    ads: [3, 15, 0, 3, 5, 3, 0, 6, 5, 5, 12, 22, 9, 9, 0, 14, 28, 4, 3] },
  { id: 'renault-duster', brand: 'Renault', name: 'Duster', from: 2021, gear: 'auto', drive: 'awd',
    prices: [7700, 7350, 6550, 6550, 5600, 5250, 4850, 4600, 4450, 4450],
    ads: [10, 12, 10, 9, 3, 12, 27, 34, 17, 4] },
  { id: 'subaru-forester', brand: 'Subaru', name: 'Forester', from: 2024,
    prices: [16700, 16700, 15000, 13400, 11400, 11400, 11400, 8650, 7350, 7200, 7050, 6900, 6900, 6000, 6000, 6000, 6000, 4500, 4450, 4450],
    ads: [3, 4, 0, 5, 8, 3, 3, 5, 5, 0, 8, 5, 3, 3, 3, 3, 8, 4, 6, 5] },
  { id: 'skoda-octavia', brand: 'Skoda', name: 'Octavia', from: 2019, gear: 'manual',
    prices: [7200, 6650, 6150, 5650, 5250, 4700, 3900, 3500, 3400, 3100, 2840, 2590, 2590],
    ads: [5, 0, 0, 0, 3, 10, 16, 8, 5, 0, 0, 4, 9] },
  { id: 'skoda-rapid', brand: 'Skoda', name: 'Rapid', from: 2018, gear: 'manual',
    prices: [4900, 4750, 4650, 4500, 3900, 3550],
    ads: [4, 0, 0, 6, 44, 11] },
  { id: 'chery-tiggo-2-pro', brand: 'Chery', name: 'Tiggo 2 Pro', from: 2026,
    prices: [5650, 5650, 5650, 5300],
    ads: [3, 15, 23, 72] },
  { id: 'chery-tiggo-4-pro', brand: 'Chery', name: 'Tiggo 4 Pro', from: 2024,
    prices: [7300, 6550, 6550],
    ads: [14, 31, 17] },
  { id: 'chery-tiggo-7-pro', brand: 'Chery', name: 'Tiggo 7 Pro', from: 2025,
    prices: [9400, 8500, 8000, 7500, 6700],
    ads: [7, 15, 60, 32, 3] },
  { id: 'chery-tiggo-8-pro', brand: 'Chery', name: 'Tiggo 8 Pro', from: 2025,
    prices: [10500, 10500, 9200, 8750, 7050],
    ads: [4, 12, 21, 30, 4] },
  { id: 'haval-jolion', brand: 'Haval', name: 'Jolion', from: 2026,
    prices: [8800, 8800, 8450, 7900, 7900, 7200],
    ads: [3, 12, 21, 21, 4, 9] },
  { id: 'haval-m6', brand: 'Haval', name: 'M6', from: 2026, gear: 'auto',
    prices: [8100, 8050, 7900, 7700],
    ads: [5, 8, 20, 34] },
  { id: 'changan-cs55plus', brand: 'Changan', name: 'CS55Plus', from: 2026,
    prices: [9950, 9400, 9200, 8700, 7350],
    ads: [7, 31, 25, 33, 4] },
  { id: 'jac-j7', brand: 'JAC', name: 'J7', from: 2025, gear: 'auto',
    prices: [7300, 6950, 6300, 6300, 6000],
    ads: [5, 35, 71, 20, 18] },
  { id: 'lexus-rx', brand: 'Lexus', name: 'RX', from: 2022, drive: 'awd',
    prices: [27700, 25200, 23300, 21900, 20600, 19300, 18100, 14600, 12400, 12400, 12000, 10000, 10000, 8750, 8500, 7750, 7300, 6450],
    ads: [7, 6, 5, 0, 0, 0, 3, 6, 4, 4, 3, 3, 6, 5, 7, 21, 17, 12] },
  { id: 'bmw-x5', brand: 'BMW', name: 'X5', from: 2023, drive: 'awd',
    prices: [45100, 40400, 36200, 32500, 29100, 19900, 17800, 16200, 15800, 14900, 14900, 10800, 10800, 10800, 9300, 7950, 7900],
    ads: [3, 0, 0, 0, 8, 4, 7, 6, 8, 15, 3, 4, 3, 3, 0, 6, 17] },
  { id: 'mercedes-benz-e-class', brand: 'Mercedes-Benz', name: 'E-класс', from: 2016, drive: 'two',
    prices: [15200, 12500, 11000, 9350, 7900, 7550, 7100, 7100, 6150, 6150, 6150, 4700],
    ads: [3, 5, 12, 0, 7, 7, 10, 6, 3, 4, 6, 8] },
  { id: 'daewoo-nexia', brand: 'Daewoo', name: 'Nexia', from: 2014,
    prices: [1510, 1510, 1450, 1450, 1450, 1190, 1150, 1110, 930],
    ads: [19, 16, 23, 18, 7, 3, 0, 7, 3] },
  { id: 'ravon-nexia-r3', brand: 'Ravon', name: 'Nexia R3', from: 2020, gear: 'auto',
    prices: [4350, 4350, 4150, 3950, 3600],
    ads: [25, 35, 0, 21, 6] },
];

export const NEWEST_YEAR = 2026;
export const OLDEST_YEAR = 2005;

/** Цена к машине 2026 года по всем моделям таблицы — для моделей, которых в ней нет. */
const INDEX = [1.0, 0.983, 0.929, 0.868, 0.813, 0.765, 0.708, 0.668, 0.627, 0.58, 0.552, 0.516, 0.483, 0.451, 0.429, 0.4, 0.383, 0.347, 0.325, 0.301, 0.28, 0.254];

/** Обычный пробег, тыс. км: медиана объявлений каждого года, с 2026 по 2005. */
const TYPICAL_KM = [10, 20, 40, 60, 80, 100, 120, 135, 150, 165, 180, 200, 215, 225, 235, 245, 250, 260, 270, 285, 300, 315];

export const MANUAL = 0.884;
export const AWD = 1.048;
/** Середина группы и её границы: доли от медианы (P10, P25, медиана, P75, P90 остатка) */
export const LEVEL: Record<Level, { k: number; low: number; high: number }> = {
  worse: { k: 0.92, low: 0.85, high: 1 },
  usual: { k: 1, low: 0.92, high: 1.09 },
  better: { k: 1.09, low: 1, high: 1.18 },
};
/** Трейд-ин: расчёт Finratings.kz, июнь 2026 года — на 7–20% ниже рынка */
export const TRADE_IN = { low: 0.8, high: 0.93 };
/** Правила № 14, п. 9: ремонт дороже 80% рыночной стоимости — машину признают уничтоженной */
export const TOTAL_LOSS = 0.8;

const clampYear = (year: number) => Math.max(OLDEST_YEAR, Math.min(NEWEST_YEAR, year));
export const typicalKm = (year: number) => TYPICAL_KM[NEWEST_YEAR - clampYear(year)] * 1000;
/** Доля цены за каждые 10 000 км */
export const kmRate = (year: number) => (year >= 2021 ? 0.011 : year >= 2015 ? 0.0065 : 0.005);
/** Доля от цены машины 2026 года */
export const yearIndex = (year: number) => INDEX[NEWEST_YEAR - clampYear(year)];
/** То же по возрасту машины в месяцах: между целыми годами — по прямой, старше таблицы — последнее значение */
export function ageIndex(months: number): number {
  const years = Math.max(0, Math.min(INDEX.length - 1, months / 12));
  const i = Math.floor(years);
  return INDEX[i] + ((INDEX[i + 1] ?? INDEX[i]) - INDEX[i]) * (years - i);
}

export const carOf = (id: string) => CARS.find((c) => c.id === id);
export const carYears = (car: CarModel) => car.prices.map((_, i) => car.from - i);
/** Медиана объявлений модели и года, ₸ */
export const carPrice = (car: CarModel, year: number): number | undefined => {
  const p = car.prices[car.from - year];
  return p === undefined ? undefined : p * 1000;
};
export const carAds = (car: CarModel, year: number) => car.ads[car.from - year] ?? 0;

/** Сколько модель теряет за год: средний шаг цены к машинам на 1–5 лет старше */
export function yearLoss(year: number, car?: CarModel): number {
  if (car) {
    const i = car.from - year;
    const n = Math.min(5, car.prices.length - 1 - i);
    if (n >= 2) return 1 - (car.prices[i + n] / car.prices[i]) ** (1 / n);
  }
  const from = Math.max(OLDEST_YEAR + 5, clampYear(year));
  return 1 - (yearIndex(from - 5) / yearIndex(from)) ** (1 / 5);
}

export interface CarInput {
  /** Медиана модели и года, ₸ */
  base: number;
  year: number;
  km: number;
  car?: CarModel;
  gear?: Gear;
  drive?: Drive;
  level: Level;
  repair: number;
}

/** Все суммы — в тенге, без округления */
export function carEstimate({ base, year, km, car, gear, drive, level, repair }: CarInput) {
  const kmK = 1 + Math.max(-0.25, Math.min(0.25, (kmRate(year) * (typicalKm(year) - km)) / 10000));
  const gearK = car?.gear && gear && gear !== car.gear ? (gear === 'manual' ? MANUAL : 1 / MANUAL) : 1;
  const driveK = car?.drive && drive && drive !== car.drive ? (drive === 'awd' ? AWD : 1 / AWD) : 1;
  const middle = base * kmK * gearK * driveK;
  const { k, low, high } = LEVEL[level];
  const less = (n: number) => Math.max(0, n - repair);
  const price = less(middle * k);
  const loss = yearLoss(year, car);
  return {
    price,
    low: less(middle * low),
    high: less(middle * high),
    kmDiff: base * (kmK - 1),
    gearDiff: base * kmK * (gearK - 1),
    driveDiff: base * kmK * gearK * (driveK - 1),
    levelDiff: middle * (k - 1),
    tradeLow: price * TRADE_IN.low,
    tradeHigh: price * TRADE_IN.high,
    loss,
    nextYear: price * (1 - loss),
    per10k: price * kmRate(year),
    totalLoss: price * TOTAL_LOSS,
  };
}
