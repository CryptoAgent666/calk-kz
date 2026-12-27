import { ageIndex } from './carPrices';

/**
 * Автолизинг: общий расчёт калькулятора и разбора.
 *
 * Нормы прочитаны 27.12.2026 на old.adilet.zan.kz:
 * — Закон «О финансовом лизинге» № 78-II: ст. 2 (срок больше года), 4 п. 5 (категории M1 и N1), 20, 23, 24, 24-5, 24-6;
 * — приказ Минпромстроя № 476 от 24.09.2026 (G26IS000476), действует с 09.10.2026: предельная ГЭСВ и иные платежи;
 * — НК ст. 212, 213, 478, 480, 563, 832.
 * Программы компаний — их сайты 27.12.2026: mycarfinance.kz/leasing, bcc.kz и bccleasing.kz, forteleasing.kz;
 * Nomad Leasing Solutions и Allur — публикации 09.10.2026.
 *
 * Сверка: у БЦК ставка 23,45% без комиссии — ГЭСВ 26,18%, 24,9% — 27,97%; по этой формуле 26,14% и 27,95%.
 * НДС с вознаграждения при коротком сроке ForteLeasing считает так же (16% от вознаграждения), но до 36 месяцев
 * включительно, а в кодексе льгота — «на срок три года или более». Считаем по кодексу и предупреждаем в подсказке.
 */

export const LEASING_DATE = '2026-12-27';
export const VAT = 0.16;
/** Срок, с которого вознаграждение освобождено от НДС: НК ст. 213 п. 2 */
export const VAT_FREE_TERM = 36;
/** НК ст. 213 п. 3 пп. 2: платежи первого года без вознаграждения больше половины цены — льготы по НДС нет */
export const FIRST_YEAR_LIMIT = 0.5;
export const TERMS = [13, 18, 24, 30, 36, 37, 42, 48, 54, 60, 72, 84];
/** Предельная ГЭСВ для физлиц, приказ № 476 */
export const CAP_PRICE = 20_000_000;
export const CAPS = { cheap: 36, expensive: 46, bank: 35 };
export const capFor = (price: number) => (price > CAP_PRICE ? CAPS.expensive : CAPS.cheap);
/** Средняя ставка автокредитов за январь–сентябрь 2026 года (Halyk Finance по данным Нацбанка) */
export const CREDIT_RATE = 24.5;

export type Who = 'person' | 'business';
/** Старт формы: у физлиц — MyCar Finance (ставка от 24%) и Nomad Leasing (остаток от 20%), у бизнеса — БЦК и ForteLeasing */
export const START: Record<Who, { rate: number; residual: number; fee: number }> = {
  person: { rate: 24, residual: 20, fee: 1 },
  business: { rate: 23.5, residual: 0, fee: 1 },
};

export interface LeasingInput {
  price: number;
  /** Взнос, выкуп, комиссия, КАСКО за год — проценты от цены машины */
  down: number;
  residual: number;
  fee: number;
  kasko: number;
  /** Срок, месяцев */
  term: number;
  /** Годовая ставка лизинга и автокредита, % */
  rate: number;
  creditRate: number;
}

const annuity = (sum: number, i: number, n: number) => (i > 0 ? (sum * i) / (1 - (1 + i) ** -n) : sum / n);

/** Годовая эффективная ставка, %: сколько стоят деньги, если получить flows[0] и потом платить остальное */
export function effectiveRate(received: number, payments: number[]): number {
  if (received <= 0) return NaN;
  const value = (r: number) => payments.reduce((sum, p, i) => sum + p / (1 + r) ** (i + 1), 0) - received;
  if (value(0) <= 0) return 0;
  let low = 0;
  let high = 1;
  for (let k = 0; k < 60; k += 1) {
    const mid = (low + high) / 2;
    if (value(mid) > 0) low = mid;
    else high = mid;
  }
  return ((1 + low) ** 12 - 1) * 100;
}

/** Все суммы — в тенге, без округления */
export function leasing({ price, down, residual, fee, kasko, term, rate, creditRate }: LeasingInput) {
  const i = rate / 1200;
  const downSum = (price * down) / 100;
  const buyout = (price * residual) / 100;
  const feeSum = (price * fee) / 100;
  const financed = price - downSum;
  const base = annuity(financed - buyout / (1 + i) ** term, i, term);
  const interest = base * term + buyout - financed;
  const vat = term < VAT_FREE_TERM ? interest * VAT : 0;
  const payment = base + vat / term;
  const total = downSum + feeSum + payment * term + buyout;

  // КАСКО платят раз в год вперёд, от цены машины к началу этого года
  const kaskoYears = Array.from({ length: Math.ceil(term / 12) }, (_, y) =>
    (((price * kasko) / 100) * ageIndex(y * 12) * Math.min(12, term - y * 12)) / 12);
  const kaskoSum = kaskoYears.reduce((a, b) => a + b, 0);

  const flow = Array.from({ length: term }, (_, m) => payment + (m === term - 1 ? buyout : 0));
  const withKasko = flow.map((p, m) => p + ((m + 1) % 12 === 0 ? kaskoYears[(m + 1) / 12] ?? 0 : 0));

  const months = Math.min(12, term);
  const balance = financed * (1 + i) ** months - (i > 0 ? (base * ((1 + i) ** months - 1)) / i : base * months);

  const c = creditRate / 1200;
  const creditPayment = annuity(financed, c, term);
  // Обе покупки в сегодняшних деньгах, по ставке автокредита; кредит в них стоит ровно financed
  const today = feeSum + flow.reduce((sum, p, m) => sum + p / (1 + c) ** (m + 1), 0) - financed;

  const market = price * ageIndex(term);
  return {
    down: downSum, buyout, fee: feeSum, financed, payment, payments: payment * term, interest, vat, total,
    over: total - price,
    returned: downSum + feeSum + payment * term,
    gesv: effectiveRate(financed - feeSum, flow),
    gesvKasko: effectiveRate(financed - feeSum - kaskoYears[0], withKasko),
    kaskoFirst: kaskoYears[0], kaskoSum,
    firstYearShare: price > 0 ? (downSum + financed - balance) / price : 0,
    creditPayment, creditTotal: downSum + creditPayment * term,
    /** Больше нуля — лизинг дороже кредита */
    today: Math.abs(today) < 1000 ? 0 : today,
    market,
    priceVat: (price * VAT) / (1 + VAT),
  };
}
