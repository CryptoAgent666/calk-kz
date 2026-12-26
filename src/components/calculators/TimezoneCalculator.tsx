import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Clock, Plus, X } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { PageGuide } from '../ui/PageGuide';
import { timezoneGuide } from '../../data/guides/timezone';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { useMounted } from '../../hooks/useMounted';
import { formatDayMonth, toUiLang, type UiLang } from '../../utils/localeFormat';
import { offsetMinutes, wallClock, zonedToInstant } from '../../utils/zonedTime';

interface TimezoneInfo {
  id: string;
  name: string;
  nameKk?: string; // если казахское название отличается
  tz: string; // IANA
  emoji: string;
}

// Казахстан считаем по поясу Ташкента (UTC+5 без перевода часов): на телефонах с базой
// старше 2024a 'Asia/Almaty' — ещё UTC+6, и время в Алматы и Астане уходило бы на час вперёд.
const KZ_TZ = 'Asia/Tashkent';

const TIMEZONES: TimezoneInfo[] = [
  { id: 'almaty', name: 'Алматы', tz: KZ_TZ, emoji: '🇰🇿' },
  { id: 'astana', name: 'Астана', tz: KZ_TZ, emoji: '🇰🇿' },
  { id: 'atyrau', name: 'Атырау', tz: KZ_TZ, emoji: '🇰🇿' },
  { id: 'moscow', name: 'Москва', nameKk: 'Мәскеу', tz: 'Europe/Moscow', emoji: '🇷🇺' },
  { id: 'bishkek', name: 'Бишкек', nameKk: 'Бішкек', tz: 'Asia/Bishkek', emoji: '🇰🇬' },
  { id: 'tashkent', name: 'Ташкент', tz: 'Asia/Tashkent', emoji: '🇺🇿' },
  { id: 'beijing', name: 'Пекин', nameKk: 'Бейжің', tz: 'Asia/Shanghai', emoji: '🇨🇳' },
  { id: 'dubai', name: 'Дубай', tz: 'Asia/Dubai', emoji: '🇦🇪' },
  { id: 'istanbul', name: 'Стамбул', nameKk: 'Ыстамбұл', tz: 'Europe/Istanbul', emoji: '🇹🇷' },
  { id: 'london', name: 'Лондон', tz: 'Europe/London', emoji: '🇬🇧' },
  { id: 'paris', name: 'Париж', tz: 'Europe/Paris', emoji: '🇫🇷' },
  { id: 'newyork', name: 'Нью-Йорк', tz: 'America/New_York', emoji: '🇺🇸' },
  { id: 'losangeles', name: 'Лос-Анджелес', tz: 'America/Los_Angeles', emoji: '🇺🇸' },
  { id: 'tokyo', name: 'Токио', tz: 'Asia/Tokyo', emoji: '🇯🇵' },
  { id: 'sydney', name: 'Сидней', tz: 'Australia/Sydney', emoji: '🇦🇺' },
  { id: 'seoul', name: 'Сеул', tz: 'Asia/Seoul', emoji: '🇰🇷' },
  { id: 'singapore', name: 'Сингапур', tz: 'Asia/Singapore', emoji: '🇸🇬' },
  { id: 'delhi', name: 'Дели', tz: 'Asia/Kolkata', emoji: '🇮🇳' },
];

// «По какому времени» дано время: сначала то, что чаще спрашивают в поиске (МСК, UTC, ET).
// mark — обозначение пояса, как его пишут в анонсах.
const SOURCES: { id: string; ru: string; kk?: string; mark?: string; tz: string }[] = [
  { id: 'kz', ru: 'Казахстан', kk: 'Қазақстан', mark: 'UTC+5', tz: KZ_TZ },
  { id: 'moscow', ru: 'Москва', kk: 'Мәскеу', mark: 'МСК', tz: 'Europe/Moscow' },
  { id: 'utc', ru: 'UTC', mark: 'GMT', tz: 'UTC' },
  { id: 'newyork', ru: 'Нью-Йорк', mark: 'ET: EST, EDT', tz: 'America/New_York' },
  { id: 'losangeles', ru: 'Лос-Анджелес', mark: 'PT: PST, PDT', tz: 'America/Los_Angeles' },
  { id: 'london', ru: 'Лондон', tz: 'Europe/London' },
  { id: 'berlin', ru: 'Берлин, Париж', mark: 'CET', tz: 'Europe/Berlin' },
  { id: 'istanbul', ru: 'Стамбул', kk: 'Ыстамбұл', tz: 'Europe/Istanbul' },
  { id: 'dubai', ru: 'Дубай', tz: 'Asia/Dubai' },
  { id: 'tashkent', ru: 'Ташкент', tz: 'Asia/Tashkent' },
  { id: 'bishkek', ru: 'Бишкек', kk: 'Бішкек', tz: 'Asia/Bishkek' },
  { id: 'delhi', ru: 'Дели', tz: 'Asia/Kolkata' },
  { id: 'bangkok', ru: 'Бангкок', tz: 'Asia/Bangkok' },
  { id: 'beijing', ru: 'Пекин', kk: 'Бейжің', tz: 'Asia/Shanghai' },
  { id: 'singapore', ru: 'Сингапур', tz: 'Asia/Singapore' },
  { id: 'seoul', ru: 'Сеул', mark: 'KST', tz: 'Asia/Seoul' },
  { id: 'tokyo', ru: 'Токио', mark: 'JST', tz: 'Asia/Tokyo' },
  { id: 'sydney', ru: 'Сидней', tz: 'Australia/Sydney' },
];

const KZ_UNIFIED_SINCE = '2024-03-01'; // раньше в Алматы, Астане и ещё 13 регионах было UTC+6

// Статичные таблицы под калькулятором (по запросам «19 00 по мск сколько в казахстане»,
// «часовой пояс алматы»): без new Date(), чтобы пререндер совпадал с гидратацией.
const KZ_UTC = 5;
const DIFF_CITIES: { id: string; utc: number; summerUtc?: number }[] = [
  { id: 'moscow', utc: 3 },
  { id: 'bishkek', utc: 6 },
  { id: 'tashkent', utc: 5 },
  { id: 'beijing', utc: 8 },
  { id: 'dubai', utc: 4 },
  { id: 'istanbul', utc: 3 },
  { id: 'seoul', utc: 9 },
  { id: 'delhi', utc: 5.5 },
  { id: 'london', utc: 0, summerUtc: 1 },
  { id: 'newyork', utc: -5, summerUtc: -4 },
];

function fmtUtc(o: number): string {
  const sign = o < 0 ? '−' : '+';
  const a = Math.abs(o);
  return `UTC${sign}${Math.floor(a)}${a % 1 ? ':30' : ''}`;
}

function fmtDiff(d: number, h: string): string {
  const sign = d < 0 ? '−' : '+';
  const a = Math.abs(d);
  return `${sign}${Math.floor(a)}${a % 1 ? ':30' : ''} ${h}`;
}

/** Время в городе, когда в Казахстане 12:00. */
function atKzNoon(utc: number): string {
  const mins = ((12 + utc - KZ_UTC) * 60 + 24 * 60) % (24 * 60);
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

const inputClass = 'w-full min-w-0 h-11 px-3 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-sky-500 focus:border-transparent';

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hh = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;

/** Секунды нужны только живым часам: у введённого времени их нет. */
function formatTime(date: Date, tz: string, seconds: boolean): string {
  return date.toLocaleTimeString('ru-RU', {
    timeZone: tz, hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' as const } : {}),
  });
}

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS: Record<UiLang, string[]> = {
  ru: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
  kk: ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'],
};

// Дата в поясе города своими массивами: 'kk-KZ' в Intl зависит от ICU браузера
// (см. utils/localeFormat), а 'ru-RU' на казахской странице давал «вт, 27 окт.».
function formatDate(date: Date, tz: string, lang: UiLang): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  const weekday = WEEKDAYS[lang][WEEKDAYS_EN.indexOf(get('weekday'))];
  return `${weekday}, ${formatDayMonth(`${get('year')}-${get('month')}-${get('day')}`, lang)}`;
}

function getOffset(tz: string, at: Date): string {
  const min = offsetMinutes(tz, at);
  const a = Math.abs(min);
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`;
}

export default function TimezoneCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const cityName = (c: TimezoneInfo) => (i18n.language === 'kk' && c.nameKk) || c.name;
  // Живые часы: до маунта — плейсхолдеры, иначе статика (время пререндера) ≠
  // первого клиентского рендера (время визита) → #425 + #423 на каждом визите.
  const mounted = useMounted();
  const [now, setNow] = useState(new Date());
  const [selected, setSelected] = useState<string[]>(['almaty', 'moscow', 'london', 'newyork']);
  const [sourceId, setSourceId] = useState<string>('kz');
  const [time, setTime] = useState<string>('');
  const [day, setDay] = useState<string>('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const source = SOURCES.find(x => x.id === sourceId) ?? SOURCES[0];
  const sourceName = (i18n.language === 'kk' && source.kk) || source.ru;

  // Дата не выбрана (или год ещё не допечатан: «0002-…») — берём сегодняшнюю в этом городе.
  const converted = useMemo(() => {
    const date = /^2\d{3}-/.test(day) ? day : wallClock(source.tz, now).date;
    return zonedToInstant(date, time, source.tz);
  }, [day, time, source.tz, now]);
  const displayDate = converted?.at ?? now;

  // Ответ «В Казахстане» — для времени, данного по другому городу.
  const answer = (() => {
    if (!mounted || source.id === 'kz') return null;
    const there = wallClock(source.tz, displayDate);
    const here = wallClock(KZ_TZ, displayDate);
    const diff = offsetMinutes(KZ_TZ, displayDate) - offsetMinutes(source.tz, displayDate);
    const a = Math.abs(diff);
    const size = [
      a >= 60 ? `${Math.floor(a / 60)} ${t('timezone.hoursShort')}` : '',
      a % 60 ? `${a % 60} ${t('timezone.minShort')}` : '',
    ].filter(Boolean).join(' ');
    return {
      time: here.time,
      date: formatDate(displayDate, KZ_TZ, toUiLang(i18n.language)),
      from: `${sourceName}, ${there.time}${source.id === 'utc' ? '' : ` (${getOffset(source.tz, displayDate)})`}`,
      diff: diff === 0 ? t('timezone.sameTime') : `${diff < 0 ? '−' : '+'} ${size}`,
      day: here.date > there.date ? t('timezone.kzNextDay') : here.date < there.date ? t('timezone.kzPrevDay') : '',
      shift: converted?.kind === 'gap' ? t('timezone.gapNote', { time, shown: there.time })
        : converted?.kind === 'twice' ? t('timezone.twiceNote', { time }) : '',
    };
  })();
  const beforeUnified = mounted && converted !== null && wallClock(KZ_TZ, displayDate).date < KZ_UNIFIED_SINCE;

  const toggleTimezone = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const availableToAdd = TIMEZONES.filter(tz => !selected.includes(tz.id));

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-sky-500 to-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <Globe className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('timezone.title')}</h1>
          <p className="text-gray-600">{t('timezone.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="timezone" />

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
          <div className="col-span-2">
            <label htmlFor="tz-source" className="block text-sm font-medium text-gray-700 mb-2">{t('timezone.sourceLabel')}</label>
            <select id="tz-source" value={source.id} onChange={e => setSourceId(e.target.value)} className={inputClass}>
              {SOURCES.map(x => (
                <option key={x.id} value={x.id}>
                  {`${(i18n.language === 'kk' && x.kk) || x.ru}${x.mark ? ` (${x.mark})` : ''}`}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0">
            <label htmlFor="tz-time" className="block text-sm font-medium text-gray-700 mb-2">{t('timezone.timeLabel')}</label>
            <input id="tz-time" type="time" value={time} onChange={e => setTime(e.target.value)} className={inputClass} />
          </div>
          <div className="min-w-0">
            <label htmlFor="tz-date" className="block text-sm font-medium text-gray-700 mb-2">{t('timezone.dateLabel')}</label>
            <input id="tz-date" type="date" value={day} onChange={e => setDay(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div className="mt-3 flex items-start justify-between gap-3">
          <p className="text-xs text-gray-500">{t('timezone.customTimeHint')}</p>
          <button type="button" onClick={() => { setTime(''); setDay(''); }}
            className="shrink-0 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm">{t('timezone.now')}</button>
        </div>

        {answer && (
          <div className="mt-4 bg-sky-50 border border-sky-200 rounded-lg p-4" aria-live={converted ? 'polite' : 'off'}>
            <div className="text-sm text-gray-600">{t(converted ? 'timezone.inKz' : 'timezone.nowInKz')}</div>
            <div className="text-4xl font-bold text-sky-700 tabular-nums">{answer.time}</div>
            <div className="text-sm text-gray-700">{answer.date}{answer.day && ` — ${answer.day}`}</div>
            <div className="mt-2 text-sm text-gray-600">{answer.from} {answer.diff}</div>
            {answer.shift && <p className="mt-2 text-sm text-amber-800">{answer.shift}</p>}
          </div>
        )}
        {beforeUnified && <p className="mt-3 text-sm text-amber-800">{t('timezone.beforeUnified')}</p>}
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        {selected.map(id => {
          const tz = TIMEZONES.find(x => x.id === id);
          if (!tz) return null;
          return (
            <div key={id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 relative">
              <button type="button" onClick={() => toggleTimezone(id)} aria-label={t('timezone.removeCity', { city: cityName(tz) })}
                className="absolute top-3 right-3 text-gray-400 hover:text-red-500">
                <X className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">{tz.emoji}</span>
                <div>
                  <div className="font-semibold text-gray-900">{cityName(tz)}</div>
                  <div className="text-xs text-gray-500">{mounted ? getOffset(tz.tz, displayDate) : 'UTC'}</div>
                </div>
              </div>
              <div className="text-3xl font-bold text-sky-700 font-mono">{mounted ? formatTime(displayDate, tz.tz, !converted) : '--:--:--'}</div>
              <div className="text-sm text-gray-600">{mounted ? formatDate(displayDate, tz.tz, toUiLang(i18n.language)) : '\u00a0'}</div>
            </div>
          );
        })}
      </div>

      {availableToAdd.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="font-semibold text-gray-900 mb-3">{t('timezone.addCity')}</h2>
          <div className="flex flex-wrap gap-2">
            {availableToAdd.map(tz => (
              <button key={tz.id} onClick={() => toggleTimezone(tz.id)}
                className="flex items-center gap-1 px-3 py-2 bg-gray-50 hover:bg-sky-50 rounded-lg text-sm border border-gray-200">
                <span>{tz.emoji}</span>
                <span>{cityName(tz)}</span>
                <Plus className="w-3 h-3" />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 bg-blue-50 rounded-lg p-4 text-sm text-blue-900">
        <Clock className="w-4 h-4 inline mr-1" />
        {t('timezone.info')}
      </div>

      <section className="mt-6 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">{t('timezone.mskTitle')}</h2>
        <div className="grid sm:grid-cols-2 gap-x-8">
          {[HOURS.slice(0, 12), HOURS.slice(12)].map((part, i) => (
            <table key={i} className="w-full table-fixed text-sm tabular-nums">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-600">
                  <th className="py-2 pr-3 font-medium">{t('timezone.colMsk')}</th>
                  <th className="py-2 pl-3 font-medium">{t('timezone.colKz')}</th>
                </tr>
              </thead>
              <tbody>
                {part.map((h) => (
                  <tr key={h} className="border-b border-gray-100">
                    <td className="py-1.5 pr-3 text-gray-600">{hh(h)}</td>
                    <td className="py-1.5 pl-3 font-semibold text-gray-900">
                      {hh(h + KZ_UTC - 3)}
                      {h + KZ_UTC - 3 >= 24 && <span className="ml-1 text-xs font-normal text-gray-500">({t('timezone.nextDay')})</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>

        <h2 className="text-xl font-semibold text-gray-900 mt-8 mb-4">{t('timezone.diffTitle')}</h2>
        <div className="table-scroll">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs sm:text-sm text-gray-600 align-bottom">
                <th className="py-2 pr-2 font-medium">{t('timezone.colCity')}</th>
                <th className="hidden sm:table-cell py-2 px-2 font-medium">{t('timezone.colUtc')}</th>
                <th className="py-2 px-2 font-medium">{t('timezone.colDiff')}</th>
                <th className="py-2 pl-2 font-medium">{t('timezone.colAtNoon')}</th>
              </tr>
            </thead>
            <tbody>
              {DIFF_CITIES.map((c) => {
                const info = TIMEZONES.find((x) => x.id === c.id)!;
                const summer = c.summerUtc !== undefined ? ` (${t('timezone.summer')} ${fmtUtc(c.summerUtc)})` : '';
                const d = c.utc - KZ_UTC;
                const diff = d === 0 ? t('timezone.same') : fmtDiff(d, t('timezone.hoursShort'))
                  + (c.summerUtc !== undefined ? ` (${t('timezone.summer')} ${fmtDiff(c.summerUtc - KZ_UTC, '').trim()})` : '');
                const noon = atKzNoon(c.utc) + (c.summerUtc !== undefined ? ` (${t('timezone.summer')} ${atKzNoon(c.summerUtc)})` : '');
                return (
                  <tr key={c.id} className="border-b border-gray-100 align-top">
                    <td className="py-2 pr-2 text-gray-900 whitespace-nowrap">{info.emoji} {cityName(info)}</td>
                    <td className="hidden sm:table-cell py-2 px-2 text-gray-600">{fmtUtc(c.utc)}{summer}</td>
                    <td className="py-2 px-2 text-gray-900">{diff}</td>
                    <td className="py-2 pl-2 text-gray-900">{noon}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gray-500">{t('timezone.diffNote')}</p>
      </section>

      <PageGuide guide={timezoneGuide} />
      <ExpertBlock />
      <FAQSection items={[
        { question: t('timezone.faq.q1'), answer: t('timezone.faq.a1') },
        { question: t('timezone.faq.q2'), answer: t('timezone.faq.a2') },
        { question: t('timezone.faq.q3'), answer: t('timezone.faq.a3') },
        { question: t('timezone.faq.q4'), answer: t('timezone.faq.a4') },
        { question: t('timezone.faq.q5'), answer: t('timezone.faq.a5') },
        { question: t('timezone.faq.q6'), answer: t('timezone.faq.a6') },
      ]} 
          sources={getSources('timezone')}
        />
      <EmbedWidget calculatorId="timezone" calculatorTitle={t('timezone.title')} />
      <LastUpdated calculatorId="timezone" />
    </div>
  );
}
