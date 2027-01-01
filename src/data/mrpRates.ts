/**
 * МРП по годам для страниц «N МРП в тенге» (/mrp/<сумма>/).
 *
 * ⚠️ Rollover: CURRENT_YEAR — год, который страницы показывают как текущий. В ветке
 * rollover-2027 — 2027 (и добавить 2028, когда закон о бюджете на 2028 год будет принят).
 * Конвертер (MrpConverterCalculator.tsx) держит свои константы — менять в обоих местах.
 */
export const MRP_CURRENT_YEAR = 2027; // rollover-2027: с 01.01.2027 текущий год — 2027

/** МРП, ₸, по законам о республиканском бюджете; 2027 — Закон РК от 30.11.2026 № 14-I. */
export const MRP_BY_YEAR: Record<number, number> = {
  2023: 3450,
  2024: 3692,
  2025: 3932,
  2026: 4325,
  2027: 4693,
};

/**
 * Ст. 11 закона о бюджете на 2027–2029 годы: пособия семьям с детьми, специальное
 * государственное пособие и пособие на погребение в 2027 году считают по МРП 4 325 ₸.
 */
export const MRP_FAMILY_BENEFITS_2027 = 4325;

export const mrpYears = () => Object.keys(MRP_BY_YEAR).map(Number).sort((a, b) => a - b);

const NBSP = '\u00a0';
const group = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
/** «1 297,5» — без Intl (пререндер = гидратация), как formatGuideNumber в PageGuide. */
export const formatMrpNumber = (n: number, digits = 0) => {
  const [i, d] = Math.abs(n).toFixed(digits).split('.');
  return group(i) + (d ? `,${d}` : '');
};
/** «0,5», «1 000» */
export const mrpLabel = (n: number) => formatMrpNumber(n, Number.isInteger(n) ? 0 : 1);
/** N МРП в тенге по ставке года: 0,3 × 4 325 = «1 297,5 ₸» (считаем в десятых, без 1297,4999). */
export const mrpTenge = (n: number, mrp: number) => {
  const tenths = Math.round(n * mrp * 10);
  return `${formatMrpNumber(tenths / 10, tenths % 10 === 0 ? 0 : 1)}${NBSP}₸`;
};
