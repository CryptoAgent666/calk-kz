/**
 * Праздники по годам и разметка дней для производственного календаря: одни данные для сетки по месяцам
 * на странице (components/ui/YearCalendar.tsx), PDF для печати (utils/yearCalendarPdf.ts) и таблицы праздников.
 * Нерабочие дни для расчётов — в utils/workingTime.ts; здесь только названия и откуда перенесён выходной.
 */
import { parseIsoDate, toIsoDateLocal } from '../utils/workingTime';

export type HolidayKey = 'newYear' | 'christmas' | 'womensDay' | 'constitutionDay' | 'nauryz' | 'unityDay'
  | 'defenderDay' | 'victoryDay' | 'kurbanAit' | 'capitalDay' | 'republicDay' | 'independenceDay' | 'movedRest';

export interface HolidayRow { date: string; key: HolidayKey; movedTo?: string; movedFrom?: string; dayOff?: boolean; firstTime?: boolean }

/** Праздники и выходные дни (7 января, Курбан-айт) по годам; movedTo — куда перенесён выходной,
 *  если праздник выпал на субботу/воскресенье (ст. 5 Закона «О праздниках»); movedFrom — рабочая суббота,
 *  с которой отдых перенёс Минтруд (ТК ст. 85 п. 3, только пятидневка). Должны давать
 *  ровно NON_WORKING_DAYS из workingTime.ts. */
export const HOLIDAY_LIST: Record<number, HolidayRow[]> = {
  2026: [
    { date: '2026-01-01', key: 'newYear' },
    { date: '2026-01-02', key: 'newYear' },
    { date: '2026-01-07', key: 'christmas', dayOff: true },
    { date: '2026-03-08', key: 'womensDay', movedTo: '2026-03-09' },
    { date: '2026-03-21', key: 'nauryz', movedTo: '2026-03-24' },
    { date: '2026-03-22', key: 'nauryz', movedTo: '2026-03-25' },
    { date: '2026-03-23', key: 'nauryz' },
    { date: '2026-05-01', key: 'unityDay' },
    { date: '2026-05-07', key: 'defenderDay' },
    { date: '2026-05-09', key: 'victoryDay', movedTo: '2026-05-11' },
    { date: '2026-05-27', key: 'kurbanAit', dayOff: true },
    { date: '2026-07-06', key: 'capitalDay' },
    { date: '2026-10-25', key: 'republicDay', movedTo: '2026-10-26' },
    { date: '2026-12-16', key: 'independenceDay' },
  ],
  2027: [
    { date: '2027-01-01', key: 'newYear' },
    { date: '2027-01-02', key: 'newYear', movedTo: '2027-01-04' },
    { date: '2027-01-07', key: 'christmas', dayOff: true },
    { date: '2027-03-08', key: 'womensDay' },
    { date: '2027-03-15', key: 'constitutionDay', firstTime: true },
    { date: '2027-03-21', key: 'nauryz', movedTo: '2027-03-24' },
    { date: '2027-03-22', key: 'nauryz' },
    { date: '2027-03-23', key: 'nauryz' },
    { date: '2027-05-01', key: 'unityDay', movedTo: '2027-05-03' },
    { date: '2027-05-07', key: 'defenderDay' },
    { date: '2027-05-09', key: 'victoryDay', movedTo: '2027-05-10' },
    { date: '2027-05-16', key: 'kurbanAit', dayOff: true },
    { date: '2027-07-05', key: 'movedRest', movedFrom: '2027-07-03' },
    { date: '2027-07-06', key: 'capitalDay' },
    { date: '2027-10-25', key: 'republicDay' },
    { date: '2027-12-16', key: 'independenceDay' },
    { date: '2027-12-17', key: 'movedRest', movedFrom: '2027-12-11' },
  ],
};

// Названия месяцев и дней недели — массивами, без Intl: пререндер и гидратация дают один текст.
export const MONTH_NAMES = {
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  kk: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'],
};
export const MONTH_GENITIVE = {
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
};
export const WEEKDAYS = {
  ru: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
  kk: ['жс', 'дс', 'сс', 'ср', 'бс', 'жм', 'сб'],
};

/** work — рабочий; weekend — обычный выходной; holiday — праздник, 7 января, Курбан-айт; moved — перенесённый
 *  выходной; workSat — рабочая суббота пятидневки. */
export type DayKind = 'work' | 'weekend' | 'holiday' | 'moved' | 'workSat';
export interface CalendarDay { iso: string; day: number; kind: DayKind; holiday?: HolidayKey; ref?: string }

/** Дни месяца неделями с понедельника, null — пустые клетки. ref — парная дата переноса. */
export function monthWeeks(year: number, month: number): (CalendarDay | null)[][] {
  const marks = new Map<string, Pick<CalendarDay, 'kind' | 'holiday' | 'ref'>>();
  for (const h of HOLIDAY_LIST[year] || []) {
    if (h.movedFrom) {
      marks.set(h.date, { kind: 'moved', ref: h.movedFrom });
      marks.set(h.movedFrom, { kind: 'workSat', ref: h.date });
    } else {
      marks.set(h.date, { kind: 'holiday', holiday: h.key });
      if (h.movedTo) marks.set(h.movedTo, { kind: 'moved', holiday: h.key, ref: h.date });
    }
  }
  const last = new Date(year, month + 1, 0).getDate();
  const cells: (CalendarDay | null)[] = Array((new Date(year, month, 1).getDay() + 6) % 7).fill(null);
  for (let day = 1; day <= last; day++) {
    const d = new Date(year, month, day);
    const iso = toIsoDateLocal(d);
    cells.push({ iso, day, kind: d.getDay() % 6 === 0 ? 'weekend' : 'work', ...marks.get(iso) });
  }
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** «2 января», с withWeekday — «2 января, сб». */
export function dayLabel(isoDate: string, lang: 'ru' | 'kk', withWeekday = false): string {
  const d = parseIsoDate(isoDate)!;
  const label = `${d.getDate()} ${MONTH_GENITIVE[lang][d.getMonth()]}`;
  return withWeekday ? `${label}, ${WEEKDAYS[lang][d.getDay()]}` : label;
}
