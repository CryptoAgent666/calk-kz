import { useState, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Plus, X } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { EmbedWidget } from '../ui/EmbedWidget';
import { QuickAnswer } from '../ui/QuickAnswer';
import { PageGuide } from '../ui/PageGuide';
import { getSources } from '../../data/calculatorSources';
import { timeConverterGuide } from '../../data/guides/time-converter';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { sumTimes, type TimeRow } from '../../utils/timeSum';

type Mode = 'units' | 'hm' | 'sum' | 'interval' | 'ampm';

// Секунд в единице. Месяц и год — средние по григорианскому календарю:
// год 365,2425 сут. (97 високосных за 400 лет), месяц = год / 12 ≈ 30,44 сут.
const UNIT_SECONDS = {
  second: 1,
  minute: 60,
  hour: 3600,
  day: 86400,
  week: 604800,
  month: 2629746,
  year: 31556952,
} as const;
type Unit = keyof typeof UNIT_SECONDS;
const UNITS = Object.keys(UNIT_SECONDS) as Unit[];

const fmt = (x: number): string => {
  if (x === 0) return '0';
  return Math.abs(x) >= 1
    ? x.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 4 })
    : x.toLocaleString(NUMBER_LOCALE, { maximumSignificantDigits: 4 });
};

const parseNum = (s: string): number => parseFloat(s.replace(',', '.'));

// Готовые ответы на частые запросы («100 сағат неше күн», «168 часов в днях», «440 минут в часах»).
// Месяц и год в строках с месяцами — средние, как в конвертере; «год = 365 дней» — обычный календарный.
const POPULAR: Record<'ru' | 'kk', [string, string][]> = {
  ru: [
    ['1 сутки', '24 часа = 1 440 минут = 86 400 секунд'],
    ['1 неделя', '7 дней = 168 часов = 10 080 минут'],
    ['Обычный год', '365 дней = 8 760 часов (високосный — 366 дней, 8 784 часа)'],
    ['168 часов', '7 дней'],
    ['100 часов', '4 дня 4 часа'],
    ['82 часа', '3 дня 10 часов'],
    ['72 часа', '3 дня'],
    ['48 часов', '2 дня'],
    ['730 часов', '30 дней 10 часов'],
    ['14 000 часов', '583 дня 8 часов (≈ 1,6 года)'],
    ['30 000 часов', '1 250 дней (≈ 3,4 года)'],
    ['440 минут', '7 часов 20 минут'],
    ['365 минут', '6 часов 5 минут'],
    ['168 минут', '2 часа 48 минут'],
    ['800 минут', '13 часов 20 минут'],
    ['48 000 минут', '800 часов = 33 дня 8 часов'],
    ['60 месяцев', '5 лет'],
    ['180 суток', '≈ 5,9 месяца'],
  ],
  kk: [
    ['1 тәулік', '24 сағат = 1 440 минут = 86 400 секунд'],
    ['1 сағат', '60 минут = 3 600 секунд'],
    ['Жарты сағат', '30 минут'],
    ['1 апта', '7 тәулік = 168 сағат'],
    ['2 апта', '14 тәулік = 336 сағат'],
    ['Қарапайым жыл', '365 күн = 8 760 сағат = 31 536 000 секунд (кібісе жыл — 366 күн)'],
    ['365 күн', '1 жыл (кібісе емес) = 52 апта 1 күн'],
    ['100 сағат', '4 тәулік 4 сағат'],
    ['26 сағат', '1 тәулік 2 сағат'],
    ['72 сағат', '3 тәулік'],
    ['48 сағат', '2 тәулік'],
    ['120 сағат', '5 тәулік'],
    ['3 тәулік', '72 сағат = 4 320 минут'],
    ['60 ай', '5 жыл'],
    ['15 жыл', '180 ай'],
    ['18 жыл', '216 ай'],
    ['7 жыл', '84 ай'],
    ['180 тәулік', '≈ 5,9 ай'],
  ],
};

const toMinutes = (hhmm: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
};

const pad = (n: number) => String(n).padStart(2, '0');

export default function TimeConverter() {
  const { t, i18n } = useTranslation('calculators');
  const [mode, setMode] = useState<Mode>('units');

  const [value, setValue] = useState<string>('45');
  const [unit, setUnit] = useState<Unit>('day');

  const [hmHours, setHmHours] = useState<string>('1');
  const [hmMinutes, setHmMinutes] = useState<string>('20');

  const [rows, setRows] = useState<TimeRow[]>([
    { id: 1, sign: 1, hours: '7', minutes: '45' },
    { id: 2, sign: 1, hours: '8', minutes: '20' },
  ]);
  const nextRowId = useRef(3);

  const [start, setStart] = useState<string>('08:00');
  const [end, setEnd] = useState<string>('18:00');
  const [breakMin, setBreakMin] = useState<string>('60');

  const [time24, setTime24] = useState<string>('23:00');

  const abbr = {
    d: t('time-converter.abbr.d'),
    h: t('time-converter.abbr.h'),
    m: t('time-converter.abbr.m'),
    s: t('time-converter.abbr.s'),
  };

  // «666 дн. 16 ч», «1 ч 40 мин» — только точные единицы (без месяцев и лет).
  const breakdown = (totalSeconds: number): string => {
    let rest = Math.round(Math.abs(totalSeconds));
    const d = Math.floor(rest / 86400); rest -= d * 86400;
    const h = Math.floor(rest / 3600); rest -= h * 3600;
    const m = Math.floor(rest / 60); rest -= m * 60;
    const out: string[] = [];
    if (d) out.push(`${d.toLocaleString(NUMBER_LOCALE)} ${abbr.d}`);
    if (h) out.push(`${h} ${abbr.h}`);
    if (m) out.push(`${m} ${abbr.m}`);
    if (rest) out.push(`${rest} ${abbr.s}`);
    return out.join(' ') || `0 ${abbr.s}`;
  };

  const unitsResult = useMemo(() => {
    const n = parseNum(value);
    if (!Number.isFinite(n) || n < 0) return null;
    const seconds = n * UNIT_SECONDS[unit];
    return { seconds, rows: UNITS.map(u => ({ unit: u, value: seconds / UNIT_SECONDS[u] })) };
  }, [value, unit]);

  const hmResult = useMemo(() => {
    const h = parseNum(hmHours || '0');
    const m = parseNum(hmMinutes || '0');
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0) return null;
    const minutes = h * 60 + m;
    return { minutes, hours: minutes / 60, seconds: minutes * 60 };
  }, [hmHours, hmMinutes]);

  const sumResult = useMemo(() => {
    const seconds = sumTimes(rows);
    return seconds === null ? null : { seconds, abs: Math.abs(seconds), sign: seconds < 0 ? '−' : '' };
  }, [rows]);

  const updateRow = (id: number, patch: Partial<Omit<TimeRow, 'id'>>) =>
    setRows(rs => rs.map(row => (row.id === id ? { ...row, ...patch } : row)));
  const newRow = (): TimeRow => ({ id: nextRowId.current++, sign: 1, hours: '', minutes: '' });
  const addRow = () => { const row = newRow(); setRows(rs => [...rs, row]); };
  const removeRow = (id: number) => setRows(rs => rs.filter(row => row.id !== id));
  const clearRows = () => { const fresh = [newRow(), newRow()]; setRows(fresh); };

  // «40 ч 15 мин» — часы не переводим в дни: для табеля нужна сумма в часах.
  const hoursText = (totalSeconds: number): string => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const sec = totalSeconds % 60;
    // Нулевые части опускаем («35 мин», а не «0 ч 35 мин»); ноль целиком — «0 ч 0 мин».
    const out: string[] = [];
    if (h || !totalSeconds) out.push(`${h.toLocaleString(NUMBER_LOCALE)} ${abbr.h}`);
    if (h || m || !totalSeconds) out.push(`${m} ${abbr.m}`);
    if (sec) out.push(`${sec} ${abbr.s}`);
    return out.join(' ');
  };

  const intervalResult = useMemo(() => {
    const s = toMinutes(start);
    const e = toMinutes(end);
    if (s === null || e === null) return null;
    // Конец раньше начала — через полночь; конец = начало — суточная смена 24 ч (было 0 ч).
    const overnight = e <= s;
    const gross = (overnight ? e + 1440 : e) - s;
    const br = Math.max(0, Math.round(parseNum(breakMin || '0') || 0));
    const net = Math.max(0, gross - br);
    return { gross, net, overnight, hasBreak: br > 0 };
  }, [start, end, breakMin]);

  const ampmResult = useMemo(() => {
    const total = toMinutes(time24);
    if (total === null) return null;
    const h = Math.floor(total / 60);
    const m = total % 60;
    return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
  }, [time24]);

  const hm = (minutes: number) => `${Math.floor(minutes / 60)} ${abbr.h} ${pad(minutes % 60)} ${abbr.m}`;

  const modes: Mode[] = ['units', 'hm', 'sum', 'interval', 'ampm'];
  const inputClass = 'w-full px-3 py-2 border border-gray-300 rounded-lg';

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-blue-600 rounded-lg flex items-center justify-center">
          <Clock className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('time-converter.title')}</h1>
          <p className="text-gray-600">{t('time-converter.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="time-converter" />

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          {modes.map(m => (
            <button key={m} onClick={() => setMode(m)}
              className={`p-3 rounded-lg border text-sm last:col-span-2 md:last:col-span-1 ${mode === m ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`}>
              {t(`time-converter.modes.${m}`)}
            </button>
          ))}
        </div>

        {mode === 'units' && (
          <div className="space-y-4">
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="time-converter-f1" className="block text-sm font-medium text-gray-700 mb-2">{t('time-converter.value')}</label>
                <input id="time-converter-f1" type="number" min="0" step="any" value={value} onChange={e => setValue(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="time-converter-f2" className="block text-sm font-medium text-gray-700 mb-2">{t('time-converter.unit')}</label>
                <select id="time-converter-f2" value={unit} onChange={e => setUnit(e.target.value as Unit)} className={inputClass}>
                  {UNITS.map(u => <option key={u} value={u}>{t(`time-converter.units.${u}`)}</option>)}
                </select>
              </div>
            </div>
            {unitsResult && (
              <>
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="text-sm text-gray-600 mb-1">{t('time-converter.breakdown')}</div>
                  <div className="text-2xl font-bold text-blue-700">{breakdown(unitsResult.seconds)}</div>
                </div>
                <div className="divide-y divide-gray-100 border border-gray-100 rounded-lg">
                  {unitsResult.rows.map(r => (
                    <div key={r.unit} className={`flex justify-between px-4 py-2 ${r.unit === unit ? 'bg-blue-50 font-semibold' : ''}`}>
                      <span className="text-gray-700">{t(`time-converter.units.${r.unit}`)}</span>
                      <span className="font-mono text-gray-900">{fmt(r.value)}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-500">{t('time-converter.avgNote')}</p>
              </>
            )}
          </div>
        )}

        {mode === 'hm' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="time-converter-f3" className="block text-sm font-medium text-gray-700 mb-2">{t('time-converter.hm.hours')}</label>
                <input id="time-converter-f3" type="number" min="0" step="any" value={hmHours} onChange={e => setHmHours(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="time-converter-f4" className="block text-sm font-medium text-gray-700 mb-2">{t('time-converter.hm.minutes')}</label>
                <input id="time-converter-f4" type="number" min="0" step="any" value={hmMinutes} onChange={e => setHmMinutes(e.target.value)} className={inputClass} />
              </div>
            </div>
            {hmResult && (
              <div className="grid md:grid-cols-3 gap-3">
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="text-sm text-gray-600">{t('time-converter.hm.totalMinutes')}</div>
                  <div className="text-2xl font-bold text-blue-700">{fmt(hmResult.minutes)} {abbr.m}</div>
                </div>
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="text-sm text-gray-600">{t('time-converter.hm.decimalHours')}</div>
                  <div className="text-2xl font-bold text-blue-700">{fmt(hmResult.hours)} {abbr.h}</div>
                </div>
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="text-sm text-gray-600">{t('time-converter.hm.totalSeconds')}</div>
                  <div className="text-2xl font-bold text-blue-700">{fmt(hmResult.seconds)} {abbr.s}</div>
                </div>
              </div>
            )}
            <p className="text-xs text-gray-500">{t('time-converter.hm.tip')}</p>
          </div>
        )}

        {mode === 'sum' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="grid grid-cols-[3.5rem_1fr_1fr_2.5rem] gap-2 text-sm font-medium text-gray-700" aria-hidden="true">
                <span />
                <span>{t('time-converter.hm.hours')}</span>
                <span>{t('time-converter.hm.minutes')}</span>
                <span />
              </div>
              {rows.map((row, i) => (
                <div key={row.id} className="grid grid-cols-[3.5rem_1fr_1fr_2.5rem] gap-2 items-center">
                  <select value={row.sign} onChange={e => updateRow(row.id, { sign: e.target.value === '-1' ? -1 : 1 })}
                    aria-label={`${t('time-converter.sum.sign')}, ${i + 1}`} className="w-full px-2 py-2 border border-gray-300 rounded-lg">
                    <option value={1}>+</option>
                    <option value={-1}>−</option>
                  </select>
                  <input type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={row.hours}
                    onChange={e => updateRow(row.id, { hours: e.target.value })}
                    aria-label={`${t('time-converter.hm.hours')}, ${i + 1}`} className={inputClass} />
                  <input type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={row.minutes}
                    onChange={e => updateRow(row.id, { minutes: e.target.value })}
                    aria-label={`${t('time-converter.hm.minutes')}, ${i + 1}`} className={inputClass} />
                  {rows.length > 1 && (
                    <button type="button" onClick={() => removeRow(row.id)} aria-label={`${t('time-converter.sum.remove')} ${i + 1}`}
                      className="h-10 w-10 flex items-center justify-center rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50">
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={addRow}
                className="flex-1 p-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-2">
                <Plus className="w-4 h-4" aria-hidden="true" /> {t('time-converter.sum.add')}
              </button>
              <button type="button" onClick={clearRows} className="px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                {t('time-converter.sum.clear')}
              </button>
            </div>
            {sumResult && (
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200 space-y-1" aria-live="polite">
                <div className="text-sm text-gray-600">{t('time-converter.sum.result')}</div>
                <div className="text-2xl font-bold text-blue-700">{sumResult.sign}{hoursText(sumResult.abs)}</div>
                <div className="text-sm text-gray-700">
                  {sumResult.sign}{fmt(sumResult.abs / 60)} {abbr.m} = {sumResult.sign}{fmt(sumResult.abs / 3600)} {abbr.h}
                </div>
                {sumResult.abs >= 86400 && (
                  <div className="text-sm text-gray-700">{t('time-converter.breakdown')}: {sumResult.sign}{breakdown(sumResult.abs)}</div>
                )}
                {sumResult.seconds < 0 && (
                  <div className="text-sm text-blue-700">{t('time-converter.sum.negative')}</div>
                )}
              </div>
            )}
            <p className="text-xs text-gray-500">{t('time-converter.sum.tip')}</p>
          </div>
        )}

        {mode === 'interval' && (
          <div className="space-y-4">
            <div className="grid md:grid-cols-3 gap-3">
              <div>
                <label htmlFor="time-converter-f5" className="block text-sm font-medium text-gray-700 mb-2">{t('time-converter.interval.start')}</label>
                <input id="time-converter-f5" type="time" value={start} onChange={e => setStart(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="time-converter-f6" className="block text-sm font-medium text-gray-700 mb-2">{t('time-converter.interval.end')}</label>
                <input id="time-converter-f6" type="time" value={end} onChange={e => setEnd(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="time-converter-f7" className="block text-sm font-medium text-gray-700 mb-2">{t('time-converter.interval.break')}</label>
                <input id="time-converter-f7" type="number" min="0" step="5" value={breakMin} onChange={e => setBreakMin(e.target.value)} className={inputClass} />
              </div>
            </div>
            {intervalResult && (
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200 space-y-1">
                <div className="text-sm text-gray-600">{t('time-converter.interval.net')}</div>
                <div className="text-2xl font-bold text-blue-700">
                  {hm(intervalResult.net)} <span className="text-base font-normal text-gray-600">
                    ({fmt(intervalResult.net)} {abbr.m} = {fmt(intervalResult.net / 60)} {abbr.h})
                  </span>
                </div>
                {intervalResult.hasBreak && (
                  <div className="text-sm text-gray-600">{t('time-converter.interval.gross')}: {hm(intervalResult.gross)}</div>
                )}
                {intervalResult.overnight && (
                  <div className="text-sm text-blue-700">{t('time-converter.interval.overnight')}</div>
                )}
              </div>
            )}
            <p className="text-xs text-gray-500">{t('time-converter.interval.tip')}</p>
          </div>
        )}

        {mode === 'ampm' && (
          <div className="space-y-4">
            <div className="grid md:grid-cols-2 gap-3 items-end">
              <div>
                <label htmlFor="time-converter-f8" className="block text-sm font-medium text-gray-700 mb-2">{t('time-converter.ampm.input')}</label>
                <input id="time-converter-f8" type="time" value={time24} onChange={e => setTime24(e.target.value)} className={inputClass} />
              </div>
              <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                <div className="text-sm text-gray-600">{t('time-converter.ampm.result')}</div>
                <div className="text-2xl font-bold text-blue-700">{ampmResult ?? '—'}</div>
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">{t('time-converter.ampm.table')}</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-1 text-sm font-mono">
                {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap(h => [
                  <div key={`am${h}`} className="text-gray-700">{h} AM = {pad(h % 12)}:00</div>,
                  <div key={`pm${h}`} className="text-gray-700">{h} PM = {pad((h % 12) + 12)}:00</div>,
                ])}
              </div>
            </div>
            <p className="text-xs text-gray-500">{t('time-converter.ampm.note')}</p>
          </div>
        )}
      </div>

      <div className="mt-6 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">{t('time-converter.reference.title')}</h2>
        <ul className="space-y-1 text-sm text-gray-700 list-disc pl-5">
          <li>{t('time-converter.reference.r1')}</li>
          <li>{t('time-converter.reference.r2')}</li>
          <li>{t('time-converter.reference.r3')}</li>
          <li>{t('time-converter.reference.r4')}</li>
        </ul>
      </div>

      <section className="mt-6 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">{t('time-converter.popularTitle')}</h2>
        <table className="w-full text-sm tabular-nums">
          <tbody>
            {POPULAR[i18n.language === 'kk' ? 'kk' : 'ru'].map(([a, b]) => (
              <tr key={a} className="border-b border-gray-100 align-top">
                <td className="py-1.5 pr-3 font-medium text-gray-900 whitespace-nowrap">{a}</td>
                <td className="py-1.5 pl-3 text-gray-700">{b.startsWith('≈') ? b : `= ${b}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <PageGuide guide={timeConverterGuide} />

      <ExpertBlock />
      <FAQSection
        items={[
          { question: t('time-converter.faq.q1'), answer: t('time-converter.faq.a1') },
          { question: t('time-converter.faq.q2'), answer: t('time-converter.faq.a2') },
          { question: t('time-converter.faq.q6'), answer: t('time-converter.faq.a6') },
          { question: t('time-converter.faq.q3'), answer: t('time-converter.faq.a3') },
          { question: t('time-converter.faq.q4'), answer: t('time-converter.faq.a4') },
          { question: t('time-converter.faq.q5'), answer: t('time-converter.faq.a5') },
        ]}
        sources={getSources('time-converter')}
      />
      <EmbedWidget calculatorId="time-converter" calculatorTitle={t('time-converter.title')} />
      <LastUpdated calculatorId="time-converter" />
    </div>
  );
}
