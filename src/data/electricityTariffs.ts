/**
 * Тарифы на электроэнергию для населения, с НДС — общие для калькулятора
 * (components/calculators/ElectricityBillCalculator.tsx) и разбора (data/guides/electricity.ts).
 * Модуль без импортов: его читает и node-сверка разбора.
 *
 * Пороги уровня — на ОДНОГО постоянно проживающего; для квартиры умножаются на число проживающих
 * (Правила дифференциации тарифов, приказ АРЕМ № 57-ОД, V090005602_, п. 8). До calkcheck 26.10.2026 (б17)
 * пороги считались на квартиру: для семьи из 3 человек в Алматы 200 кВт·ч выходили 7 979 ₸ вместо 6 856 ₸.
 *
 * Алматы — «Алатау Жарық Компаниясы» — «Энергосбыт», с 12.09.2026: 34,28 / 45,51 / 56,89 ₸ (esalmaty.kz,
 *   сверено 10.12.2026); без электроплиты ≤90 / 90–160 / >160, с электроплитой ≤115 / 115–190 / >190 кВт·ч на человека.
 * Астана — «Астана-РЭК», с 15.10.2026 (заключение ДКРЕМ № 03-04/412-И от 09.10.2026, astrec.kz, сверено 10.12.2026):
 *   с электроплитой 25,54 / 37,43 / 46,79 (≤90 / 90–180 / >180), без — 26,98 / 37,43 / 46,79 (≤70 / 70–140 / >140).
 * Шымкент — «Оңтүстік Жарық Транзит», с 25.09.2026 (заключение ДКРЕМ № 61-04-13/1768 от 23.09.2026):
 *   без электроплиты 25,4968 / 32,8744 / 41,0988 (≤90 / 90–150 / >150), с электроплитой 26,1232 /
 *   32,8744 / 41,0988 (≤110 / 110–170 / >170). С 01.11.2026 у ОЖТ вырос тариф на передачу (12,28 ₸ без НДС) —
 *   розничного прайса после этого в открытом доступе на 10.12.2026 не нашлось; сверять при следующем обходе.
 * Прочие регионы — ориентир, сверяйте с вашим поставщиком.
 */
export interface TariffTier {
  min: number;
  max: number;
  rate: number;
}

export interface CityTariff {
  id: string;
  nameKey: string;
  /** Дата начала действия тарифов, ДД.ММ.ГГГГ (для разбора) */
  since?: string;
  /** Страница поставщика с тарифами */
  source?: string;
  electricStove: TariffTier[];
  gasStove: TariffTier[];
}

export const ELECTRICITY_TARIFFS: CityTariff[] = [
  {
    id: 'astana',
    nameKey: 'calculators:electricity.cityAstana',
    since: '15.10.2026',
    source: 'https://astrec.kz/abonentam/tarify-dlia-fizicheskih-lits',
    electricStove: [
      { min: 0, max: 90, rate: 25.54 },
      { min: 90, max: 180, rate: 37.43 },
      { min: 180, max: Infinity, rate: 46.79 }
    ],
    gasStove: [
      { min: 0, max: 70, rate: 26.98 },
      { min: 70, max: 140, rate: 37.43 },
      { min: 140, max: Infinity, rate: 46.79 }
    ]
  },
  {
    id: 'almaty',
    nameKey: 'calculators:electricity.cityAlmaty',
    since: '12.09.2026',
    source: 'https://esalmaty.kz/ru/home-tariffs',
    electricStove: [
      { min: 0, max: 115, rate: 34.28 },
      { min: 115, max: 190, rate: 45.51 },
      { min: 190, max: Infinity, rate: 56.89 }
    ],
    gasStove: [
      { min: 0, max: 90, rate: 34.28 },
      { min: 90, max: 160, rate: 45.51 },
      { min: 160, max: Infinity, rate: 56.89 }
    ]
  },
  {
    id: 'shymkent',
    nameKey: 'calculators:electricity.cityShymkent',
    since: '25.09.2026',
    electricStove: [
      { min: 0, max: 110, rate: 26.1232 },
      { min: 110, max: 170, rate: 32.8744 },
      { min: 170, max: Infinity, rate: 41.0988 }
    ],
    gasStove: [
      { min: 0, max: 90, rate: 25.4968 },
      { min: 90, max: 150, rate: 32.8744 },
      { min: 150, max: Infinity, rate: 41.0988 }
    ]
  },
  {
    id: 'other',
    nameKey: 'calculators:electricity.otherRegions',
    electricStove: [
      { min: 0, max: 75, rate: 28.31 },
      { min: 75, max: 150, rate: 42.47 },
      { min: 150, max: Infinity, rate: 53.09 }
    ],
    gasStove: [
      { min: 0, max: 60, rate: 28.31 },
      { min: 60, max: 120, rate: 42.47 },
      { min: 120, max: Infinity, rate: 53.09 }
    ]
  }
];

export interface TierCharge {
  tier: number;
  kwh: number;
  rate: number;
  amount: number;
}

/**
 * Счёт по уровням: пороги каждого уровня × число проживающих (п. 8 Правил), расход режется по уровням
 * сверху вниз. Та же логика, что в калькуляторе; `days` ≠ 30 — пороги пропорционально периоду (п. 7).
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
