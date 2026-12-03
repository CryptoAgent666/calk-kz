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
 * ⚠️ Rollover: новый год — добавить его наборы в workingTime.ts и в CALENDAR_YEARS.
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
const DEFAULT_YEAR = Math.min(Math.max(BUDGET_YEAR, FIRST_YEAR), LAST_YEAR);

export default function ProductionCalendarCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [startDate, setStartDate] = useState(`${DEFAULT_YEAR}-01-01`);
  const [endDate, setEndDate] = useState(`${DEFAULT_YEAR}-12-31`);
  const [mode, setMode] = useState<WorkMode>('5x40');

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

  const nf = (n: number) => n.toLocaleString('ru-KZ');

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
            <h1 className="text-2xl font-bold text-gray-900">{t('production-calendar.heading', { year: DEFAULT_YEAR })}</h1>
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
      <EmbedWidget calculatorId="production-calendar" calculatorTitle={t('production-calendar.heading')} />
      <LastUpdated calculatorId="production-calendar" />
    </div>
  );
}
