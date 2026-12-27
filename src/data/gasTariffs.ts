/**
 * Розничные цены на сетевой газ для населения (1 группа) — общие для калькулятора газа (GasBillCalculator)
 * и калькулятора утепления (InsulationCalculator, data/guides/insulation.ts). Модуль без импортов.
 *
 * АО «QazaqGaz Aimaq», прайс с 01.10.2026 (сверено 06.10.2026), «с учётом тарифа на транспортировку».
 * Официальный прайс публикуется БЕЗ НДС — здесь приведено С НДС 16%, потому что калькулятор показывает
 * сумму к оплате потребителем.
 * Проверено Tier-2 23.08.2026: до этого все восемь значений были неверны, причём в обе стороны (Алматы
 * занижена вдвое, Атырау завышена втрое), а порядок городов по дороговизне был обратен реальному.
 */
export interface CityGasData {
  id: string;
  nameKey: string;
  tariffPerCubicMeter: number;
  averageMonthlyConsumption: {
    apartment: number;
    house: number;
  };
}

export const GAS_TARIFFS: CityGasData[] = [
  {
    id: 'astana',
    nameKey: 'calculators:gas.cityAstana',
    tariffPerCubicMeter: 54.81, // 47 250,00 тг/1000 м3 без НДС (с 01.10.2026)
    averageMonthlyConsumption: { apartment: 25, house: 45 }
  },
  {
    id: 'almaty',
    nameKey: 'calculators:gas.cityAlmaty',
    tariffPerCubicMeter: 62.75, // 54 095,11 тг/1000 м3 без НДС (с 01.10.2026)
    averageMonthlyConsumption: { apartment: 30, house: 55 }
  },
  {
    id: 'shymkent',
    nameKey: 'calculators:gas.cityShymkent',
    tariffPerCubicMeter: 60.07, // 51 782,66 тг/1000 м3 без НДС
    averageMonthlyConsumption: { apartment: 28, house: 50 }
  },
  {
    id: 'aktobe',
    nameKey: 'calculators:gas.cityAktobe',
    tariffPerCubicMeter: 19.10, // 16 466,94 тг/1000 м3 без НДС
    averageMonthlyConsumption: { apartment: 32, house: 60 }
  },
  {
    id: 'karaganda',
    nameKey: 'calculators:gas.cityKaraganda',
    tariffPerCubicMeter: 54.81, // 47 250,00 тг/1000 м3 без НДС
    averageMonthlyConsumption: { apartment: 35, house: 65 }
  },
  // Павлодар убран: Павлодарская область не газифицирована — у QazaqGaz Aimaq
  // нет такого филиала, сетевого газа в регионе не существует.
  {
    id: 'atyrau',
    nameKey: 'calculators:gas.cityAtyrau',
    tariffPerCubicMeter: 18.82, // 16 224,14 тг/1000 м3 без НДС с 01.01.2027 (было 15 431,30 → 17,90)
    averageMonthlyConsumption: { apartment: 28, house: 50 }
  },
  {
    id: 'other',
    nameKey: 'calculators:gas.otherRegions',
    // Единой цены «для прочих регионов» не публикуется: QazaqGaz Aimaq утверждает
    // её отдельно по каждому филиалу. Здесь — среднее по шести филиалам выше;
    // в интерфейсе подписано как ориентир, а не как утверждённый тариф. Пересчитано на 01.01.2027.
    tariffPerCubicMeter: 45.06,
    averageMonthlyConsumption: { apartment: 30, house: 50 }
  }
];
