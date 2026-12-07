import type { PageGuide } from './types';

// Констант года нет: аннуитет и правила досрочного погашения (Закон о банках № 258-VIII ст. 53 п. 7,
// ст. 57 п. 2 пп. 5; ГК ст. 722) от года не зависят — при rollover файл не меняется.
// Логика — копия EarlyRepaymentCalculator.tsx: аннуитет; «сократить срок» — тот же платёж, новый срок
// с округлением вверх и неполным последним платежом; «уменьшить платёж» — тот же срок, новый аннуитет.

// Пример = дефолты калькулятора: остаток 5 000 000 ₸, 16 % годовых, 60 месяцев, досрочно 500 000 ₸
const BALANCE = 5000000;
const RATE = 16;
const MONTHS = 60;
const EXTRA = 500000;

const TABLE_EXTRA = [100000, 250000, 500000, 1000000, 1500000, 2000000, 3000000];
const TABLE_RATES = [7, 12, 16, 20, 25, 30, 40];

function annuity(p: number, r: number, n: number) {
  const pw = Math.pow(1 + r, n);
  return (p * (r * pw)) / (pw - 1);
}

function calc(balance: number, rateAnnual: number, months: number, extra: number) {
  const r = rateAnnual / 100 / 12;
  const pay = annuity(balance, r, months);
  const interest = pay * months - balance;
  const rest = balance - extra;
  // сократить срок
  const term = Math.ceil(Math.log(pay / (pay - r * rest)) / Math.log(1 + r) - 1e-9);
  const k = term - 1;
  const beforeLast = rest * Math.pow(1 + r, k) - (pay * (Math.pow(1 + r, k) - 1)) / r;
  const termInterest = pay * k + beforeLast * (1 + r) - rest;
  // уменьшить платёж
  const newPay = annuity(rest, r, months);
  const payInterest = newPay * months - rest;
  return {
    r, pay, interest, rest, term,
    savedTerm: interest - termInterest, termInterest,
    newPay, payInterest, savedPay: interest - payInterest,
  };
}

export const earlyRepaymentGuide: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const c = calc(BALANCE, RATE, MONTHS, EXTRA);
  const fewer = MONTHS - c.term;
  const months = (m: number) => {
    const y = Math.floor(m / 12);
    const rest = m % 12;
    if (kk) return [y ? `${y} жыл` : '', rest ? `${rest} ай` : ''].filter(Boolean).join(' ') || '0 ай';
    return [y ? `${y} ${y === 1 ? 'год' : y < 5 ? 'года' : 'лет'}` : '', rest ? `${rest} мес.` : ''].filter(Boolean).join(' ') || '0 мес.';
  };
  const rateStr = f.num(c.r * 100, 4);
  const extraRows = TABLE_EXTRA.map((d) => {
    const x = calc(BALANCE, RATE, MONTHS, d);
    return [f.money(d), f.money(x.savedTerm), months(MONTHS - x.term), f.money(x.savedPay), f.money(x.newPay)];
  });
  const rateRows = TABLE_RATES.map((rate) => {
    const x = calc(BALANCE, rate, MONTHS, EXTRA);
    return [`${rate}%`, f.money(x.savedTerm), months(MONTHS - x.term), f.money(x.savedPay), f.money(x.pay)];
  });

  if (kk) {
    return {
      heading: 'Кредитті мерзімінен бұрын өтеу: сандармен мысал',
      intro: `Кредит қалдығы ${f.money(BALANCE)}, жылдық ${RATE}%, аннуитеттік төлемдер, өтеуге ${MONTHS} ай қалды. Қарыз алушы ${f.money(EXTRA)} мерзімінен бұрын енгізеді және екі нұсқаны салыстырады: мерзімді қысқарту немесе төлемді азайту.`,
      steps: [
        { title: 'Қазіргі ай сайынғы төлем', calc: `${f.num(BALANCE)} × ${rateStr}% × (1 + ${rateStr}%)^${MONTHS} ÷ ((1 + ${rateStr}%)^${MONTHS} − 1), айлық мөлшерлеме = ${RATE}% ÷ 12`, value: f.money(c.pay) },
        { title: 'Мерзімінен бұрын өтемесе — артық төлем', calc: `${f.num(c.pay)} × ${MONTHS} − ${f.num(BALANCE)}`, value: f.money(c.interest) },
        { title: 'Енгізгеннен кейінгі қалдық', calc: `${f.num(BALANCE)} − ${f.num(EXTRA)}`, value: f.money(c.rest) },
        { title: '1-нұсқа: мерзімді қысқарту', calc: `төлем сол күйі ${f.money(c.pay)}, ${f.num(c.rest)} ${c.term} айда өтеледі — ${fewer} ай ерте; артық төлем ${f.money(c.termInterest)}`, value: f.money(c.savedTerm), law: '«Банктер туралы» Заң, 53-бап 7-т.' },
        { title: '2-нұсқа: төлемді азайту', calc: `${f.num(c.rest)} сол ${MONTHS} айға — жаңа төлем ${f.money(c.newPay)}; артық төлем ${f.money(c.payInterest)}`, value: f.money(c.savedPay) },
      ],
      result: { label: 'Мерзімді қысқартқанда сыйақыдан үнем', value: f.money(c.savedTerm) },
      note: `Төлемді азайту ${f.money(c.savedPay)} үнем береді — мерзімді қысқартудан ${f.money(c.savedTerm - c.savedPay)} аз, бірақ ай сайынғы төлем ${f.money(c.pay - c.newPay)}-ға төмендейді. Банк жеке тұлғадан мерзімінен бұрын өтегені үшін комиссия да, айыппұл да ала алмайды (53-бап 7-т.), ал сыйақыны тек қарызды пайдаланған нақты күндер үшін есептейді (57-бап 2-т. 5) тт.). Неғұрлым ерте және неғұрлым жоғары мөлшерлемемен енгізсеңіз, соғұрлым көп үнемдейсіз.`,
      tables: [
        {
          heading: 'Мерзімінен бұрын өтеуден қанша үнемдейсіз: енгізілетін сома бойынша кесте',
          intro: `Қалдық ${f.money(BALANCE)}, жылдық ${RATE}%, ${MONTHS} ай қалды, аннуитет: ай сайынғы төлем ${f.money(c.pay)}.`,
          columns: ['Мерзімінен бұрын енгізу', 'Үнем (мерзім)', 'Мерзім қысқарады', 'Үнем (төлем)', 'Жаңа төлем'],
          rows: extraRows,
          note: 'Үнем — кредиттің қалған мерзіміндегі сыйақы бойынша артық төлемнің айырмасы. Нақты сома банк кестесіне және енгізу күніне байланысты: калькулятормен өз деректеріңізді есептеңіз.',
        },
        {
          heading: `Мөлшерлеме пайдаға қалай әсер етеді: ${f.money(EXTRA)} енгізу`,
          intro: `Қалдық ${f.money(BALANCE)}, ${MONTHS} ай қалды, мерзімінен бұрын ${f.money(EXTRA)}. Ипотека әдетте 7–20%, тұтынушылық кредит — 25–40%.`,
          columns: ['Жылдық мөлшерлеме', 'Үнем (мерзім)', 'Мерзім қысқарады', 'Үнем (төлем)', 'Қазіргі төлем'],
          rows: rateRows,
          note: 'Мөлшерлеме неғұрлым жоғары болса, мерзімінен бұрын өтеу соғұрлым тиімді: әр енгізілген теңге сол мөлшерлемемен есептелетін сыйақыны үнемдейді.',
        },
      ],
      lawHeading: 'Нормативтік база: есеп қандай заңдарға негізделген',
      laws: [
        { act: '«Қазақстан Республикасындағы банктер және банк қызметі туралы» ҚР Заңы № 258-VIII', article: '53-бап 7-т.', what: 'банк кәсіпкерлікке байланысты емес жеке тұлғаның қарызын мерзімінен бұрын өтегені үшін комиссия, тұрақсыздық айыбын немесе өзге айыппұл алуға құқылы емес.', doc: 'Z2600000258' },
        { act: '«Қазақстан Республикасындағы банктер және банк қызметі туралы» ҚР Заңы № 258-VIII', article: '57-бап 2-т. 5) тт.', what: 'ішінара немесе толық мерзімінен бұрын өтегенде сыйақы қарызды пайдаланудың нақты күнтізбелік күндері үшін ғана есептеледі.', doc: 'Z2600000258' },
        { act: 'ҚР Азаматтық кодексі (Ерекше бөлім)', article: '722-бап 1-т.', what: 'сыйақы төлеу шартымен берілген заем заем берушінің келісімімен не шартта көзделсе, мерзімінен бұрын қайтарылуы мүмкін.', doc: 'K990000409_' },
      ],
    };
  }

  return {
    heading: 'Досрочное погашение кредита: пример на цифрах',
    intro: `Остаток по кредиту ${f.money(BALANCE)}, ставка ${RATE}% годовых, платежи аннуитетные, до конца ${MONTHS} месяцев. Заёмщик вносит досрочно ${f.money(EXTRA)} и сравнивает два варианта: сократить срок или уменьшить платёж.`,
    steps: [
      { title: 'Ежемесячный платёж сейчас', calc: `${f.num(BALANCE)} × ${rateStr}% × (1 + ${rateStr}%)^${MONTHS} ÷ ((1 + ${rateStr}%)^${MONTHS} − 1), месячная ставка = ${RATE}% ÷ 12`, value: f.money(c.pay) },
      { title: 'Переплата без досрочного погашения', calc: `${f.num(c.pay)} × ${MONTHS} − ${f.num(BALANCE)}`, value: f.money(c.interest) },
      { title: 'Остаток после досрочного взноса', calc: `${f.num(BALANCE)} − ${f.num(EXTRA)}`, value: f.money(c.rest) },
      { title: 'Вариант 1: сократить срок', calc: `платёж прежний, ${f.money(c.pay)}; ${f.num(c.rest)} гасится за ${c.term} мес. — на ${fewer} мес. раньше; переплата ${f.money(c.termInterest)}`, value: f.money(c.savedTerm), law: 'Закон о банках, ст. 53 п. 7' },
      { title: 'Вариант 2: уменьшить платёж', calc: `${f.num(c.rest)} на те же ${MONTHS} мес. — новый платёж ${f.money(c.newPay)}; переплата ${f.money(c.payInterest)}`, value: f.money(c.savedPay) },
    ],
    result: { label: 'Экономия на процентах при сокращении срока', value: f.money(c.savedTerm) },
    note: `Уменьшение платежа экономит ${f.money(c.savedPay)} — на ${f.money(c.savedTerm - c.savedPay)} меньше, чем сокращение срока, зато платёж становится ниже на ${f.money(c.pay - c.newPay)} в месяц. Комиссию и штраф за досрочное погашение банк с физлица брать не вправе (ст. 53 п. 7), а проценты начисляет только за фактические дни пользования займом (ст. 57 п. 2 пп. 5). Чем раньше и чем выше ставка, тем больше экономия.`,
    tables: [
      {
        heading: 'Сколько сэкономите на досрочном погашении: таблица по сумме взноса',
        intro: `Остаток ${f.money(BALANCE)}, ${RATE}% годовых, ${MONTHS} месяцев до конца, аннуитет: платёж ${f.money(c.pay)} в месяц.`,
        columns: ['Досрочный взнос', 'Экономия (срок)', 'Срок короче на', 'Экономия (платёж)', 'Новый платёж'],
        rows: extraRows,
        note: 'Экономия — разница переплаты по процентам за оставшийся срок кредита. Точная сумма зависит от графика банка и даты взноса: посчитайте свои данные в калькуляторе.',
      },
      {
        heading: `Как ставка влияет на выгоду: взнос ${f.money(EXTRA)}`,
        intro: `Остаток ${f.money(BALANCE)}, ${MONTHS} месяцев до конца, досрочно ${f.money(EXTRA)}. Ипотека обычно 7–20%, потребительский кредит — 25–40%.`,
        columns: ['Ставка годовых', 'Экономия (срок)', 'Срок короче на', 'Экономия (платёж)', 'Платёж сейчас'],
        rows: rateRows,
        note: 'Чем выше ставка, тем выгоднее досрочное погашение: каждый внесённый тенге перестаёт обрастать процентами по этой ставке.',
      },
    ],
    laws: [
      { act: 'Закон РК «О банках и банковской деятельности в Республике Казахстан» № 258-VIII', article: 'ст. 53 п. 7', what: 'банк не вправе взимать комиссии, неустойку или иные штрафы за досрочное погашение займа физлица, не связанного с предпринимательством.', doc: 'Z2600000258' },
      { act: 'Закон РК «О банках и банковской деятельности в Республике Казахстан» № 258-VIII', article: 'ст. 57 п. 2 пп. 5', what: 'при частичном или полном досрочном погашении вознаграждение начисляется только за фактические календарные дни пользования займом.', doc: 'Z2600000258' },
      { act: 'Гражданский кодекс РК (Особенная часть)', article: 'ст. 722 п. 1', what: 'заём с условием о вознаграждении может быть возвращён досрочно с согласия займодателя либо если это предусмотрено договором.', doc: 'K990000409_' },
    ],
  };
};
