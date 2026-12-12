import type { PageGuide } from './types';

// Високосный год — то же правило, что в калькуляторе (LeapYearCalculator, isLeapYear):
// делится на 4 и не делится на 100, либо делится на 400. Калькулятор открывается на текущем годе:
// в 2026 и 2027 годах результат «обычный год», ближайший високосный — 2028.
// ⚠️ Пересмотреть после 29.02.2028: LEAP → 2032, PREV_LEAP → 2028, примеры дней недели и сроков.
// Дни недели гайд считает сам, без Date (алгоритм Сакамото): гайд — чистая функция для пререндера.
//
// Источники (прочитаны 13.12.2026 на old.adilet.zan.kz, ru и kk):
// - ГК РК (Общая часть, K940001000_): ст. 173 (срок течёт со следующего дня), ст. 174 п. 1 и 3
//   (срок в годах и месяцах; нет такого числа в месяце → последний день месяца), ст. 175 (нерабочий день →
//   ближайший рабочий).
// - Закон РК от 01.07.2003 № 446-II об ОГПО владельцев ТС (Z030000446_), ст. 19 п. 14: СП = ГСП × n / N,
//   N — 365 дней (в високосный год 366 дней).
// Пеню по налогам сюда не берём: НК РК 2026 (ст. 5 пп. 2) задаёт её кратной базовой ставке «на каждый
// день просрочки», а деления на 365 или 366 в тексте кодекса нет.
const DEFAULT_YEAR = 2026;
const NEXT_YEAR = 2027;
const LEAP = 2028;
const PREV_LEAP = 2024;
const CENTURY_NO = 2100;
const CENTURY_YES = 2000;
const CENTURY_PAST_NO = 1900;
const CYCLE = 400;

const DECADES_FROM = 1940;
const DECADES_TO = 2050; // начало последнего десятилетия в таблице
const WEEKDAY_FROM = 2024;
const WEEKDAY_TO = 2052;

/** Условная годовая премия ОГПО: 36 500 ÷ 365 = 100 ₸ в день — чтобы разница была видна. */
const OGPO_ANNUAL = 36500;
const OGPO_DAYS = 30;
/** Срок «1 месяц» с 31 января: в феврале нет 31-го — истекает в последний день февраля (ГК ст. 174 п. 3). */
const TERM_FROM_DAY = 31;

const NBSP = String.fromCharCode(160);

/** Как в калькуляторе: (год % 4 = 0 и год % 100 ≠ 0) или год % 400 = 0. */
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const SAKAMOTO = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
/** День недели по григорианскому календарю: 0 — воскресенье … 6 — суббота. */
const weekday = (y: number, m: number, d: number) => {
  const yy = m < 3 ? y - 1 : y;
  return (yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) + SAKAMOTO[m - 1] + d) % 7;
};
const febDays = (y: number) => (isLeap(y) ? 29 : 28);
/** Будни (пн–пт) в феврале — без праздников и переносов: их считает производственный календарь. */
const febWeekdays = (y: number) => {
  let n = 0;
  for (let d = 1; d <= febDays(y); d++) {
    const w = weekday(y, 2, d);
    if (w !== 0 && w !== 6) n++;
  }
  return n;
};
const range = (from: number, to: number, step: number) => {
  const out: number[] = [];
  for (let y = from; y <= to; y += step) out.push(y);
  return out;
};

const WEEKDAYS = {
  ru: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
  kk: ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'],
};

// Склейка для телефона: «29 февраля», «366 дней», «ст. 175», «60‑шы» не должны рваться на строке.
const glue = (text: string) => text
  .replace(/(п\.|ст\.|№) (?=\d)/g, `$1${NBSP}`)
  .replace(/(\d) (?=(дн|день|дня|час|недел|лет|год|январ|феврал|март|күн|сағат|апта|жыл|қаңтар|ақпан|наурыз|ай)[а-яәіңғүұқөһ]*(?![a-z]))/g, `$1${NBSP}`)
  .replace(/(\d)-(?=(т\.|бап|[а-яәіңғүұқөһ]))/g, '$1‑');
function polish<T>(v: T): T {
  if (typeof v === 'string') return glue(v) as T;
  if (Array.isArray(v)) return v.map(polish) as T;
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([key, val]) => [key, key === 'url' || key === 'doc' ? val : polish(val)])) as T;
  }
  return v;
}

const GK_DOC = 'K940001000_';
const OGPO_DOC = 'Z030000446_';

export const leapYearGuide: PageGuide = (lang, f) => polish(build(lang, f));

const build: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const wd = WEEKDAYS[lang];
  /** «506,5» или «507»: доли — только там, где они есть. Годы не группируем по разрядам. */
  const div = (a: number, b: number) => {
    const q = a / b;
    if (Number.isInteger(q)) return String(q);
    return f.num(q, Number.isInteger(q * 10) ? 1 : 2);
  };

  const cycleCandidates = CYCLE / 4;
  const cycleLeaps = range(1, CYCLE, 1).filter(isLeap).length; // 97
  const cycleCenturyNo = cycleCandidates - cycleLeaps; // 3
  const meanYear = (CYCLE * 365 + cycleLeaps) / CYCLE;

  const jan1Leap = weekday(LEAP, 1, 1);
  const feb29 = weekday(LEAP, 2, 29);
  const dayOfYear = 31 + 29; // 29 февраля — 60-й день года
  const after = dayOfYear - 1;

  const nextLeaps = range(LEAP + 4, LEAP + 12, 4);
  const gapBefore = CENTURY_NO - 4; // 2096 — последний високосный перед вековым 2100
  const gapAfter = range(CENTURY_NO + 1, CENTURY_NO + 8, 1).find(isLeap) as number;

  const decadeRows = range(DECADES_FROM, DECADES_TO, 10).map((d) => [
    `${d}–${d + 9}`,
    range(d, d + 9, 1).filter(isLeap).join(', '),
  ]);
  const weekdayYears = range(WEEKDAY_FROM, WEEKDAY_TO, 4);
  const weekdayRows = weekdayYears.map((y) => [String(y), wd[weekday(y, 2, 29)]]);
  const fourYears = 4 * 365 + 1;
  const weeks4 = Math.floor(fourYears / 7);
  const shift4 = fourYears % 7;
  const weekendFeb29 = weekdayYears.filter((y) => [0, 6].includes(weekday(y, 2, 29)));
  const cycleTwin = weekdayYears.filter((y) => weekday(y, 2, 29) === weekday(WEEKDAY_FROM, 2, 29));

  const ogpoCommon = (OGPO_ANNUAL * OGPO_DAYS) / 365;
  const ogpoLeap = (OGPO_ANNUAL * OGPO_DAYS) / 366;
  const tg = (n: number) => (Number.isInteger(n) ? f.money(n) : `${f.num(n, 2)}${NBSP}₸`);

  const termCommonDay = weekday(NEXT_YEAR, 2, febDays(NEXT_YEAR));
  const termLeapDay = weekday(LEAP, 2, febDays(LEAP));

  if (kk) {
    return {
      heading: 'Кібісе жыл қашан және 29 ақпан нені өзгертеді: сандармен тексеру',
      intro: `Бір жылда 365 күн, кібісе жылда — 366. Калькулятор ағымдағы жылмен ашылады: ${DEFAULT_YEAR} және ${NEXT_YEAR} — кәдімгі жылдар, ал ең жақын кібісе жыл — ${LEAP}, онда 29 ақпан бар. Мұны Қазақстан қолданатын григориан күнтізбесінің үш ережесімен тексереміз, ал төменде — кібісе жылдар тізімі, 29 ақпанның апта күндері және артық күн ақша мен мерзімді қайда өзгертетіні.`,
      steps: [
        { title: 'Жыл 4-ке бөліне ме', calc: `${DEFAULT_YEAR} ÷ 4 = ${div(DEFAULT_YEAR, 4)}, ${NEXT_YEAR} ÷ 4 = ${div(NEXT_YEAR, 4)} — қалдықпен, демек жылдар кәдімгі`, value: '365 күн' },
        { title: `${LEAP}: 4-ке бөлінеді, 100-ге бөлінбейді`, calc: `${LEAP} ÷ 4 = ${div(LEAP, 4)}, ${LEAP} ÷ 100 = ${div(LEAP, 100)} — ғасыр жылы емес, демек кібісе`, value: '366 күн' },
        { title: `Ғасыр жылы: ${CENTURY_NO}`, calc: `${CENTURY_NO} ÷ 4 = ${div(CENTURY_NO, 4)} және ${CENTURY_NO} ÷ 100 = ${div(CENTURY_NO, 100)}, бірақ ${CENTURY_NO} ÷ 400 = ${div(CENTURY_NO, 400)} — қалдықпен`, value: 'кәдімгі' },
        { title: `Ғасыр жылы: ${CENTURY_YES}`, calc: `${CENTURY_YES} ÷ 400 = ${div(CENTURY_YES, 400)} — қалдықсыз, сондықтан ${CENTURY_YES} жыл кібісе болды, ал ${CENTURY_PAST_NO} (÷ 400 = ${div(CENTURY_PAST_NO, 400)}) — жоқ`, value: 'кібісе' },
        { title: 'Кібісе жыл қаншалықты жиі болады', calc: `${CYCLE} жылда: ${CYCLE} ÷ 4 = ${cycleCandidates} үміткер, 400-ге бөлінбейтін ${cycleCenturyNo} ғасыр жылын шегергенде — ${cycleLeaps}. Орташа жыл: (${CYCLE} × 365 + ${cycleLeaps}) ÷ ${CYCLE} = ${f.num(meanYear, 4)} тәулік`, value: `${CYCLE}-ден ${cycleLeaps}` },
        { title: `29 ақпан ${LEAP} — аптаның қай күні`, calc: `1 қаңтар ${LEAP} — ${wd[jan1Leap]}; 29 ақпан — жылдың ${dayOfYear}-шы күні, яғни ${after} күннен кейін = ${Math.floor(after / 7)} апта және ${after % 7} күн: ${wd[jan1Leap]} + ${after % 7} күн`, value: wd[feb29] },
      ],
      result: { label: `Ең жақын кібісе жыл: 366 күн, 29 ақпан — ${wd[feb29]}`, value: String(LEAP) },
      note: `Алдыңғы кібісе жыл — ${PREV_LEAP}, ${LEAP}-ден кейінгілері — ${nextLeaps.join(', ').replace(/, (\d+)$/, ' және $1')}. Әдетте оларды 4 жыл бөледі, бірақ ғасыр жылы арқылы үзіліс 8 жыл: ${gapBefore}-дан кейінгі кібісе жыл — ${gapAfter}. Калькуляторға туған жылды енгізсеңіз, ол бірден кібісе болған-болмағанын көрсетеді.`,
      tables: [
        {
          heading: `Қай жылдар кібісе: ${DECADES_FROM} жылдан ${DECADES_TO + 9} жылға дейінгі тізім`,
          intro: 'Өз онжылдығыңызды табыңыз. Әрқайсысында екі немесе үш кібісе жыл бар — 4-ке бөлінетіндер.',
          columns: ['Жылдар', 'Кібісе'],
          rows: decadeRows,
          note: `${CENTURY_PAST_NO} жыл кібісе болмады: ол 100-ге бөлінеді, бірақ 400-ге бөлінбейді (${CENTURY_PAST_NO} ÷ 400 = ${div(CENTURY_PAST_NO, 400)}). Келесі осындай жыл — ${CENTURY_NO}: ${gapBefore} және ${gapAfter} кібісе жылдарының арасы 8 жыл болады.`,
        },
        {
          heading: '29 ақпан аптаның қай күніне түседі',
          intro: `Әр 4 жыл сайын 29 ақпан аптаның ${shift4} күніне алға жылжиды: 4 × 365 + 1 = ${f.num(fourYears)} күн — бұл ${weeks4} апта және ${shift4} күн.`,
          columns: ['Жыл', '29 ақпан'],
          rows: weekdayRows,
          note: `28 жылда 29 ақпан аптаның әр күніне бір реттен түседі, сосын цикл қайталанады: ${cycleTwin.join(' және ')} — ${wd[weekday(WEEKDAY_FROM, 2, 29)]}. Бұл ${CENTURY_NO} жылға дейін сақталады — онда ғасыр жылдарының ережесі есепті бұзады. 29 ақпан демалыс күніне түссе (${weekendFeb29.join(', ')}), осы күні аяқталатын мерзім келесі ең таяу жұмыс күніне ауысады (АК, 175-бап).`,
        },
        {
          heading: '366-шы күн нені өзгертеді: ақша мен мерзімдер',
          intro: 'Артық күн жылға 24 сағат қосады, ақпанға дүйсенбі–жұма аралығындағы бір күнді қосуы мүмкін, ал Қазақстанның кейбір құқық нормаларында есептеуді тікелей өзгертеді.',
          columns: ['Не өзгереді', '365 күндік жыл', '366 күндік жыл'],
          text: true,
          rows: [
            ['Жылдағы сағат', f.num(365 * 24), f.num(366 * 24)],
            ['Толық апта', `${Math.floor(365 / 7)} және ${365 % 7} күн`, `${Math.floor(366 / 7)} және ${366 % 7} күн`],
            ['Келесі жылдың 1 қаңтары', 'апта күні 1-ге жылжиды', '2-ге жылжиды'],
            ['Ақпандағы жұмыс аптасының күндері', `әрқашан ${febWeekdays(NEXT_YEAR)}`, `20 немесе 21; ${LEAP} жылы — ${febWeekdays(LEAP)}`],
            [`КҚИ АҚЖМС полисі ${OGPO_DAYS} күнге, жылдық сыйлықақы ${f.money(OGPO_ANNUAL)}`, tg(ogpoCommon), tg(ogpoLeap)],
            [`«1 ай» мерзімі, басы ${TERM_FROM_DAY} қаңтар`, `28 ақпан; ${NEXT_YEAR} жылы — демалыс, сондықтан 1 наурыз`, `29 ақпан; ${LEAP} жылы — ${wd[termLeapDay]}`],
          ],
          note: `1 қаңтар ${DEFAULT_YEAR} — ${wd[weekday(DEFAULT_YEAR, 1, 1)]}, ${NEXT_YEAR} — ${wd[weekday(NEXT_YEAR, 1, 1)]}, ${LEAP} — ${wd[jan1Leap]}, ал ${LEAP + 1} — ${wd[weekday(LEAP + 1, 1, 1)]}. Кәдімгі ақпанда дәл 4 апта, сондықтан дүйсенбі–жұма күндері әрқашан ${febWeekdays(NEXT_YEAR)}; ${LEAP} жылы 29 ақпан — ${wd[feb29]}, мұндай күн ${febWeekdays(LEAP)}. Бір жылдан аз мерзімге жасалған КҚИ АҚЖМС полисі = жылдық сыйлықақы × шарт күндері ÷ 365, кібісе жылы ÷ 366 (Заңның 19-бабы 14-т.): ${f.num(OGPO_ANNUAL)} × ${OGPO_DAYS} ÷ 365 = ${tg(ogpoCommon)}, ал ${f.num(OGPO_ANNUAL)} × ${OGPO_DAYS} ÷ 366 = ${tg(ogpoLeap)}. ${f.money(OGPO_ANNUAL)} — шартты жылдық сыйлықақы, өзіңіздікін КҚИ АҚЖМС калькуляторы есептейді. Айлармен есептелетін мерзім 29, 30 немесе 31-і күні бітуге тиіс болса, ақпанда оның соңғы күні бітеді (АК, 174-бап 3-т.), ал ол демалыс болса — ең таяу жұмыс күні (175-бап): 28 ақпан ${NEXT_YEAR} — ${wd[termCommonDay]}, сондықтан мерзім 1 наурызда, ${wd[weekday(NEXT_YEAR, 3, 1)]} күні бітеді. Жұмыс күндерін мерекелер мен ауыстыруларды ескеретін өндірістік күнтізбе санайды.`,
        },
      ],
      lawHeading: '29 ақпанды заң қай жерде ескереді: ҚР АК және КҚИ АҚЖМС туралы заң',
      laws: [
        { act: 'ҚР Азаматтық кодексі (Жалпы бөлім)', article: '173-бап, 174-бап 1 және 3-т.', what: 'мерзім келесі күннен басталады; жылдармен есептелетін мерзім соңғы жылдың тиісті айы мен күнінде, айлармен есептелетін — соңғы айдың тиісті күнінде бітеді, ал айда ондай күн болмаса — сол айдың соңғы күнінде.', doc: GK_DOC },
        { act: 'ҚР Азаматтық кодексі', article: '175-бап', what: 'мерзімнің соңғы күні жұмыс істемейтін күнге тура келсе, мерзім содан кейінгі ең таяу жұмыс күні аяқталады.', doc: GK_DOC },
        { act: '«Көлік құралдары иелерінің азаматтық-құқықтық жауапкершілігін міндетті сақтандыру туралы» ҚР Заңы (№ 446-II)', article: '19-бап 14-т.', what: '12 айдан қысқа шарт: сыйлықақы = жылдық сыйлықақы × n ÷ N, мұнда n — шарт мерзімі күнмен, N — 365 күн (кібісе жылы 366).', doc: OGPO_DOC },
      ],
    };
  }

  return {
    heading: 'Когда високосный год и что меняет 29 февраля: проверка на цифрах',
    intro: `В обычном году 365 дней, в високосном — 366. Калькулятор открывается на текущем годе: ${DEFAULT_YEAR} и ${NEXT_YEAR} — обычные годы, а ближайший високосный — ${LEAP}, в нём будет 29 февраля. Проверим это тремя правилами григорианского календаря, по которому живёт Казахстан, а ниже — список високосных лет, дни недели 29 февраля и где лишний день меняет деньги и сроки.`,
    steps: [
      { title: 'Делится ли год на 4', calc: `${DEFAULT_YEAR} ÷ 4 = ${div(DEFAULT_YEAR, 4)}, ${NEXT_YEAR} ÷ 4 = ${div(NEXT_YEAR, 4)} — с остатком, значит годы обычные`, value: '365 дней' },
      { title: `${LEAP}: делится на 4, но не на 100`, calc: `${LEAP} ÷ 4 = ${div(LEAP, 4)}, ${LEAP} ÷ 100 = ${div(LEAP, 100)} — год не вековой, значит високосный`, value: '366 дней' },
      { title: `Вековой год: ${CENTURY_NO}`, calc: `${CENTURY_NO} ÷ 4 = ${div(CENTURY_NO, 4)} и ${CENTURY_NO} ÷ 100 = ${div(CENTURY_NO, 100)}, но ${CENTURY_NO} ÷ 400 = ${div(CENTURY_NO, 400)} — с остатком`, value: 'обычный' },
      { title: `Вековой год: ${CENTURY_YES}`, calc: `${CENTURY_YES} ÷ 400 = ${div(CENTURY_YES, 400)} — без остатка, поэтому ${CENTURY_YES} год был високосным, а ${CENTURY_PAST_NO} (÷ 400 = ${div(CENTURY_PAST_NO, 400)}) — нет`, value: 'високосный' },
      { title: 'Как часто бывает високосный год', calc: `За ${CYCLE} лет: ${CYCLE} ÷ 4 = ${cycleCandidates} кандидатов, минус ${cycleCenturyNo} вековых года, которые не делятся на 400, — ${cycleLeaps}. Средний год: (${CYCLE} × 365 + ${cycleLeaps}) ÷ ${CYCLE} = ${f.num(meanYear, 4)} суток`, value: `${cycleLeaps} из ${CYCLE}` },
      { title: `День недели 29 февраля ${LEAP}`, calc: `1 января ${LEAP} — ${wd[jan1Leap]}; 29 февраля — ${dayOfYear}-й день года, то есть через ${after} дней = ${Math.floor(after / 7)} недель и ${after % 7} дня: ${wd[jan1Leap]} + ${after % 7} дня`, value: wd[feb29] },
    ],
    result: { label: `Ближайший високосный год: 366 дней, 29 февраля — ${wd[feb29]}`, value: String(LEAP) },
    note: `Предыдущий високосный год — ${PREV_LEAP}, следующие после ${LEAP} — ${nextLeaps.join(', ').replace(/, (\d+)$/, ' и $1')}. Обычно их разделяют 4 года, но через вековой год разрыв — 8 лет: после ${gapBefore} следующий високосный — ${gapAfter}. Если ввести в калькулятор год рождения, он сразу покажет, был ли этот год високосным.`,
    tables: [
      {
        heading: `Какие годы високосные: список с ${DECADES_FROM} по ${DECADES_TO + 9} год`,
        intro: 'Найдите своё десятилетие. В каждом два или три високосных года — те, что делятся на 4.',
        columns: ['Годы', 'Високосные'],
        rows: decadeRows,
        note: `${CENTURY_PAST_NO} год високосным не был: он делится на 100, но не на 400 (${CENTURY_PAST_NO} ÷ 400 = ${div(CENTURY_PAST_NO, 400)}). Следующий такой год — ${CENTURY_NO}: високосные ${gapBefore} и ${gapAfter} разделят 8 лет.`,
      },
      {
        heading: 'На какой день недели выпадает 29 февраля',
        intro: `Каждые 4 года 29 февраля сдвигается на ${shift4} дней недели вперёд: 4 × 365 + 1 = ${f.num(fourYears)} день — это ${weeks4} недель и ${shift4} дней.`,
        columns: ['Год', '29 февраля'],
        rows: weekdayRows,
        note: `За 28 лет 29 февраля выпадает на каждый день недели по разу, и цикл повторяется: ${cycleTwin.join(' и ')} — ${wd[weekday(WEEKDAY_FROM, 2, 29)]}. Так будет до ${CENTURY_NO} года, где правило вековых лет сбивает счёт. Если 29 февраля выпадает на выходной (${weekendFeb29.join(', ')}), срок, который заканчивается в этот день, переносится на ближайший рабочий день (ГК, ст. 175).`,
      },
      {
        heading: 'Что меняет 366-й день: деньги и сроки',
        intro: 'Лишний день добавляет году 24 часа, февралю может добавить будний день, а в некоторых нормах права Казахстана меняет расчёт напрямую.',
        columns: ['Что меняется', 'Год в 365 дней', 'Год в 366 дней'],
        text: true,
        rows: [
          ['Часов в году', f.num(365 * 24), f.num(366 * 24)],
          ['Полных недель', `${Math.floor(365 / 7)} и ${365 % 7} день`, `${Math.floor(366 / 7)} и ${366 % 7} дня`],
          ['Новый год начнётся', 'на 1 день недели позже', 'на 2 дня позже'],
          ['Будни (пн–пт) в феврале', `всегда ${febWeekdays(NEXT_YEAR)}`, `20 или 21; в ${LEAP} — ${febWeekdays(LEAP)}`],
          [`Полис ОГПО на ${OGPO_DAYS} дней при премии ${f.money(OGPO_ANNUAL)} в год`, tg(ogpoCommon), tg(ogpoLeap)],
          [`Срок «1 месяц» с ${TERM_FROM_DAY} января истекает`, `28 февраля; в ${NEXT_YEAR} это выходной, поэтому 1 марта`, `29 февраля; в ${LEAP} — ${wd[termLeapDay]}`],
        ],
        note: `1 января ${DEFAULT_YEAR} — ${wd[weekday(DEFAULT_YEAR, 1, 1)]}, ${NEXT_YEAR} — ${wd[weekday(NEXT_YEAR, 1, 1)]}, ${LEAP} — ${wd[jan1Leap]}, а ${LEAP + 1} — уже ${wd[weekday(LEAP + 1, 1, 1)]}. В обычном феврале ровно 4 недели, поэтому будней всегда ${febWeekdays(NEXT_YEAR)}; в ${LEAP} году 29 февраля — ${wd[feb29]}, и будней ${febWeekdays(LEAP)}. Полис ОГПО меньше чем на год стоит годовая премия × дни договора ÷ 365, а в високосный год — ÷ 366 (закон об ОГПО, ст. 19 п. 14): ${f.num(OGPO_ANNUAL)} × ${OGPO_DAYS} ÷ 365 = ${tg(ogpoCommon)} против ${f.num(OGPO_ANNUAL)} × ${OGPO_DAYS} ÷ 366 = ${tg(ogpoLeap)}. ${f.money(OGPO_ANNUAL)} — условная годовая премия, свою посчитает калькулятор ОГПО. Срок в месяцах, который должен закончиться 29, 30 или 31 числа, в феврале истекает в его последний день (ГК, ст. 174 п. 3), а если это выходной — в ближайший рабочий день (ст. 175): 28 февраля ${NEXT_YEAR} — ${wd[termCommonDay]}, поэтому срок истекает в ${wd[weekday(NEXT_YEAR, 3, 1)]} 1 марта. Рабочие дни с праздниками и переносами считает производственный календарь.`,
      },
    ],
    lawHeading: 'Где 29 февраля учитывает закон: ГК РК и закон об ОГПО',
    laws: [
      { act: 'Гражданский кодекс РК (Общая часть)', article: 'ст. 173, ст. 174 п. 1 и 3', what: 'срок начинается на следующий день; срок в годах истекает в тот же месяц и число последнего года, срок в месяцах — в то же число последнего месяца, а если такого числа в месяце нет — в последний день месяца.', doc: GK_DOC },
      { act: 'Гражданский кодекс РК', article: 'ст. 175', what: 'если последний день срока приходится на нерабочий день, срок заканчивается в ближайший следующий за ним рабочий день.', doc: GK_DOC },
      { act: 'Закон РК «Об обязательном страховании гражданско-правовой ответственности владельцев транспортных средств» № 446-II', article: 'ст. 19 п. 14', what: 'договор меньше чем на 12 месяцев: премия = годовая премия × n ÷ N, где n — срок договора в днях, N — 365 дней (в високосный год 366).', doc: OGPO_DOC },
    ],
  };
};
