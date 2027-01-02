/** Неразрывный пробел между тысячами. */
export const GAP = '\u00A0';
const MAX_FRACTION = 4;

/**
 * Набранный или вставленный текст → число строкой с точкой: «1 160 000,50» → «1160000.50».
 * «1.160.000» и «1,160,000.50» — разделители тысяч, если после каждого ровно три цифры;
 * в остальных случаях дробь начинается с первого разделителя.
 */
export function cleanSum(text: string): string {
  let s = text.replace(/[^\d.,]/g, '');
  if (/^\d{1,3}([.,])\d{3}(\1\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  else if (/^\d{1,3}(,\d{3})+\.\d*$/.test(s) || /^\d{1,3}(\.\d{3})+,\d*$/.test(s)) {
    const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    s = `${s.slice(0, last).replace(/[.,]/g, '')}.${s.slice(last + 1)}`;
  }
  const at = s.search(/[.,]/);
  const int = (at < 0 ? s : s.slice(0, at)).replace(/^0+(?=\d)/, '').slice(0, 15);
  if (at < 0) return int;
  return `${int || '0'}.${s.slice(at + 1).replace(/\D/g, '').slice(0, MAX_FRACTION)}`;
}

/** «1160000.5» → «1 160 000,5». */
export function showSum(raw: string): string {
  const [int, fraction] = raw.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, GAP);
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
}
