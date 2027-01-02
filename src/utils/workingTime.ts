/**
 * Баланс рабочего времени РК — общий источник для всех расчётов среднего заработка.
 *
 * ЗАЧЕМ: Единые правила исчисления средней заработной платы (приказ Министра
 * здравоохранения и соцразвития РК от 30.11.2015 № 908, рег. МЮ № 12533) требуют
 * считать по РАБОЧИМ дням:
 *   п. 8 — «средний дневной (часовой) заработок определяется путем деления суммы
 *           начисленной заработной платы в расчетном периоде на количество рабочих
 *           дней (часов) в расчетном периоде»;
 *   п. 7 — «средняя заработная плата исчисляется путем умножения среднего дневного
 *           заработка на количество рабочих дней, приходящихся на период события,
 *           исходя из баланса рабочего времени при пятидневной рабочей неделе».
 *
 * До 17.08.2026 отпускные и выходное пособие делили доход на 29,3 календарных дня.
 * Такого числа в праве РК НЕТ вовсе (полнотекстовый поиск по Единым правилам и
 * по ТК РК даёт ноль вхождений) — это константа ст. 139 ТК РФ. Из-за подмены
 * строка «средний дневной заработок» была занижена примерно в 1,42 раза.
 *
 * ⚠️ Rollover: 2027 год добавлен 04.11.2026 по Закону «О праздниках» (с 15 марта) и его ст. 5
 *    (праздник на выходном → выходной следующий рабочий день). 02.01.2027 добавлены переносы суббот
 *    3 июля и 11 декабря — по производственному календарю Минтруда от 25.12.2026 (gov.kz, документ
 *    1119065). Приказ с номером на эту дату не опубликован: выйдет — сверить даты.
 *    Набор праздников/переносов дублирует ProductionCalendarCalculator —
 *    он и есть первоисточник этих данных внутри проекта (сверен с балансом
 *    Минтруда на egov.kz: 246 рабочих дней / 1968 часов при 5-дневке — до поправки ниже).
 *
 * С 01.07.2026 30 августа больше не праздник: Закон № 306-VIII от 11.06.2026 (ст. 1 п. 26) исключил
 * его из ст. 3 Закона «О праздниках» и добавил День Конституции 15 марта. 30.08.2026 — обычное
 * воскресенье, перенос на 31.08 не возникает, и в 2026 году 247 рабочих дней / 1976 часов.
 */

/** Праздники и переносы 2026 (5-дневка). Без переноса даже на выходной:
 *  7 января и 1-й день Курбан-айта. */
const HOLIDAYS_2026 = new Set([
  '2026-01-01', '2026-01-02', '2026-01-07',
  '2026-03-08', '2026-03-09',
  '2026-03-21', '2026-03-22', '2026-03-23', '2026-03-24', '2026-03-25',
  '2026-05-01', '2026-05-07', '2026-05-09', '2026-05-11',
  '2026-05-27',
  '2026-07-06',
  '2026-10-25', '2026-10-26',
  '2026-12-16',
]);

/** Нерабочие дни 2027 (5-дневка): праздники на будни, переносы по ст. 5 Закона «О праздниках»
 *  (02.01 → 04.01, 21.03 → 24.03, 01.05 → 03.05, 09.05 → 10.05), переносы суббот Минтрудом
 *  (03.07 → 05.07, 11.12 → 17.12, см. WORKING_WEEKENDS) и 7 января. 1-й день
 *  Курбан-айта 2027 — воскресенье 16.05 (календарь ДУМК). */
const HOLIDAYS_2027 = new Set([
  '2027-01-01', '2027-01-04', '2027-01-07',
  '2027-03-08', '2027-03-15', '2027-03-22', '2027-03-23', '2027-03-24',
  '2027-05-03', '2027-05-07', '2027-05-10',
  '2027-07-05', '2027-07-06',
  '2027-10-25',
  '2027-12-16', '2027-12-17',
]);

/** Рабочие субботы пятидневки: выходной с них перенесён на будний день (ТК ст. 85 п. 3). */
const WORKING_WEEKENDS = new Set(['2027-07-03', '2027-12-11']);

/** Суббота, которая при пятидневке стала рабочей из-за переноса, дата 'YYYY-MM-DD'. */
export function isWorkingWeekendIso(isoDate: string): boolean {
  return WORKING_WEEKENDS.has(isoDate);
}

/** Праздничные дни сами по себе, без перенесённых выходных (2026: 09.03, 24–25.03, 11.05,
 *  26.10). Нужны отпуску: праздник, выпавший на отпуск, в его календарные дни не
 *  входит и продлевает отпуск (ТК ст. 90 п. 1), а перенесённый выходной входит, но не
 *  оплачивается — оплачиваются рабочие дни периода (п. 7 Правил № 908).
 *  Праздничные — только национальные и государственные праздники (ТК ст. 1 пп. 58, Закон
 *  «О праздниках» ст. 2, 3, 5). 7 января и 1-й день Курбан-айта — выходные дни (ТК ст. 84 п. 5):
 *  отпуск не продлевают. До 04.11.2026 они стояли здесь, и отпуск 25.05.2026 на 14 дней
 *  оплачивался за 10 рабочих дней вместо 9. */
const PUBLIC_HOLIDAYS_2026 = new Set([
  '2026-01-01', '2026-01-02', '2026-03-08',
  '2026-03-21', '2026-03-22', '2026-03-23',
  '2026-05-01', '2026-05-07', '2026-05-09',
  '2026-07-06', '2026-10-25', '2026-12-16',
]);
const PUBLIC_HOLIDAYS_2027 = new Set([
  '2027-01-01', '2027-01-02', '2027-03-08', '2027-03-15',
  '2027-03-21', '2027-03-22', '2027-03-23',
  '2027-05-01', '2027-05-07', '2027-05-09',
  '2027-07-06', '2027-10-25', '2027-12-16',
]);
const NON_WORKING_DAYS = new Set([...HOLIDAYS_2026, ...HOLIDAYS_2027]);
const PUBLIC_HOLIDAYS = new Set([...PUBLIC_HOLIDAYS_2026, ...PUBLIC_HOLIDAYS_2027]);

/** Годы, для которых заданы праздники и переносы. */
export const CALENDAR_YEARS = [2026, 2027] as const;
/** С этого года календаря ещё нет: праздники берутся по постоянным датам закона, без Курбан-айта и переносов Минтруда. */
const UNKNOWN_FROM = CALENDAR_YEARS[CALENDAR_YEARS.length - 1] + 1;
/** Рабочая неделя: пятидневка или шестидневка. */
export type WorkWeek = 5 | 6;

/** Праздник или перенесённый выходной (нерабочий будний день), дата 'YYYY-MM-DD'. */
export function isNonWorkingHolidayIso(isoDate: string): boolean {
  return NON_WORKING_DAYS.has(isoDate);
}

/** Праздничный день (ТК ст. 90 п. 1: не входит в календарные дни отпуска и продлевает его). */
export function isPublicHolidayIso(isoDate: string): boolean {
  if (Number(isoDate.slice(0, 4)) < UNKNOWN_FROM) return PUBLIC_HOLIDAYS.has(isoDate);
  const md = isoDate.slice(5);
  return md !== '01-07' && FIXED_HOLIDAYS_MD.includes(md);
}

/** Шестидневка (ТК ст. 84 п. 3: общий выходной — воскресенье). Нерабочие дни у неё другие: суббота
 *  рабочая, поэтому праздник на субботе отдых не переносит (02.01.2027, 01.05.2027), переносятся только
 *  праздники с воскресенья. 7 января и 1-й день Курбан-айта — выходные при любом режиме (ст. 84 п. 5).
 *  Сверено с балансом 2026 года (pro1c.kz): 299 дней, 1 993 ч при 40-часовой и 1 794 ч при 36-часовой неделе.
 *  Приказ Минтруда о переносах сюда не вносить: он переносит субботы пятидневки. */
const SIX_DAY_EXTRA_OFF = new Set([
  '2026-01-07', '2026-03-09', '2026-03-24', '2026-05-27', '2026-10-26',
  '2027-01-07', '2027-03-24', '2027-05-10', '2027-05-16',
]);

/** Праздник, перенесённый выходной или 7 января / Курбан-айт при шестидневной неделе (воскресенья — отдельно). */
export function isSixDayHolidayIso(isoDate: string): boolean {
  const year = Number(isoDate.slice(0, 4));
  if (year >= UNKNOWN_FROM) return fixedHolidaysOf(year, 6).has(isoDate);
  return PUBLIC_HOLIDAYS.has(isoDate) || SIX_DAY_EXTRA_OFF.has(isoDate);
}

/** Норма рабочего времени по балансу Минтруда (5-дневка 40 ч). */
export const YEAR_WORKING_DAYS_2026 = 247;
/** То же на 2027 год (countWorkingDays за 2027 = 247, проверено 02.01.2027). */
export const YEAR_WORKING_DAYS_2027 = 247;

/** Среднемесячное число РАБОЧИХ дней 2026 = 247 / 12. Используется, когда точные
 *  даты расчётного периода неизвестны (пользователь вводит только месяцы). */
export const AVG_WORKING_DAYS_PER_MONTH = YEAR_WORKING_DAYS_2026 / 12; // 20,58

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Рабочий ли день. Пятидневка: не суббота/воскресенье (кроме рабочих суббот) и не праздник; шестидневка: выходной — воскресенье. */
export function isWorkingDay(d: Date, week: WorkWeek = 5): boolean {
  const dow = d.getDay(); // 0=вс, 6=сб
  if (week === 6) return dow !== 0 && !isSixDayHolidayIso(iso(d));
  if (dow === 0 || dow === 6) return WORKING_WEEKENDS.has(iso(d));
  if (d.getFullYear() >= UNKNOWN_FROM) return !fixedHolidaysOf(d.getFullYear()).has(iso(d));
  return !NON_WORKING_DAYS.has(iso(d));
}

/** Праздники с постоянной датой (Закон «О праздниках» в ред. № 306-VIII) — для лет, на которые
 *  календаря ещё нет: 3-летняя давность почти всегда кончается в 2029+ и без них не переносилась
 *  с праздника (08.03.2029 — четверг). Праздник на выходном → следующий рабочий день (ст. 5),
 *  кроме 7 января. Не учтены Курбан-айт (лунный) и переносы постановлением Правительства. */
const FIXED_HOLIDAYS_MD = ['01-01', '01-02', '01-07', '03-08', '03-15', '03-21', '03-22', '03-23',
  '05-01', '05-07', '05-09', '07-06', '10-25', '12-16'];
const fixedHolidayCache = new Map<string, Set<string>>();
function fixedHolidaysOf(year: number, week: WorkWeek = 5): Set<string> {
  const key = `${year}-${week}`;
  const cached = fixedHolidayCache.get(key);
  if (cached) return cached;
  const isWeekend = (d: Date) => d.getDay() === 0 || (week === 5 && d.getDay() === 6);
  const off = new Set(FIXED_HOLIDAYS_MD.map(md => `${year}-${md}`));
  for (const md of FIXED_HOLIDAYS_MD) {
    if (md === '01-07') continue;
    const h = new Date(year, +md.slice(0, 2) - 1, +md.slice(3));
    if (!isWeekend(h)) continue;
    const c = new Date(h);
    do c.setDate(c.getDate() + 1);
    while (isWeekend(c) || off.has(iso(c)));
    off.add(iso(c));
  }
  fixedHolidayCache.set(key, off);
  return off;
}

/** Рабочие дни в диапазоне [from, to] включительно. */
export function countWorkingDays(from: Date, to: Date, week: WorkWeek = 5): number {
  if (isNaN(+from) || isNaN(+to) || to < from) return 0;
  let n = 0;
  const cur = new Date(from);
  while (cur <= to) {
    if (isWorkingDay(cur, week)) n++;
    cur.setDate(cur.getDate() + 1);
  }
  return n;
}

/** Наибольшее число рабочих дней в одном календарном месяце 2026 (22 — апрель, июнь,
 *  июль, сентябрь, декабрь). Нужен, чтобы по одному числу рабочих дней оценить,
 *  на сколько календарных месяцев минимум приходится период (лимит больничного
 *  25 МРП действует на каждый месяц отдельно, ст. 133 п. 4-1 ТК РК). */
export const MAX_WORKING_DAYS_IN_MONTH = Math.max(
  ...Array.from({ length: 12 }, (_, m) => countWorkingDays(new Date(2026, m, 1), new Date(2026, m + 1, 0)))
);

export interface MonthWorkingDays {
  /** 'YYYY-MM' */
  month: string;
  /** рабочих дней события в этом месяце */
  days: number;
  /** всего рабочих дней в месяце по календарю */
  monthWorkingDays: number;
}

/** 'YYYY-MM-DD' → локальная дата без сдвига часового пояса (new Date('2026-09-28')
 *  читается как полночь UTC и западнее Гринвича уезжает на день назад). */
export function parseIsoDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(+d) ? null : d;
}

/** Локальная дата → 'YYYY-MM-DD'. Не toISOString(): та даёт дату по UTC, и в Казахстане
 *  (UTC+5) с полуночи до 05:00 «сегодня» превращалось во вчера. */
export function toIsoDateLocal(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Раскладывает N рабочих дней подряд, начиная с даты start, по календарным месяцам.
 * Нужна больничному: лимит 25 МРП действует на пособие за каждый месяц отдельно
 * (ст. 133 п. 4-1 ТК РК). Праздники известны на 2026 и 2027 годы.
 */
export function splitWorkingDaysByMonth(start: Date, workingDays: number): MonthWorkingDays[] {
  const out: MonthWorkingDays[] = [];
  if (isNaN(+start) || !Number.isFinite(workingDays) || workingDays <= 0) return out;
  const cur = new Date(start);
  let left = Math.round(workingDays);
  for (let guard = 0; left > 0 && guard < 800; guard++) {
    if (isWorkingDay(cur)) {
      const month = iso(cur).slice(0, 7);
      let last = out[out.length - 1];
      if (!last || last.month !== month) {
        last = {
          month,
          days: 0,
          monthWorkingDays: countWorkingDays(
            new Date(cur.getFullYear(), cur.getMonth(), 1),
            new Date(cur.getFullYear(), cur.getMonth() + 1, 0)
          ),
        };
        out.push(last);
      }
      last.days++;
      left--;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

/** Рабочие дни года при пяти- и шестидневке. */
const yearDays = (year: number, week: WorkWeek) => countWorkingDays(new Date(year, 0, 1), new Date(year, 11, 31), week);

/**
 * Оплачиваемые рабочие дни отпуска длиной calendarDays календарных дней, когда дата начала неизвестна:
 * доля рабочих дней в году расчёта. 2027 — 247 рабочих на 365 − 13 праздничных = 352 календарных
 * (праздники в дни отпуска не входят, ТК ст. 90 п. 1). С датой начала — vacationPeriod.
 */
export function workingDaysForPeriod(calendarDays: number, week: WorkWeek = 5): number {
  if (!Number.isFinite(calendarDays) || calendarDays <= 0) return 0;
  return calendarDays * (yearDays(2027, week) / (365 - PUBLIC_HOLIDAYS_2027.size));
}

export interface VacationPeriod {
  /** Последний день отпуска, 'YYYY-MM-DD' */
  last: string;
  /** Первый рабочий день после отпуска */
  back: string;
  /** Оплачиваемые рабочие дни (п. 7 Правил № 908) */
  paid: number;
  /** Праздники внутри отпуска: в его дни не входят и продлевают его (ТК ст. 90 п. 1) */
  holidays: string[];
}

/** Отпуск по календарю: days календарных дней с даты start. Праздник в самом конце отпуска в него уже не входит. */
export function vacationPeriod(start: string, days: number, week: WorkWeek = 5): VacationPeriod | null {
  const cur = parseIsoDate(start);
  if (!cur || !Number.isFinite(days) || days < 1) return null;
  const holidays: string[] = [];
  let last = start;
  let paid = 0;
  for (let left = Math.round(days), guard = 0; left > 0 && guard < 800; guard++) {
    const day = iso(cur);
    if (isPublicHolidayIso(day)) holidays.push(day);
    else {
      left--;
      last = day;
      if (isWorkingDay(cur, week)) paid++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  while (!isWorkingDay(cur, week)) cur.setDate(cur.getDate() + 1);
  return { last, back: iso(cur), paid, holidays };
}
