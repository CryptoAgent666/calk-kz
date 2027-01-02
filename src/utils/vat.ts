export type VatMode = 'add' | 'extract';

/**
 * Ставки НДС в выборе. 16% и 0% — НК РК ст. 503 п. 1 и 4; 10% — лекарства, медизделия, медуслуги с 2027 года
 * и отечественная периодическая печать (п. 2–3); 5% — те же лекарства и медуслуги в 2026 году;
 * 12% — НК 2017 года ст. 422, по 2025 год включительно. Две последние нужны для документов прошлых лет.
 */
export const VAT_RATES = [
  { value: '16', key: 'standard' },
  { value: '12', key: 'old12' },
  { value: '10', key: 'reduced10' },
  { value: '5', key: 'reduced5' },
  { value: '0', key: 'zero' },
] as const;

/** Больше триллиона — почти наверняка лишние нули, а дальше теряется точность до тиына. */
export const MAX_VAT_SUM = 1_000_000_000_000;

/** Половина округляется вверх: 10% от 100,05 — это 10,01, а не 10,00 из-за двоичной записи 10,005. */
export function roundSum(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor * (1 + Number.EPSILON)) / factor;
}

export interface VatParts {
  withoutVat: number;
  vat: number;
  withVat: number;
}

/**
 * Округляется налог, а вторая сумма получается сложением или вычитанием: так три числа всегда сходятся
 * между собой (0,14 ₸ с НДС 12% — это 0,02 и 0,12, а не 0,02 и 0,13).
 */
export function splitVat(mode: VatMode, sum: number, rate: number, digits: number): VatParts {
  const known = roundSum(sum, digits);
  const vat = roundSum(mode === 'add' ? (sum * rate) / 100 : (sum * rate) / (100 + rate), digits);
  const other = roundSum(mode === 'add' ? known + vat : known - vat, digits);
  return mode === 'add'
    ? { withoutVat: known, vat, withVat: other }
    : { withoutVat: other, vat, withVat: known };
}
