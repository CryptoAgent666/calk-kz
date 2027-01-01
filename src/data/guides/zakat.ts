import type { PageGuide } from './types';

// ⚠️ Rollover: YEAR и цена золота/серебра (GOLD, SILVER, PRICE_DATE) — та же, что DEFAULT_*_PRICE_PER_GRAM
// в ZakatCalculator.tsx: при обновлении цены в калькуляторе менять и здесь (сверка zk/check.mjs это ловит).
// Правила — фонд «Зекет» ДУМК (zeket.online, прочитано 12.12.2026): нисаб — 85 г золота, закят 2,5% от суммы
// сверх насущных нужд и долгов, когда она пролежала год. Цифры нисаба и цены грамма на самом zeket.online
// устарели (2 706 254 ₸ на главной, 15 500 ₸/г в их калькуляторе) — поэтому в тексте «по цене на дату».
const YEAR = 2027; // ветка rollover-2027: цена золота — та же, что в калькуляторе (обновлять вместе)
const GOLD = 52862; // ₸ за грамм, цена калькулятора по умолчанию
const SILVER = 635;
const PRICE_DATE = '02.12.2026';
const GOLD_NISAB_G = 85;
const SILVER_NISAB_G = 595;
const RATE = 0.025;

// Пример: деньги, золото по весу, товар, долги за год
const CASH = 6_000_000;
const GOLD_G = 20;
const GOODS = 1_500_000;
const DEBTS = 1_000_000;
const TABLE_SAVINGS = [3_000_000, 5_000_000, 10_000_000, 20_000_000, 50_000_000];
const TABLE_PRICES = [45_000, 50_000, GOLD, 55_000, 60_000];
const PRICE_CASE = 5_000_000; // сбережения для таблицы цен

const nisab = (price = GOLD) => GOLD_NISAB_G * price;
/** Закят как в калькуляторе: 2,5% от чистого имущества, если оно не меньше нисаба. */
const zakat = (net: number, price = GOLD) => (net >= nisab(price) ? Math.round(net * RATE) : 0);

const NBSP = String.fromCharCode(160);

// Склейка для телефона: «85 г», «2,5%», «354 дня» не должны рваться на строке.
const glue = (text: string) => text
  .replace(/(\d) (?=\d{3}(?!\d))/g, `$1${NBSP}`)
  .replace(/(\d) (?=(г|грамм|граммы|дня|дней|күн|раз|есе)(?![а-яәіңғүұқөһ]))/g, `$1${NBSP}`)
  .replace(/(\d)-(?=(й|го|ке|ге)(?![а-яәіңғүұқөһ]))/g, '$1‑');
function polish<T>(v: T): T {
  if (typeof v === 'string') return glue(v) as T;
  if (Array.isArray(v)) return v.map(polish) as T;
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([key, val]) => [key, key === 'url' || key === 'doc' ? val : polish(val)])) as T;
  }
  return v;
}

export const zakatGuide: PageGuide = (lang, f) => polish(build(lang, f));

const build: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const n = nisab();
  const goldSum = GOLD_G * GOLD;
  const assets = CASH + goldSum + GOODS;
  const net = assets - DEBTS;
  const z = zakat(net);
  const silverNisab = SILVER_NISAB_G * SILVER;
  const times = Math.round(n / silverNisab);
  const below = kk ? 'Зекет жоқ' : 'Ниже нисаба';
  const savingsRows = TABLE_SAVINGS.map((s) => [f.money(s), zakat(s) ? f.money(zakat(s)) : below]);
  const priceRows = TABLE_PRICES.map((p) => [
    p === GOLD ? `${f.money(p)}*` : f.money(p),
    f.money(nisab(p)),
    zakat(PRICE_CASE, p) ? f.money(zakat(PRICE_CASE, p)) : below,
  ]);

  if (kk) {
    return {
      heading: `${YEAR} жылы зекет қанша: сандармен мысал`,
      intro: `Ай жылы (354 күн) бойы адамның қолында: қолма-қол және депозитте ${f.money(CASH)}, ${GOLD_G} г алтын әшекей, сатуға арналған тауар ${f.money(GOODS)}; осы жылы қайтаратын қарызы — ${f.money(DEBTS)}. Алтын бағасы — грамына ${f.money(GOLD)} (калькулятордағы ${PRICE_DATE} бағасы).`,
      steps: [
        { title: 'Нисаб — 85 г алтын', calc: `85 × ${f.num(GOLD)}`, value: f.money(n) },
        { title: `${GOLD_G} г алтын`, calc: `${GOLD_G} × ${f.num(GOLD)}`, value: f.money(goldSum) },
        { title: 'Мүлік барлығы', calc: `${f.num(CASH)} + ${f.num(goldSum)} + ${f.num(GOODS)}`, value: f.money(assets) },
        { title: 'Қарызды шегергенде — нисабтан көп', calc: `${f.num(assets)} − ${f.num(DEBTS)}`, value: f.money(net) },
        { title: 'Зекет 2,5%', calc: `${f.num(net)} × 2,5%`, value: f.money(z) },
      ],
      result: { label: 'Жылдық зекет', value: f.money(z) },
      note: `Зекет мүлік күнделікті қажеттіліктер мен қарыздардан тыс нисабтан кем болмаса және бір жыл тұрса ғана парыз. Тұрғын үй, өзіңіз мінетін көлік, жиһаз, киім есепке алынбайды. Ипотека мен ұзақ мерзімді несиеден қалған қарыздың бәрі емес, тек алдағы 12 айдың төлемдері шегеріледі. Нисаб ҚМДБ «Зекет» қоры сияқты алтынмен есептеледі; күміспен (595 г × ${f.num(SILVER)} = ${f.money(silverNisab)}) шек шамамен ${times} есе төмен болар еді.`,
      tables: [
        {
          heading: 'Әртүрлі жинақтан зекет',
          intro: `Тек ақша, қарыз жоқ, нисаб — ${f.money(n)}.`,
          columns: ['Жинақ', 'Зекет'],
          rows: savingsRows,
        },
        {
          heading: 'Алтын бағасына қарай нисаб',
          intro: `Нисаб — 85 г алтынның құны, сондықтан баға өзгерсе, шек те өзгереді. Үшінші баған — ${f.money(PRICE_CASE)} жинақтан зекет.`,
          columns: ['1 г алтын', 'Нисаб', 'Зекет'],
          rows: priceRows,
          note: `* Калькулятордағы ${PRICE_DATE} бағасы. Жыл толған күнгі баға бойынша есептеңіз: 23.10.2026 алтын 58 814 ₸ тұрды, нисаб 4 999 190 ₸ болатын.`,
        },
        {
          heading: 'Зекетке не кіреді, не кірмейді',
          columns: ['Не', 'Есептеу'],
          text: true,
          rows: [
            ['Қолма-қол ақша, карталар мен депозиттердегі ақша', 'Иә'],
            ['Алтын мен күміс, оның ішінде әшекейлер (ханафи мәзһабы бойынша)', 'Иә, грамм × бағасы'],
            ['Сатуға арналған тауар', 'Иә, қазіргі құнымен'],
            ['Тұрғын үй, өз көлігіңіз, жиһаз, киім', 'Жоқ'],
            ['Осы жылы төлейтін қарыздар', 'Шегеріледі'],
            ['Ипотека және ұзақ мерзімді несиелер', 'Тек 12 айдың төлемі шегеріледі'],
          ],
        },
      ],
      lawHeading: 'Дереккөздер',
      laws: [
        { act: 'ҚМДБ «Зекет және қайырымдылық» қоры', article: 'Нисаб мөлшері', what: 'Нисаб — 85 г алтын; қажеттіліктер мен қарыздан тыс жинақ нисабқа жетіп, бір жыл тұрса, 2,5% зекет беріледі.', url: 'https://zeket.online/' },
        { act: 'Қазақстан мұсылмандары діни басқармасы', article: 'muftyat.kz', what: 'Зекет, пітір және фидия бойынша ҚМДБ түсіндірмелері.', url: 'https://www.muftyat.kz/' },
      ],
    };
  }

  return {
    heading: `Сколько платить закят в ${YEAR} году: пример на цифрах`,
    intro: `У человека целый лунный год (354 дня) лежали: наличными и на депозите ${f.money(CASH)}, золотые украшения ${GOLD_G} г, товар для продажи на ${f.money(GOODS)}; долг к возврату в этом году — ${f.money(DEBTS)}. Золото — по ${f.money(GOLD)} за грамм (цена калькулятора на ${PRICE_DATE}).`,
    steps: [
      { title: 'Нисаб — 85 г золота', calc: `85 × ${f.num(GOLD)}`, value: f.money(n) },
      { title: `Золото ${GOLD_G} г`, calc: `${GOLD_G} × ${f.num(GOLD)}`, value: f.money(goldSum) },
      { title: 'Всё имущество', calc: `${f.num(CASH)} + ${f.num(goldSum)} + ${f.num(GOODS)}`, value: f.money(assets) },
      { title: 'За вычетом долга — больше нисаба', calc: `${f.num(assets)} − ${f.num(DEBTS)}`, value: f.money(net) },
      { title: 'Закят 2,5%', calc: `${f.num(net)} × 2,5%`, value: f.money(z) },
    ],
    result: { label: 'Закят за год', value: f.money(z) },
    note: `Закят обязателен, только если имущество сверх насущных нужд и долгов не меньше нисаба и пролежало год. Жильё, машина для себя, мебель и одежда не учитываются. По ипотеке и долгосрочным кредитам вычитают не весь остаток, а только платежи за ближайшие 12 месяцев. Нисаб считается по золоту, как в фонде «Зекет» ДУМК; по серебру (595 г × ${f.num(SILVER)} = ${f.money(silverNisab)}) порог был бы примерно в ${times} раз ниже.`,
    tables: [
      {
        heading: 'Закят с разных сбережений',
        intro: `Только деньги, долгов нет, нисаб — ${f.money(n)}.`,
        columns: ['Сбережения', 'Закят'],
        rows: savingsRows,
      },
      {
        heading: 'Нисаб при разной цене золота',
        intro: `Нисаб — стоимость 85 г золота, поэтому он меняется вместе с ценой. Третья колонка — закят со сбережений ${f.money(PRICE_CASE)}.`,
        columns: ['1 г золота', 'Нисаб', 'Закят'],
        rows: priceRows,
        note: `* Цена калькулятора на ${PRICE_DATE}. Считайте по цене на день, когда истёк год: 23.10.2026 золото стоило 58 814 ₸, нисаб был 4 999 190 ₸.`,
      },
      {
        heading: 'Что учитывать в закяте, а что нет',
        columns: ['Что', 'Учитывать'],
        text: true,
        rows: [
          ['Наличные, деньги на картах и депозитах', 'Да'],
          ['Золото и серебро, в том числе украшения (по ханафитскому мазхабу)', 'Да, граммы × цена'],
          ['Товар для продажи', 'Да, по текущей стоимости'],
          ['Жильё, своя машина, мебель, одежда', 'Нет'],
          ['Долги к оплате в этом году', 'Вычитаются'],
          ['Ипотека и долгосрочные кредиты', 'Вычитают только платежи за 12 месяцев'],
        ],
      },
    ],
    lawHeading: 'Источники',
    laws: [
      { act: 'Фонд «Зекет және қайырымдылық» ДУМК', article: 'Размер нисаба', what: 'Нисаб — 85 г золота; если сбережения сверх нужд и долгов достигли нисаба и пролежали год, с них отдают 2,5%.', url: 'https://zeket.online/' },
      { act: 'Духовное управление мусульман Казахстана', article: 'muftyat.kz', what: 'Разъяснения ДУМК о закяте, фитр-садака и фидия.', url: 'https://www.muftyat.kz/' },
    ],
  };
};
