import { useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FileDown, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { HOLIDAY_LIST, MONTH_NAMES, WEEKDAYS, dayLabel, monthWeeks, type CalendarDay, type DayKind } from '../../data/yearCalendar';
import { pluralize } from '../../utils/pluralize';
import { shareFileNative } from '../../utils/nativeFile';

/**
 * Календарь года по месяцам для производственного календаря (пятидневка): выходные, праздники, переносы,
 * рабочие субботы, под каждым месяцем — рабочие дни и часы. Кнопка собирает такой же PDF на страницу A4.
 * Нормы приходят из калькулятора — те же числа, что в таблице баланса.
 */
interface YearCalendarProps {
  year: number;
  years: readonly number[];
  onYear: (year: number) => void;
  months: { days: number; hours: number }[];
  total: { days: number; h40: number; h36: number };
}

const DAY_CLASS: Record<DayKind, string> = {
  work: 'text-gray-900',
  weekend: 'bg-red-50 text-red-700',
  holiday: 'bg-red-600 font-bold text-white',
  moved: 'bg-amber-200 font-bold text-amber-950',
  workSat: 'font-bold text-blue-800 ring-2 ring-inset ring-blue-600',
};
const LEGEND: DayKind[] = ['weekend', 'workSat', 'moved', 'holiday'];

export function YearCalendar({ year, years, onYear, months, total }: YearCalendarProps) {
  const { t, i18n } = useTranslation('calculators');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const lang = i18n.language === 'kk' ? 'kk' : 'ru';
  const weeks = useMemo(() => MONTH_NAMES.ru.map((_, m) => monthWeeks(year, m)), [year]);
  const nf = (n: number) => n.toLocaleString('ru-KZ');
  const weekdays = [...WEEKDAYS[lang].slice(1), WEEKDAYS[lang][0]];

  const monthSum = (m: number) => {
    const { days, hours } = months[m];
    return `${days}\u00a0${pluralize(lang, days, 'рабочий день', 'рабочих дня', lang === 'kk' ? 'жұмыс күні' : 'рабочих дней')} · ${nf(hours)}\u00a0${t('production-calendar.cal.h')}`;
  };
  const dayTitle = (d: CalendarDay): string | undefined => {
    if (d.kind === 'holiday') return t(`production-calendar.hol.${d.holiday}`);
    if (d.kind === 'moved') return t('production-calendar.cal.movedFor', { date: dayLabel(d.ref!, lang) });
    if (d.kind === 'workSat') return t('production-calendar.cal.workSatFor', { date: dayLabel(d.ref!, lang) });
    return undefined;
  };
  const legendText = (k: DayKind) => t(`production-calendar.cal.legend.${k}`);
  // В 2026 году рабочих суббот нет — не показываем пустую пометку
  const legend = LEGEND.filter((k) => weeks.some((month) => month.some((week) => week.some((d) => d?.kind === k))));

  const savePdf = async () => {
    setSaving(true);
    setFailed(false);
    try {
      const { buildYearCalendarPdf } = await import('../../utils/yearCalendarPdf');
      const doc = await buildYearCalendarPdf({
        title: t('production-calendar.cal.pdfTitle', { year }),
        norm: t('production-calendar.cal.pdfNorm', { days: total.days, h40: nf(total.h40), h36: nf(total.h36) }),
        weekdays,
        months: weeks.map((w, m) => ({ name: MONTH_NAMES[lang][m], weeks: w, sum: monthSum(m) })),
        legend: legend.map((k) => ({ kind: k, text: legendText(k) })),
        listTitle: t('production-calendar.holidaysTitle', { year }),
        list: (HOLIDAY_LIST[year] || []).map((h) => {
          const name = h.movedFrom ? t('production-calendar.cal.movedFor', { date: dayLabel(h.movedFrom, lang) }) : t(`production-calendar.hol.${h.key}`);
          const rest = h.movedTo ? `, ${t('production-calendar.cal.restOn', { date: dayLabel(h.movedTo, lang) })}` : '';
          return { date: dayLabel(h.date, lang, true), text: name + rest };
        }),
        footer: t('production-calendar.export.footer', { year }),
        url: `https://calk.kz${lang === 'kk' ? '/__kk' : ''}/calculator/production-calendar/`,
      });
      const name = `${t('production-calendar.cal.file')}-${year}.pdf`;
      // В приложении doc.save() молча не работает — отдаём файл через системное «Поделиться»
      const shared = Capacitor.isNativePlatform() && await shareFileNative(name, doc.output('datauristring').split(',')[1]);
      if (!shared) doc.save(name);
    } catch (error) {
      console.error('Calendar PDF error:', error);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mb-8 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-xl font-semibold text-gray-900">{t('production-calendar.cal.title', { year })}</h2>
        <div className="flex gap-2" role="group" aria-label={t('production-calendar.yearPick')}>
          {years.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => onYear(y)}
              aria-pressed={year === y}
              className={`min-h-[44px] px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                year === y ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 print:hidden">
        <button
          type="button"
          onClick={savePdf}
          disabled={saving}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 sm:w-auto sm:px-5 sm:text-base"
        >
          {saving ? <Loader2 className="h-5 w-5 flex-shrink-0 animate-spin" /> : <FileDown className="h-5 w-5 flex-shrink-0" />}
          <span>{t('production-calendar.cal.download', { year })}</span>
        </button>
        {failed && <p role="alert" className="mt-2 text-sm text-red-700">{t('production-calendar.cal.failed')}</p>}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 mb-4 text-xs sm:text-sm text-gray-700">
        {legend.map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`inline-block h-4 w-4 flex-shrink-0 rounded ${DAY_CLASS[k]}`} />
            <span>{legendText(k)}</span>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-5 sm:gap-x-6">
        {weeks.map((month, m) => (
          <div key={m} className="break-inside-avoid">
            <table className="w-full table-fixed border-separate border-spacing-px text-center text-xs sm:text-sm tabular-nums">
              <caption className="pb-1 text-left text-sm sm:text-base font-semibold text-gray-900">{MONTH_NAMES[lang][m]}</caption>
              <thead>
                <tr>
                  {weekdays.map((w) => <th key={w} scope="col" className="pb-0.5 text-[11px] font-normal text-gray-500">{w}</th>)}
                </tr>
              </thead>
              <tbody>
                {month.map((week, i) => (
                  <tr key={i}>
                    {week.map((d, j) => (d
                      ? <td key={j} title={dayTitle(d)} className={`h-6 sm:h-7 rounded p-0 ${DAY_CLASS[d.kind]}`}>{d.day}</td>
                      : <td key={j} className="p-0" />))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[11px] sm:text-xs text-gray-600">{monthSum(m)}</p>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs text-gray-500">{t('production-calendar.cal.note')}</p>
    </section>
  );
}
