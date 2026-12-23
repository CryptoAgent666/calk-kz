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

interface TimezoneInfo {
  id: string;
  name: string;
  nameKk?: string; // если казахское название отличается
  tz: string; // IANA
  emoji: string;
}

const TIMEZONES: TimezoneInfo[] = [
  { id: 'almaty', name: 'Алматы', tz: 'Asia/Almaty', emoji: '🇰🇿' },
  { id: 'astana', name: 'Астана', tz: 'Asia/Almaty', emoji: '🇰🇿' },
  { id: 'atyrau', name: 'Атырау', tz: 'Asia/Atyrau', emoji: '🇰🇿' },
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

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hh = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;

function formatTime(date: Date, tz: string): string {
  return date.toLocaleTimeString('ru-RU', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit' });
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

// Смещение в минутах: у Дели UTC+5:30, Math.round по часам давал «UTC+6».
function getOffset(tz: string, now: Date): string {
  const utc = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
  const target = new Date(now.toLocaleString('en-US', { timeZone: tz }));
  const diffMin = Math.round((target.getTime() - utc.getTime()) / 60000);
  const sign = diffMin < 0 ? '−' : '+';
  const h = Math.floor(Math.abs(diffMin) / 60);
  const m = Math.abs(diffMin) % 60;
  return `UTC${sign}${h}${m ? ':' + String(m).padStart(2, '0') : ''}`;
}

export default function TimezoneCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const cityName = (c: TimezoneInfo) => (i18n.language === 'kk' && c.nameKk) || c.name;
  // Живые часы: до маунта — плейсхолдеры, иначе статика (время пререндера) ≠
  // первого клиентского рендера (время визита) → #425 + #423 на каждом визите.
  const mounted = useMounted();
  const [now, setNow] = useState(new Date());
  const [selected, setSelected] = useState<string[]>(['almaty', 'moscow', 'london', 'newyork']);
  const [customTime, setCustomTime] = useState<string>('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const displayDate = useMemo(() => {
    if (!customTime) return now;
    // Введённое время — по Казахстану (UTC+5), а не по часовому поясу браузера.
    const d = new Date(`${customTime}:00+05:00`);
    return Number.isNaN(d.getTime()) ? now : d;
  }, [customTime, now]);

  const toggleTimezone = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const availableToAdd = TIMEZONES.filter(tz => !selected.includes(tz.id));

  return (
    <div className="max-w-5xl mx-auto">
      <QuickAnswer calculatorId="timezone" />
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-sky-500 to-blue-600 rounded-lg flex items-center justify-center">
          <Globe className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('timezone.title')}</h1>
          <p className="text-gray-600">{t('timezone.subtitle')}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">{t('timezone.customTime')}</label>
        <div className="flex gap-2">
          <input type="datetime-local" value={customTime} onChange={e => setCustomTime(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg" />
          <button onClick={() => setCustomTime('')}
            className="px-4 py-2 bg-gray-100 rounded-lg text-sm">{t('timezone.now')}</button>
        </div>
        <p className="text-xs text-gray-500 mt-1">{t('timezone.customTimeHint')}</p>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        {selected.map(id => {
          const tz = TIMEZONES.find(x => x.id === id);
          if (!tz) return null;
          return (
            <div key={id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 relative">
              <button onClick={() => toggleTimezone(id)}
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
              <div className="text-3xl font-bold text-sky-700 font-mono">{mounted ? formatTime(displayDate, tz.tz) : '--:--:--'}</div>
              <div className="text-sm text-gray-600">{mounted ? formatDate(displayDate, tz.tz, toUiLang(i18n.language)) : '\u00a0'}</div>
            </div>
          );
        })}
      </div>

      {availableToAdd.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="font-semibold text-gray-900 mb-3">{t('timezone.addCity')}</h3>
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
        <div className="overflow-x-auto">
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
      ]} 
          sources={getSources('timezone')}
        />
      <EmbedWidget calculatorId="timezone" calculatorTitle={t('timezone.title')} />
      <LastUpdated calculatorId="timezone" />
    </div>
  );
}
