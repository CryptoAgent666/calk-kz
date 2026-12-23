/**
 * Сложение и вычитание времени: строки «± часы минуты».
 * Минуты могут быть больше 59, часы — дробными (7,5 ч = 7 ч 30 мин); пустое поле — ноль.
 */
export interface TimeRow {
  id: number;
  sign: 1 | -1;
  hours: string;
  minutes: string;
}

/** Итог в секундах (может быть отрицательным) или null, если в поле не число или число меньше нуля. */
export function sumTimes(rows: TimeRow[]): number | null {
  let total = 0;
  for (const r of rows) {
    const h = r.hours.trim() === '' ? 0 : Number(r.hours.replace(',', '.'));
    const m = r.minutes.trim() === '' ? 0 : Number(r.minutes.replace(',', '.'));
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0) return null;
    total += r.sign * (h * 3600 + m * 60);
  }
  // До целых секунд: 0,1 ч в двоичной дроби даёт 360,00000000000006 с. «+ 0» убирает минус у нуля.
  return Math.round(total) + 0;
}
