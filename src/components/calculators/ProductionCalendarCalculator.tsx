import { useState, useMemo } from 'react';
import { CalendarDays, Calculator, Info } from 'lucide-react';
import SharePrintButtons from '../SharePrintButtons';
import { useTranslation } from 'react-i18next';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { CALENDAR_YEARS, isNonWorkingHolidayIso, parseIsoDate } from '../../utils/workingTime';
import { BUDGET_YEAR } from '../../data/budgetConstants';
import { NextSteps } from '../ui/NextSteps';

/**
 * Производственный календарь РК: рабочие дни/часы между датами + годовая норма.
 *
 * Нерабочие даты = выходные (сб/вс) + праздники и переносы из utils/workingTime.ts
 * (HOLIDAYS_2026/2027 — один набор на весь сайт). До 02.12.2026 здесь была своя копия только
 * на 2026 год, а поля дат не давали выбрать 2027. Норма года считается тем же подсчётом:
 * 2026 и 2027 — по 247 рабочих дней (1 976 ч при 40 ч, 1 778,4 ч при 36 ч).
 * 7 января и 1-й день Курбан-айта — выходные дни без переноса (ТК ст. 84 п. 5), не праздники.
 * ⚠️ Rollover: новый год — добавить его наборы в workingTime.ts, в CALENDAR_YEARS и в HOLIDAY_LIST ниже.
 *
 * С 07.12.2026 под калькулятором — таблица по месяцам и список праздников с переносами по годам
 * (по запросам «производственный календарь 2027», «праздники 2027»). Таблица считается тем же
 * countDays, список праздников сверяется с NON_WORKING_DAYS скриптом в CHANGELOG [2026-12-07].
 */
const HOURS_PER_DAY = { '5x40': 8, '5x36': 7.2 } as const;

type WorkMode = keyof typeof HOURS_PER_DAY;

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Считает рабочие/календарные/нерабочие дни в диапазоне [from, to] включительно. */
function countDays(from: Date, to: Date) {
  let calendar = 0, working = 0, weekend = 0, holiday = 0;
  const cur = new Date(from);
  while (cur <= to) {
    calendar++;
    const dow = cur.getDay(); // 0=вс, 6=сб
    const isHoliday = isNonWorkingHolidayIso(iso(cur));
    const isWeekend = dow === 0 || dow === 6;
    if (isHoliday) holiday++;
    else if (isWeekend) weekend++;
    else working++;
    cur.setDate(cur.getDate() + 1);
  }
  return { calendar, working, weekend, holiday };
}

const FIRST_YEAR = CALENDAR_YEARS[0];
const LAST_YEAR = CALENDAR_YEARS[CALENDAR_YEARS.length - 1];
// Год по умолчанию — бюджетный (в main до выкладки rollover — последний заданный, 2027).
const DEFAULT_YEAR = Math.min(Math.max(BUDGET_YEAR, FIRST_YEAR), LAST_YEAR);

type HolidayKey = 'newYear' | 'christmas' | 'womensDay' | 'constitutionDay' | 'nauryz' | 'unityDay'
  | 'defenderDay' | 'victoryDay' | 'kurbanAit' | 'capitalDay' | 'republicDay' | 'independenceDay';

/** Праздники и выходные дни (7 января, Курбан-айт) по годам; movedTo — куда перенесён выходной,
 *  если праздник выпал на субботу/воскресенье (ст. 5 Закона «О праздниках»). Должны давать
 *  ровно NON_WORKING_DAYS из workingTime.ts. */
const HOLIDAY_LIST: Record<number, { date: string; key: HolidayKey; movedTo?: string; dayOff?: boolean; firstTime?: boolean }[]> = {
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
    { date: '2027-07-06', key: 'capitalDay' },
    { date: '2027-10-25', key: 'republicDay' },
    { date: '2027-12-16', key: 'independenceDay' },
  ],
};

// Названия месяцев и дней недели — массивами, без Intl: пререндер и гидратация дают один текст.
const MONTH_NAMES = {
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  kk: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'],
};
const MONTH_GENITIVE = {
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
};
const WEEKDAYS = {
  ru: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
  kk: ['жс', 'дс', 'сс', 'ср', 'бс', 'жм', 'сб'],
};

/** Таблица года по месяцам: календарные, рабочие, нерабочие дни. */
function monthRows(year: number) {
  return Array.from({ length: 12 }, (_, m) => {
    const c = countDays(new Date(year, m, 1), new Date(year, m + 1, 0));
    return { month: m, calendar: c.calendar, working: c.working, off: c.weekend + c.holiday };
  });
}

export default function ProductionCalendarCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [startDate, setStartDate] = useState(`${DEFAULT_YEAR}-01-01`);
  const [endDate, setEndDate] = useState(`${DEFAULT_YEAR}-12-31`);
  const [mode, setMode] = useState<WorkMode>('5x40');
  const nf = (n: number) => n.toLocaleString('ru-KZ');
  const [tableYear, setTableYear] = useState<number>(DEFAULT_YEAR);
  const lang = i18n.language === 'kk' ? 'kk' : 'ru';
  const rows = useMemo(() => monthRows(tableYear), [tableYear]);
  const total = rows.reduce((a, r) => ({ calendar: a.calendar + r.calendar, working: a.working + r.working, off: a.off + r.off }),
    { calendar: 0, working: 0, off: 0 });
  const h40 = (d: number) => nf(d * 8);
  const h36 = (d: number) => nf(Math.round(d * 7.2 * 10) / 10);
  const fmtDay = (isoDate: string) => {
    const d = parseIsoDate(isoDate)!;
    return `${d.getDate()} ${MONTH_GENITIVE[lang][d.getMonth()]}, ${WEEKDAYS[lang][d.getDay()]}`;
  };

  // Результаты считаются СИНХРОННО (useMemo ниже), а не через
  // useState(нули) + useEffect: пререндер сохраняет страницу уже с числами, и
  // если первый клиентский рендер отдаёт нули — React валит гидратацию (#418/#425).
  const EMPTY_RESULTS = { calendar: 0, working: 0, weekend: 0, holiday: 0, hours: 0 };

  const results = useMemo(() => {
    // parseIsoDate — локальная полночь; new Date('YYYY-MM-DD') — полночь UTC, западнее Гринвича день сдвигался
    const from = parseIsoDate(startDate);
    const to = parseIsoDate(endDate);
    if (!from || !to || from > to || from.getFullYear() < FIRST_YEAR || to.getFullYear() > LAST_YEAR) {
      return EMPTY_RESULTS;
    }
    const c = countDays(from, to);
    return { ...c, hours: Math.round(c.working * HOURS_PER_DAY[mode] * 10) / 10 };
  },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [startDate, endDate, mode]);


  const generateExportData = () => {
    if (results.calendar <= 0) return '';
    return `${t('production-calendar.parameters')}:
- ${t('production-calendar.startLabel')}: ${startDate}
- ${t('production-calendar.endLabel')}: ${endDate}
- ${t('production-calendar.modeLabel')}: ${t(`production-calendar.mode_${mode}`)}

${t('production-calendar.results')}:
- ${t('production-calendar.working')}: ${nf(results.working)}
- ${t('production-calendar.hours')}: ${nf(results.hours)}
- ${t('production-calendar.weekend')}: ${nf(results.weekend)}
- ${t('production-calendar.holiday')}: ${nf(results.holiday)}`;
  };

  // Норма года, в котором начинается период
  const normYear = Math.min(Math.max(parseIsoDate(startDate)?.getFullYear() ?? DEFAULT_YEAR, FIRST_YEAR), LAST_YEAR);
  const normDays = countDays(new Date(normYear, 0, 1), new Date(normYear, 11, 31)).working;
  const yearNorm = { days: normDays, hours: Math.round(normDays * HOURS_PER_DAY[mode] * 10) / 10 };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-lg flex items-center justify-center">
            <CalendarDays className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('production-calendar.heading', { year: LAST_YEAR, prev: LAST_YEAR - 1 })}</h1>
            <p className="text-gray-600">{t('production-calendar.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="production-calendar" />
      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('production-calendar.parameters')}</h2>
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('production-calendar.startLabel')}</label>
                <input
                  type="date"
                  value={startDate}
                  min={`${FIRST_YEAR}-01-01`}
                  max={`${LAST_YEAR}-12-31`}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('production-calendar.endLabel')}</label>
                <input
                  type="date"
                  value={endDate}
                  min={`${FIRST_YEAR}-01-01`}
                  max={`${LAST_YEAR}-12-31`}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('production-calendar.modeLabel')}</label>
              <div className="grid grid-cols-1 gap-2">
                {(['5x40', '5x36'] as WorkMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`px-4 py-2.5 rounded-lg border text-sm font-medium text-left transition-colors ${
                      mode === m ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t(`production-calendar.mode_${m}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <p className="text-blue-800 text-sm">
                  {t('production-calendar.yearNorm', { year: normYear, days: yearNorm.days, hours: nf(yearNorm.hours) })}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('production-calendar.results')}</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center py-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg px-4">
              <div>
                <span className="text-lg font-semibold text-gray-900">{t('production-calendar.working')}</span>
                <span className="block text-xs text-gray-500">{t('production-calendar.hours')}: {nf(results.hours)}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Calculator className="w-5 h-5 text-blue-600" />
                <span className="text-2xl font-bold text-blue-700">{nf(results.working)}</span>
              </div>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{t('production-calendar.calendar')}</span>
              <span className="font-semibold text-gray-900">{nf(results.calendar)}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{t('production-calendar.weekend')}</span>
              <span className="font-semibold text-gray-900">{nf(results.weekend)}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{t('production-calendar.holiday')}</span>
              <span className="font-semibold text-gray-900">{nf(results.holiday)}</span>
            </div>

            <div className="mt-2 rounded-lg bg-gray-50 p-3 text-xs text-gray-500">
              {t('production-calendar.holidaysNote')}
            </div>
          </div>
        </div>
      </div>

      {results.calendar > 0 && (
        <div className="mt-8">
          <SharePrintButtons
            title={t('production-calendar.exportTitle')}
            description={t('production-calendar.exportDescription', { year: normYear })}
            results={generateExportData()}
            disabled={!generateExportData()}
          />
        </div>
      )}

      {results.calendar > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('production-calendar.export.title', { year: normYear }),
              subtitle: `${nf(results.working)} ${t('production-calendar.export.daysLabel')}`,
              sections: [
                {
                  title: t('production-calendar.export.results'),
                  data: [
                    { label: t('production-calendar.startLabel'), value: startDate },
                    { label: t('production-calendar.endLabel'), value: endDate },
                    { label: t('production-calendar.working'), value: nf(results.working) },
                    { label: t('production-calendar.hours'), value: nf(results.hours) },
                    { label: t('production-calendar.weekend'), value: nf(results.weekend) },
                    { label: t('production-calendar.holiday'), value: nf(results.holiday) },
                  ],
                },
              ],
              footer: t('production-calendar.export.footer', { year: normYear }),
            }}
            filename="production-calendar"
          />
        </div>
      )}


      <section className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-xl font-semibold text-gray-900">{t('production-calendar.monthTableTitle', { year: tableYear })}</h2>
          <div className="flex gap-2" role="group" aria-label={t('production-calendar.yearPick')}>
            {CALENDAR_YEARS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setTableYear(y)}
                aria-pressed={tableYear === y}
                className={`min-h-[44px] px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                  tableYear === y ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs sm:text-sm text-gray-600 align-bottom">
                <th className="py-2 pr-2 sm:pr-3 font-medium">{t('production-calendar.colMonth')}</th>
                <th className="py-2 px-1 sm:px-2 font-medium text-right">{t('production-calendar.colCalendar')}</th>
                <th className="py-2 px-1 sm:px-2 font-medium text-right">{t('production-calendar.colWorking')}</th>
                <th className="py-2 px-1 sm:px-2 font-medium text-right">{t('production-calendar.colOff')}</th>
                <th className="py-2 px-1 sm:px-2 font-medium text-right">{t('production-calendar.colHours40')}</th>
                <th className="hidden sm:table-cell py-2 pl-1 sm:pl-2 font-medium text-right">{t('production-calendar.colHours36')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.month} className="border-b border-gray-100">
                  <td className="py-2 pr-2 sm:pr-3 text-gray-900">{MONTH_NAMES[lang][r.month]}</td>
                  <td className="py-2 px-1 sm:px-2 text-right text-gray-600">{r.calendar}</td>
                  <td className="py-2 px-1 sm:px-2 text-right font-semibold text-gray-900">{r.working}</td>
                  <td className="py-2 px-1 sm:px-2 text-right text-gray-600">{r.off}</td>
                  <td className="py-2 px-1 sm:px-2 text-right text-gray-900">{h40(r.working)}</td>
                  <td className="hidden sm:table-cell py-2 pl-1 sm:pl-2 text-right text-gray-900">{h36(r.working)}</td>
                </tr>
              ))}
              <tr className="font-semibold text-gray-900">
                <td className="py-2 pr-3">{t('production-calendar.totalYear')}</td>
                <td className="py-2 px-1 sm:px-2 text-right">{total.calendar}</td>
                <td className="py-2 px-1 sm:px-2 text-right">{total.working}</td>
                <td className="py-2 px-1 sm:px-2 text-right">{total.off}</td>
                <td className="py-2 px-1 sm:px-2 text-right">{h40(total.working)}</td>
                <td className="hidden sm:table-cell py-2 pl-1 sm:pl-2 text-right">{h36(total.working)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2 className="text-xl font-semibold text-gray-900 mt-8 mb-4">{t('production-calendar.holidaysTitle', { year: tableYear })}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs sm:text-sm text-gray-600 align-bottom">
                <th className="py-2 pr-2 sm:pr-3 font-medium">{t('production-calendar.colDate')}</th>
                <th className="py-2 px-1 sm:px-2 font-medium">{t('production-calendar.colHoliday')}</th>
              </tr>
            </thead>
            <tbody>
              {(HOLIDAY_LIST[tableYear] || []).map((h) => {
                const dow = parseIsoDate(h.date)!.getDay();
                const onWeekend = dow === 0 || dow === 6;
                let note = '';
                if (h.movedTo) note = t('production-calendar.restMoved', { date: fmtDay(h.movedTo) });
                else if (h.dayOff && onWeekend) note = t('production-calendar.restNoTransfer');
                return (
                  <tr key={h.date} className="border-b border-gray-100 align-top">
                    <td className="py-2 pr-2 sm:pr-3 whitespace-nowrap text-gray-900">{fmtDay(h.date)}</td>
                    <td className="py-2 px-1 sm:px-2 text-gray-900">
                      {t(`production-calendar.hol.${h.key}`)}
                      {h.dayOff && <span className="text-gray-500"> — {t('production-calendar.dayOffMark')}</span>}
                      {h.firstTime && ' '}
                      {h.firstTime && <span className="rounded bg-green-50 px-1.5 py-0.5 text-xs text-green-700">{t('production-calendar.firstTime')}</span>}
                      {note && <span className="block text-xs text-gray-500 mt-0.5">{note}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          {tableYear === 2026 ? t('production-calendar.note2026') : t('production-calendar.noteWeekendRule')}
        </p>
        {tableYear === 2027 && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {t('production-calendar.draft2027')}
          </div>
        )}
      </section>

      <NextSteps calculatorId="production-calendar" />

      <CalculatorExamples calculatorId="production-calendar" />
      <MethodologySection calculatorId="production-calendar" />
      <FAQSection
        items={[
          { question: t('production-calendar.faq.q1'), answer: t('production-calendar.faq.a1') },
          { question: t('production-calendar.faq.q2'), answer: t('production-calendar.faq.a2') },
          { question: t('production-calendar.faq.q3'), answer: t('production-calendar.faq.a3') },
          { question: t('production-calendar.faq.q4'), answer: t('production-calendar.faq.a4') },
          { question: t('production-calendar.faq.q5'), answer: t('production-calendar.faq.a5') },
        ]}
        sources={[
          { title: i18n.language === 'kk' ? 'Жұмыс уақытының балансы — egov.kz' : 'Баланс рабочего времени — egov.kz', url: 'https://egov.kz/cms/ru/articles/calendar_2026' },
          { title: i18n.language === 'kk' ? 'ҚР Еңбек кодексі (мереке күндері)' : 'Трудовой кодекс РК (праздничные дни)', url: 'https://adilet.zan.kz/rus/docs/K1500000414' },
        ]}
      />

      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <EmbedWidget calculatorId="production-calendar" calculatorTitle={t('production-calendar.heading', { year: LAST_YEAR, prev: LAST_YEAR - 1 })} />
      <LastUpdated calculatorId="production-calendar" />
    </div>
  );
}
