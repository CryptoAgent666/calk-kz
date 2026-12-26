import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Cake, Calendar, Clock, Heart, User, Users } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { QuickAnswer } from '../ui/QuickAnswer';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExportButtons } from '../ui/ExportButtons';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { formatLongDate } from '../../utils/localeFormat';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';
import { toIsoDateLocal } from '../../utils/workingTime';

type Gender = 'male' | 'female';

// Подпись на странице — «при средней продолжительности жизни 75 лет» (РК, 2024 — ~75,4 года).
// Раньше в коде стояло 73 и процент расходился с подписью.
const LIFE_EXPECTANCY_YEARS = 75;
const RETIREMENT_AGE_MALE = 63;
// СК РК ст. 207 п. 1: женщины — 61 год до 2027 г. включительно, с 2028 — 61,5, с 2029 — 62,
// с 2030 — 62,5, с 2031 — 63. Возраст берётся по году, в котором он наступает, поэтому для
// женщины 1990 г. р. пенсия — в 63 (2053), а не в 61, как считал фиксированный RETIREMENT_AGE_FEMALE.
const femaleRequiredAgeMonths = (year: number) =>
  year >= 2031 ? 756 : year === 2030 ? 750 : year === 2029 ? 744 : year === 2028 ? 738 : 732;

// Даты — календарные дни без времени. Считаем номер дня в UTC: new Date('YYYY-MM-DD') — это
// полночь UTC, и в поясах западнее Гринвича getDate() давал вчерашнее число.
type Ymd = { y: number; m: number; d: number };
const DAY_MS = 86_400_000;
const dayNumber = ({ y, m, d }: Ymd) => {
  const t = new Date(0);
  t.setUTCFullYear(y, m, d); // не Date.UTC: тот читает годы 0–99 как 1900–1999
  return Math.round(t.getTime() / DAY_MS);
};
const daysInMonth = (y: number, m: number) => {
  const t = new Date(0);
  t.setUTCFullYear(y, m + 1, 0);
  return t.getUTCDate();
};
const parseIsoDate = (iso: string): Ymd | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  if (m < 0 || m > 11 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
};
/**
 * Годовщина через n месяцев от даты. Если в нужном месяце нет такого числа (29 февраля
 * в обычный год, 31-е в 30-дневном месяце), годовщина — последний день месяца: так истекают
 * сроки в годах (УПК РК ст. 48 п. 4) и в месяцах (ГК РК ст. 174 п. 3; к полугоду — п. 1).
 * Родившемуся 29.02.2008 18 лет исполняется 28.02.2026; переполнение Date давало 1 марта.
 */
const addMonthsClamped = (from: Ymd, n: number): Ymd => {
  const total = from.m + n;
  const y = from.y + Math.floor(total / 12);
  const m = ((total % 12) + 12) % 12;
  return { y, m, d: Math.min(from.d, daysInMonth(y, m)) };
};
/** Полных месяцев от from до to (to не раньше from): последняя годовщина, не позже to. */
const fullMonthsBetween = (from: Ymd, to: Ymd) => {
  const n = (to.y - from.y) * 12 + (to.m - from.m);
  return dayNumber(addMonthsClamped(from, n)) > dayNumber(to) ? n - 1 : n;
};
const weekdayOf = (p: Ymd) => new Date(dayNumber(p) * DAY_MS).getUTCDay();
const toLocalDate = ({ y, m, d }: Ymd) => {
  const t = new Date(2000, 0, 1);
  t.setFullYear(y, m, d);
  return t;
};

const femaleRetirement = (birth: Ymd) => {
  for (const ageMonths of [732, 738, 744, 750, 756]) {
    const date = addMonthsClamped(birth, ageMonths);
    if (femaleRequiredAgeMonths(date.y) <= ageMonths) return { date, ageMonths };
  }
  return { date: addMonthsClamped(birth, 756), ageMonths: 756 };
};

export default function AgeCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const isKazakh = i18n.language === 'kk';

  const todayIso = toIsoDateLocal();

  const [birthDate, setBirthDate] = useState<string>('1990-01-01');
  const [gender, setGender] = useState<Gender>('male');
  const [targetDate, setTargetDate] = useState<string>(todayIso);

  const weekDayNames = useMemo(() => (
    isKazakh
      ? ['Жексенбі', 'Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі']
      : ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота']
  ), [isKazakh]);

  const isLeapYear = (year: number) =>
    (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);

  const results = useMemo(() => {
    const birth = parseIsoDate(birthDate);
    const target = parseIsoDate(targetDate);
    if (!birth || !target) return null;
    const birthDay = dayNumber(birth);
    const targetDay = dayNumber(target);
    if (birthDay > targetDay) return { invalid: true as const };

    // Возраст: полные месяцы до последней годовщины и дни после неё.
    // Годовщина без своего числа в месяце — последний день месяца (см. addMonthsClamped).
    const ageMonths = fullMonthsBetween(birth, target);
    const years = Math.floor(ageMonths / 12);
    const months = ageMonths % 12;
    const days = targetDay - dayNumber(addMonthsClamped(birth, ageMonths));

    const totalDays = targetDay - birthDay;
    const totalHours = totalDays * 24;
    const totalMinutes = totalHours * 60;
    const totalSeconds = totalMinutes * 60;

    // Следующий день рождения — первая годовщина позже даты расчёта
    // (у родившихся 29 февраля в обычный год — 28 февраля).
    const nextBirthday = addMonthsClamped(birth, (years + 1) * 12);
    const daysUntilNextBirthday = dayNumber(nextBirthday) - targetDay;
    const nextBirthdayWeekDay = weekDayNames[weekdayOf(nextBirthday)];

    const birthWeekDay = weekDayNames[weekdayOf(birth)];

    // Високосные годы, в которые человек застал 29 февраля
    let leapYearsLived = 0;
    for (let y = birth.y; y <= target.y; y++) {
      if (!isLeapYear(y)) continue;
      const feb29 = dayNumber({ y, m: 1, d: 29 });
      if (feb29 >= birthDay && feb29 <= targetDay) leapYearsLived++;
    }

    // Доля прожитой жизни при средней продолжительности LIFE_EXPECTANCY_YEARS
    const expectancyDays = LIFE_EXPECTANCY_YEARS * 365.25;
    const lifePercent = Math.min(100, (totalDays / expectancyDays) * 100);

    // Пенсия: 63 года у мужчин, у женщин — по графику ст. 207 СК (61–63 года, шаг полгода)
    const female = gender === 'female' ? femaleRetirement(birth) : null;
    const retirementAge = female ? female.ageMonths / 12 : RETIREMENT_AGE_MALE;
    const retirement = female ? female.date : addMonthsClamped(birth, RETIREMENT_AGE_MALE * 12);
    const isRetired = dayNumber(retirement) <= targetDay;
    let yearsUntilRetirement = 0;
    let monthsUntilRetirement = 0;
    if (!isRetired) {
      const monthsLeft = fullMonthsBetween(target, retirement);
      yearsUntilRetirement = Math.floor(monthsLeft / 12);
      monthsUntilRetirement = monthsLeft % 12;
    }

    return {
      invalid: false as const,
      years, months, days,
      totalDays, totalHours, totalMinutes, totalSeconds,
      daysUntilNextBirthday,
      nextBirthdayWeekDay,
      nextBirthdayDate: toLocalDate(nextBirthday),
      birthWeekDay,
      leapYearsLived,
      lifePercent,
      retirementAge,
      isRetired,
      yearsUntilRetirement,
      monthsUntilRetirement,
      retirementDate: toLocalDate(retirement)
    };
  }, [birthDate, targetDate, gender, weekDayNames]);

  useEffect(() => {
    setTargetDate(toIsoDateLocal());
  }, []);

  // Не toLocaleDateString('kk-KZ'): текст зависит от ICU браузера, см. utils/localeFormat.
  const formatDate = (d: Date | string) => formatLongDate(d, isKazakh ? 'kk' : 'ru');

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Cake className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('age.title')}</h1>
            <p className="text-gray-600">{t('age.description')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="age" />

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Input */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('age.inputTitle')}</h2>
            <div className="space-y-5">
              <div>
                <label htmlFor="birthDate" className="block text-sm font-medium text-gray-700 mb-2">
                  {t('age.birthDate')}
                </label>
                <input
                  type="date"
                  id="birthDate"
                  value={birthDate}
                  max={todayIso}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  {t('age.gender')}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setGender('male')}
                    className={`p-3 rounded-lg border-2 transition-all ${
                      gender === 'male'
                        ? 'border-purple-500 bg-purple-50 text-purple-700'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    <User className="w-5 h-5 mx-auto mb-1" />
                    <div className="text-sm font-medium">{t('age.male')}</div>
                  </button>
                  <button
                    onClick={() => setGender('female')}
                    className={`p-3 rounded-lg border-2 transition-all ${
                      gender === 'female'
                        ? 'border-pink-500 bg-pink-50 text-pink-700'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    <Users className="w-5 h-5 mx-auto mb-1" />
                    <div className="text-sm font-medium">{t('age.female')}</div>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="targetDate" className="block text-sm font-medium text-gray-700">
                    {t('age.targetDate')}
                  </label>
                  <button
                    onClick={() => setTargetDate(toIsoDateLocal())}
                    className="text-sm text-purple-600 hover:text-purple-800 transition-colors"
                  >
                    {t('age.today')}
                  </button>
                </div>
                <input
                  type="date"
                  id="targetDate"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="space-y-6">
          {!results ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 text-center text-gray-500">
              {t('age.enterData')}
            </div>
          ) : results.invalid ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-700">
              {t('age.invalidDates')}
            </div>
          ) : (
            <>
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl border border-purple-100 p-6">
                <div className="flex items-center space-x-2 mb-4">
                  <Cake className="w-6 h-6 text-purple-600" />
                  <h2 className="text-lg font-semibold text-gray-900">{t('age.exactAgeTitle')}</h2>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-white rounded-lg p-3">
                    <div className="text-2xl font-bold text-purple-700">{results.years}</div>
                    <div className="text-xs text-gray-600">{t('age.yearsUnit')}</div>
                  </div>
                  <div className="bg-white rounded-lg p-3">
                    <div className="text-2xl font-bold text-pink-700">{results.months}</div>
                    <div className="text-xs text-gray-600">{t('age.monthsUnit')}</div>
                  </div>
                  <div className="bg-white rounded-lg p-3">
                    <div className="text-2xl font-bold text-purple-700">{results.days}</div>
                    <div className="text-xs text-gray-600">{t('age.daysUnit')}</div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <div className="flex items-center space-x-2 mb-4">
                  <Clock className="w-5 h-5 text-purple-600" />
                  <h2 className="text-lg font-semibold text-gray-900">{t('age.totalsTitle')}</h2>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">{t('age.totalDays')}</span>
                    <span className="font-semibold text-gray-900">{results.totalDays.toLocaleString(NUMBER_LOCALE)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">{t('age.totalHours')}</span>
                    <span className="font-semibold text-gray-900">{results.totalHours.toLocaleString(NUMBER_LOCALE)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">{t('age.totalMinutes')}</span>
                    <span className="font-semibold text-gray-900">{results.totalMinutes.toLocaleString(NUMBER_LOCALE)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">{t('age.totalSeconds')}</span>
                    <span className="font-semibold text-gray-900">{results.totalSeconds.toLocaleString(NUMBER_LOCALE)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">{t('age.leapYearsLived')}</span>
                    <span className="font-semibold text-gray-900">{results.leapYearsLived}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-gray-600">{t('age.birthWeekDay')}</span>
                    <span className="font-semibold text-gray-900">{results.birthWeekDay}</span>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-pink-50 to-rose-50 rounded-xl border border-pink-100 p-6">
                <div className="flex items-center space-x-2 mb-4">
                  <Calendar className="w-5 h-5 text-pink-600" />
                  <h2 className="text-lg font-semibold text-gray-900">{t('age.nextBirthdayTitle')}</h2>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between py-2 border-b border-pink-100">
                    <span className="text-gray-600">{t('age.daysUntilBirthday')}</span>
                    <span className="font-semibold text-pink-700">{results.daysUntilNextBirthday}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-pink-100">
                    <span className="text-gray-600">{t('age.birthdayDate')}</span>
                    <span className="font-semibold text-gray-900">{formatDate(results.nextBirthdayDate)}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-gray-600">{t('age.birthdayWeekDay')}</span>
                    <span className="font-semibold text-gray-900">{results.nextBirthdayWeekDay}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <div className="flex items-center space-x-2 mb-4">
                  <Heart className="w-5 h-5 text-purple-600" />
                  <h2 className="text-lg font-semibold text-gray-900">{t('age.retirementTitle')}</h2>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">{t('age.retirementAge')}</span>
                    <span className="font-semibold text-gray-900">
                      {results.retirementAge.toLocaleString(NUMBER_LOCALE)}{' '}
                      {isKazakh ? t('age.yearsUnit') : pluralizeRu(results.retirementAge, 'год', 'года', 'лет')}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-600">{t('age.retirementDate')}</span>
                    <span className="font-semibold text-gray-900">{formatDate(results.retirementDate)}</span>
                  </div>
                  {results.isRetired ? (
                    <div className="mt-3 bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-800">
                      {t('age.alreadyRetired')}
                    </div>
                  ) : (
                    <div className="flex justify-between py-2">
                      <span className="text-gray-600">{t('age.untilRetirement')}</span>
                      <span className="font-semibold text-purple-700">
                        {results.yearsUntilRetirement} {isKazakh ? t('age.yearsUnit') : pluralizeRu(results.yearsUntilRetirement, 'год', 'года', 'лет')}{' '}
                        {results.monthsUntilRetirement} {t('age.monthsUnit')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl border border-purple-100 p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">{t('age.lifePercentTitle')}</h2>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-600">{t('age.lifePercentHint')}</span>
                  <span className="text-2xl font-bold text-purple-700">{results.lifePercent.toFixed(1).replace('.', ',')}%</span>
                </div>
                <div className="w-full bg-white rounded-full h-3 overflow-hidden">
                  <div
                    className="h-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full transition-all"
                    style={{ width: `${results.lifePercent}%` }}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Export */}
      {results && !results.invalid && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('age.title'),
              subtitle: `${t('age.birthDate')}: ${formatDate(birthDate)}`,
              sections: [
                {
                  title: t('age.exactAgeTitle'),
                  data: [
                    { label: t('age.exactAgeTitle'), value: `${results.years} / ${results.months} / ${results.days}` },
                    { label: t('age.totalDays'), value: results.totalDays.toLocaleString(NUMBER_LOCALE) },
                    { label: t('age.totalHours'), value: results.totalHours.toLocaleString(NUMBER_LOCALE) },
                    { label: t('age.birthWeekDay'), value: results.birthWeekDay },
                    { label: t('age.leapYearsLived'), value: String(results.leapYearsLived) },
                    { label: t('age.daysUntilBirthday'), value: String(results.daysUntilNextBirthday) },
                    { label: t('age.retirementDate'), value: formatDate(results.retirementDate) },
                    { label: t('age.lifePercentTitle'), value: `${results.lifePercent.toFixed(1).replace('.', ',')}%` }
                  ]
                }
              ],
              footer: 'Calk.kz'
            }}
            filename="age-calculation"
          />
        </div>
      )}

      {/* Expert */}
      <ExpertBlock />

      {/* FAQ */}
      <CalculatorExamples calculatorId="age" />
      <MethodologySection calculatorId="age" />
      <FAQSection
        items={[
          { question: t('age.faq.q1'), answer: t('age.faq.a1') },
          { question: t('age.faq.q2'), answer: t('age.faq.a2') },
          { question: t('age.faq.q3'), answer: t('age.faq.a3') },
          { question: t('age.faq.q4'), answer: t('age.faq.a4') },
          { question: t('age.faq.q5'), answer: t('age.faq.a5') }
        ]}
        sources={[
          { title: i18n.language === 'kk' ? 'ҚР Әлеуметтік кодексі, 207-бап — зейнетақы жасы' : 'Социальный кодекс РК, ст. 207 — пенсионный возраст', url: 'https://adilet.zan.kz/rus/docs/K2300000224' },
          { title: i18n.language === 'kk' ? 'Григориан күнтізбесі' : 'Григорианский календарь', url: 'https://ru.wikipedia.org/wiki/Григорианский_календарь' }
        ]}
      />

      {/* Embed */}
      <EmbedWidget
        calculatorId="age"
        calculatorTitle={isKazakh ? 'Жас калькуляторы' : 'Калькулятор возраста'}
      />
      <LastUpdated calculatorId="age" />
    </div>
  );
}
