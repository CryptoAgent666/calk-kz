/**
 * Маржа, наценка и цена товара: формулы и справочные данные. Общие для калькулятора и разбора.
 *
 * Наценка = (цена − закупка) ÷ закупка — то, что видно на ценнике.
 * Маржа   = прибыль с единицы ÷ цена (у плательщика НДС — цена без НДС). Прибыль — после комиссии площадки,
 *           НДС и прочих расходов на единицу; без них это обычная формула (цена − закупка) ÷ цена.
 *
 * Прочитано 26.12.2026:
 * - Kaspi Гид, «Тарифы Магазина на Kaspi.kz 2026» (PDF, 4 126 строк категорий): всего три ставки, см. KASPI_FEES.
 *   ⚠️ Проверить после 1 января — таблица подписана 2026 годом.
 * - НК РК ст. 503 (НДС 16%), ст. 99 п. 3 (упрощёнка НДС не платит), ст. 726 (упрощёнка 4%).
 * - Закон № 544 ст. 9 и Правила внутренней торговли п. 229: надбавка на СЗПТ не больше 15%.
 * - БНС, II квартал 2026 (файлы от 23.09.2026): валовая прибыль ÷ доход от реализации по видам деятельности.
 */

export type PriceMode = 'markup' | 'margin' | 'price';
/** none — не платит НДС; input — платит, закупка с НДС к зачёту; noInput — платит, у поставщика НДС нет */
export type VatMode = 'none' | 'input' | 'noInput';
export type TaxMode = 'none' | 'simplified' | 'gain' | 'corporate';

export const VAT = 0.16;
export const TAX_RATES: Record<TaxMode, number> = { none: 0, simplified: 0.04, gain: 0.1, corporate: 0.2 };

/** Комиссия за продажу в Магазине на Kaspi.kz, % от цены: без НДС (для плательщиков НДС) и с НДС */
export const KASPI_FEES = {
  low: { net: 6.4, gross: 7.3 },
  base: { net: 10.9, gross: 12.5 },
  high: { net: 13.5, gross: 15.5 },
} as const;
export type KaspiFee = keyof typeof KASPI_FEES;

/** Предельная торговая надбавка на социально значимые продукты, % */
export const FOOD_CAP = 15;

/** Валовая прибыль и доход от реализации, млн ₸: крупные и средние предприятия, малые */
export const INDUSTRY = {
  trade: { large: [1_236_192, 6_419_728], small: [3_460_302, 13_011_474] },
  food: { large: [70_083, 193_030], small: [204_481, 294_745] },
  manufacturing: { large: [1_854_742, 6_903_709], small: [506_489, 2_043_359] },
  construction: { large: [368_421, 1_566_092], small: [1_076_940, 2_069_101] },
  transport: { large: [694_034, 2_687_769], small: [503_189, 789_430] },
  it: { large: [374_897, 821_132], small: [396_975, 623_848] },
  realEstate: { large: [57_854, 96_847], small: [367_920, 625_140] },
} as const;
export type Industry = keyof typeof INDUSTRY;
export const industryMargin = (id: Industry, size: 'large' | 'small') => (INDUSTRY[id][size][0] / INDUSTRY[id][size][1]) * 100;
/** Рентабельность крупных и средних предприятий торговли: прибыль до налога ÷ все расходы, % */
export const TRADE_NET = 5.5;

export const markupToMargin = (markup: number) => (markup / (100 + markup)) * 100;
export const marginToMarkup = (margin: number) => (margin / (100 - margin)) * 100;
/** На сколько процентов больше надо продать, чтобы после скидки прибыль не упала; null — прибыли не останется */
export const extraSales = (margin: number, discount: number) => (margin > discount ? (discount / (margin - discount)) * 100 : null);

/** Ценник — целые тенге; у товаров дешевле 100 ₸ — до тиына, иначе округление съедает проценты */
export const roundPrice = (x: number) => (x >= 100 ? Math.round(x) : Math.round(x * 100) / 100);

export interface UnitInput {
  mode: PriceMode;
  /** Сколько платите поставщику за единицу (плательщик НДС — вместе с НДС, если он есть в счёте) */
  cost: number;
  /** Наценка, маржа или цена — смотря по режиму */
  value: number;
  /** Комиссия площадки и эквайринг, % от цены */
  fee: number;
  /** Доставка, упаковка и другие расходы на единицу */
  extra: number;
  vat: VatMode;
}

export interface UnitResult {
  price: number;
  /** НДС к уплате с единицы: НДС в цене минус НДС в закупке */
  vatDue: number;
  fee: number;
  profit: number;
  markup: number;
  margin: number;
  /** Цена, при которой прибыль равна нулю; null — комиссия и НДС больше самой цены */
  minPrice: number | null;
  /** Скидка до нулевой прибыли, % от цены */
  maxDiscount: number;
}

/** null — такую маржу при этой комиссии получить нельзя ни при какой цене */
export function unitEconomics({ mode, cost, value, fee, extra, vat }: UnitInput): UnitResult | null {
  const v = vat === 'none' ? 0 : VAT;
  const netCost = vat === 'input' ? cost / (1 + VAT) : cost;
  const spend = netCost + extra;
  const q = fee / 100;
  const kept = 1 / (1 + v) - q; // что остаётся продавцу с каждого тенге цены

  let price = value;
  if (mode === 'markup') price = roundPrice(cost * (1 + value / 100));
  if (mode === 'margin') {
    const share = (1 - value / 100) / (1 + v) - q;
    if (share <= 1e-9) return null;
    price = roundPrice(spend / share);
  }

  const net = price / (1 + v);
  const feeSum = price * q;
  const profit = net - feeSum - spend;
  const minPrice = kept > 1e-9 ? spend / kept : null;
  return {
    price,
    vatDue: price - net - (cost - netCost),
    fee: feeSum,
    profit,
    markup: cost > 0 ? ((price - cost) / cost) * 100 : 0,
    margin: net > 0 ? (profit / net) * 100 : 0,
    minPrice,
    maxDiscount: minPrice !== null && price > 0 ? Math.max(0, (1 - minPrice / price) * 100) : 0,
  };
}

export interface MonthResult {
  revenue: number;
  gross: number;
  tax: number;
  /** После постоянных расходов и налога */
  profit: number;
  /** Сколько единиц надо продать, чтобы покрыть постоянные расходы; null — не покрыть */
  breakEven: number | null;
}

/** Упрощёнка — 4% с выручки, ИПН и КПН — с прибыли после постоянных расходов */
export function monthTotals(unit: UnitResult, volume: number, fixed: number, tax: TaxMode): MonthResult {
  const revenue = unit.price * volume;
  const gross = unit.profit * volume;
  const before = gross - fixed;
  const rate = TAX_RATES[tax];
  const taxSum = tax === 'simplified' ? revenue * rate : Math.max(before, 0) * rate;
  const perUnit = unit.profit - (tax === 'simplified' ? unit.price * rate : 0);
  return {
    revenue,
    gross,
    tax: taxSum,
    profit: before - taxSum,
    breakEven: perUnit > 0 ? Math.ceil(fixed / perUnit - 1e-9) : null,
  };
}

export interface ListItem {
  cost: number;
  price: number;
  qty: number;
}

/** Средняя маржа по списку — прибыль всех товаров к выручке всех товаров, а не среднее процентов */
export function listTotals(items: ListItem[]) {
  const revenue = items.reduce((a, i) => a + i.price * i.qty, 0);
  const cost = items.reduce((a, i) => a + i.cost * i.qty, 0);
  const profit = revenue - cost;
  return {
    revenue,
    cost,
    profit,
    margin: revenue > 0 ? (profit / revenue) * 100 : 0,
    markup: cost > 0 ? (profit / cost) * 100 : 0,
  };
}

/** Пример для режима «Список товаров» и разбора */
export const SAMPLE_ITEMS: (ListItem & { id: 'shirt' | 'shoes' | 'socks' })[] = [
  { id: 'shirt', cost: 2_500, price: 5_000, qty: 40 },
  { id: 'shoes', cost: 12_000, price: 16_000, qty: 15 },
  { id: 'socks', cost: 300, price: 750, qty: 120 },
];

/** Условие примера: с ним же открывается калькулятор */
export const EXAMPLE = { cost: 10_000, markup: 50, margin: 40, volume: 100 };
