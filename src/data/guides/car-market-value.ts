import type { PageGuide } from './types';
import {
  AWD, CARS, carAds, carEstimate, carOf, carPrice, kmRate, LEVEL, MANUAL, TOTAL_LOSS, TRADE_IN, typicalKm, yearIndex,
} from '../carPrices';

/** Пример: Camry 2021 года с пробегом выше обычного и вмятиной на двери */
const SAMPLE = { id: 'toyota-camry', year: 2021, km: 130_000, repair: 300_000 };
/** Машина для таблицы «где продать» и поправок */
const TEN = 10_000_000;

const SEDANS = [
  'toyota-camry', 'toyota-corolla', 'hyundai-elantra', 'hyundai-sonata', 'hyundai-accent', 'hyundai-solaris', 'kia-rio', 'kia-cerato', 'kia-k5',
  'chevrolet-cobalt', 'chevrolet-nexia', 'lada-granta', 'lada-vesta', 'volkswagen-polo', 'skoda-octavia', 'skoda-rapid',
];
const SUVS = [
  'hyundai-creta', 'hyundai-tucson', 'hyundai-santa-fe', 'kia-sportage', 'kia-sorento', 'toyota-rav4', 'toyota-highlander',
  'toyota-land-cruiser-prado', 'nissan-qashqai', 'nissan-x-trail', 'mitsubishi-outlander', 'renault-duster', 'subaru-forester', 'lexus-rx', 'bmw-x5',
];
const CHINESE = [
  'chery-tiggo-2-pro', 'chery-tiggo-4-pro', 'chery-tiggo-7-pro', 'chery-tiggo-8-pro', 'haval-jolion', 'haval-m6', 'changan-cs55plus', 'jac-j7',
];
const YEARS = [2023, 2020, 2016, 2012];
const NEW_YEARS = [2025, 2024, 2023, 2022];
const AGE_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2018, 2016, 2014, 2012, 2010, 2008, 2006];

const NB = '\u00A0';
const SHY = '\u00AD';
/** Мягкие переносы, чтобы узкие столбцы помещались на телефоне */
const shy = (t: string) => t.split('|').join(SHY);
/** Длинные имена моделей: перенос по слогам на телефоне */
const NAMES: Record<string, string> = {
  'toyota-land-cruiser-prado': 'Toyota LC Prado',
  'toyota-highlander': 'Toyota High|lander',
  'mitsubishi-outlander': 'Mitsu|bishi Out|lander',
  'volkswagen-polo': 'Volks|wagen Polo',
  'chevrolet-cobalt': 'Chev|rolet Cobalt',
  'chevrolet-nexia': 'Chev|rolet Nexia',
  'changan-cs55plus': 'Chan|gan CS55|Plus',
};

export const carMarketValueGuide: PageGuide = (lang, f) => {
  const car = carOf(SAMPLE.id)!;
  const base = carPrice(car, SAMPLE.year)!;
  const round = (n: number) => Math.round(n / 10_000) * 10_000;
  const r = carEstimate({ base, year: SAMPLE.year, km: SAMPLE.km, car, gear: car.gear, drive: car.drive, level: 'usual', repair: SAMPLE.repair });
  const usual = typicalKm(SAMPLE.year);
  const mln = (n: number, digits = 1) => f.num(n / 1_000_000, digits);
  const price = (id: string, year: number) => {
    const c = carOf(id)!;
    const p = carPrice(c, year);
    return p === undefined ? '—' : mln(p);
  };
  const nameOf = (id: string) => {
    const c = carOf(id)!;
    return shy(NAMES[id] ?? `${c.brand} ${c.name}`);
  };
  const priceRows = (ids: string[], years: number[]) => ids.map((id) => [nameOf(id), ...years.map((y) => price(id, y))]);
  /** Насколько машина 2020 года дешевле такой же 2025 года; только модели, где есть объявления обоих лет */
  const drops = CARS
    .map((c) => ({ c, from: carPrice(c, 2025), to: carPrice(c, 2020) }))
    .filter((x) => x.from && x.to && carAds(x.c, 2025) > 2 && carAds(x.c, 2020) > 2)
    .map((x) => [nameOf(x.c.id), mln(x.from!), mln(x.to!), `−${f.num((1 - x.to! / x.from!) * 100)}%`, 1 - x.to! / x.from!] as const)
    .sort((a, b) => a[4] - b[4])
    .map((x) => [x[0], x[1], x[2], x[3]]);
  const ageRows = AGE_YEARS.map((y) => [String(y), `${f.num(yearIndex(y) * 100)}%`, f.num(typicalKm(y) / 1000)]);
  const effect = (share: number) => `${share > 0 ? '+' : '−'}${f.num(Math.abs(share) * TEN)}${NB}₸`;
  const pct = (share: number, digits = 1) => `${share > 0 ? '+' : '−'}${f.num(Math.abs(share) * 100, digits)}%`;
  const span = (low: number, high: number) => `${mln(TEN * low)}–${mln(TEN * high)}`;
  const kmStep = [2022, 2018, 2012].map((y) => kmRate(y));

  if (lang === 'kk') {
    return {
      heading: 'Көліктің нарықтық құны қалай есептеледі: санмен мысал',
      intro: `${SAMPLE.year} жылғы Toyota Camry, жүрісі ${f.num(SAMPLE.km)} км. Есігінде майысқан жері бар, жөндеуі ${f.money(SAMPLE.repair)} тұрады.`,
      steps: [
        { title: 'Осындай көліктердің бағасы', calc: `${SAMPLE.year} жылғы ${carAds(car, SAMPLE.year)} хабарландырудың ортасы`, value: f.money(base) },
        { title: 'Жүріс әдеттегіден көп', calc: `${f.num(SAMPLE.km)} − ${f.num(usual)} = ${f.num(SAMPLE.km - usual)} км, әр 10 000 км үшін −${f.num(kmRate(SAMPLE.year) * 100, 1)}%`, value: `−${f.money(-round(r.kmDiff))}` },
        { title: 'Жөндеу', calc: 'шеберхана есебі бойынша толық шегереміз', value: `−${f.money(SAMPLE.repair)}` },
      ],
      result: { label: 'Хабарландыруға қоятын баға', value: f.money(round(r.price)) },
      note: `Осындай көліктердің жартысы ${mln(r.low)}–${mln(r.high)} млн ₸ аралығында тұр. Трейд-инде автосалон шамамен ${mln(r.tradeLow)}–${mln(r.tradeHigh)} млн ₸ ұсынады.`,
      tables: [
        {
          heading: 'Седандар мен хэтчбектер: жылы бойынша баға',
          intro: 'Mycar.kz пен Aster.kz хабарландыруларының ортасы, 2026 жылғы 27 желтоқсан, млн ₸.',
          columns: ['Модель', ...YEARS.map(String)],
          rows: priceRows(SEDANS, YEARS),
          note: 'Жүрісі — сол жылға әдеттегідей, қорабы — модельде жиі кездесетіні: Granta, Vesta, Octavia, Rapid — механика, қалғандары — автомат. Сызықша — бұл жылғы хабарландыру аз.',
        },
        {
          heading: 'Кроссоверлер мен жол талғамайтындар: жылы бойынша баға',
          intro: 'Сол екі сайттың хабарландырулары, млн ₸.',
          columns: ['Модель', ...YEARS.map(String)],
          rows: priceRows(SUVS, YEARS),
          note: 'Жетегі — модельде жиі кездесетіні: RAV4, Tucson, Santa Fe, Outlander, Forester — толық, Creta мен Qashqai — алдыңғы.',
        },
        {
          heading: 'Қытай көліктері: жылы бойынша баға',
          intro: 'Сол екі сайттың хабарландырулары, млн ₸.',
          columns: ['Модель', ...NEW_YEARS.map(String)],
          rows: priceRows(CHINESE, NEW_YEARS),
        },
        {
          heading: 'Көлік жасына қарай бағасының қаншасын сақтайды',
          intro: '2026 жылғы көлік бағасының үлесі, кестедегі барлық модель бойынша. Оң жақта — осы жылдың әдеттегі жүрісі.',
          columns: ['Жылы', 'Баға қалды', shy('Жүріс, мың км')],
          rows: ageRows,
          note: '2026 жылғы көліктер хабарландыруда жаңасына жақын бағамен тұр: көбінің жүрісі 10 мың км-ден аз. Қымбаттау модельдер мен алғашқы екі жылда төмендеу күштірек болуы мүмкін.',
        },
        {
          heading: 'Қай модель бағасын жақсы сақтайды',
          intro: '2025 және 2020 жылғы бірдей модельдің бүгінгі бағасы, млн ₸.',
          columns: ['Модель', '2025', '2020', shy('Айырма')],
          rows: drops,
          note: 'Бұл жылдардың арасында кейбір модельдің буыны ауысты, мысалы Camry: айырмаға жаңа буынның бағасы да кіреді.',
        },
        {
          heading: 'Бағаға не әсер етеді',
          intro: 'Моделі мен жылы бірдей хабарландыруларды салыстырдық. Теңгемен — 10 млн ₸ тұратын көлікке.',
          columns: ['Не өзгереді', 'Бағаға әсері', shy('10 млн-дық көлікке')],
          rows: [
            ['Артық 10 000 км, 2021–2026 ж.', pct(-kmStep[0], 1), effect(-kmStep[0])],
            ['Артық 10 000 км, 2015–2020 ж.', pct(-kmStep[1], 2), effect(-kmStep[1])],
            ['Артық 10 000 км, 2014 ж. және одан ескі', pct(-kmStep[2], 1), effect(-kmStep[2])],
            [shy('Автомат орнына меха|ника'), pct(MANUAL - 1), effect(MANUAL - 1)],
            ['Толық жетек', pct(AWD - 1), effect(AWD - 1)],
            [shy('Күйі немесе жинақта|лымы нашар'), pct(LEVEL.worse.k - 1, 0), effect(LEVEL.worse.k - 1)],
            [shy('Күйі немесе жинақта|лымы жақсы'), pct(LEVEL.better.k - 1, 0), effect(LEVEL.better.k - 1)],
            ['Алматы немесе Астана', 'айырма жоқ', '—'],
          ],
          note: 'Облыстарда бірдей көлік шамамен 3% қымбат тұр, бірақ айырма аз, сондықтан калькулятор қаланы сұрамайды.',
          text: true,
        },
        {
          heading: 'Өзіңіз сату ма, трейд-ин бе',
          intro: 'Нарықта 10 млн ₸ тұратын көлік, млн ₸.',
          columns: ['Қалай сатасыз', 'Қанша аласыз', 'Неге назар аудару керек'],
          rows: [
            ['Өзіңіз, асықпай', span(1, LEVEL.usual.high), 'қарауға шығу, сауда, рәсімдеу — өзіңізден'],
            ['Өзіңіз, тез', span(LEVEL.usual.low, 1), shy('осындай көліктер|дің төрттен бірі одан да арзан тұр')],
            [shy('Трейд-ин, авто|салон'), span(TRADE_IN.low, TRADE_IN.high), 'ақша бірден, жаңа көлікке жеңілдік осы шығынды жаба ма — есептеңіз'],
          ],
          note: 'Трейд-ин жеңілдігі — Finratings.kz есебі бойынша 7–20%, 2026 жылғы маусым. Нақты соманы екі-үш автосалоннан сұраңыз: ұсыныстар әртүрлі.',
          text: true,
        },
        {
          heading: 'Бағалаушының есебі қашан керек',
          columns: ['Жағдай', 'Есеп керек пе'],
          rows: [
            ['Көлікті жеке адамға сатасыз', 'жоқ, бағаны екеуіңіз келісесіз'],
            ['Көлікті кепілге қойып несие аласыз', 'банк шешеді, өтінім бермей тұрып сұраңыз'],
            [shy('Сот орындау|шысының бағасымен келіспейсіз'), 'иә, заң міндеттейді'],
            ['Мұраға қалған көлікті бір жыл өтпей сатасыз', shy('иә: есептегі баға салық|ты азайтады')],
            [shy('Сақтандыру|шы қарап шыққаннан кейін 5 жұмыс күнінде зиянды есептемеді'), shy('бағалаушы жалдауға болады, ақысын сақтанды|рушы қайтарады')],
          ],
          note: 'Есеп бағасы — Алматыдағы бір бағалау компаниясында жеңіл көлікке 20 000 ₸-ден, 1 күн (2026 жылғы қараша). Есеп 3 жұмыс күнінде қаржылық есептілік депозитарийіне тіркеледі.',
          text: true,
        },
      ],
      laws: [
        { act: '«Бағалау қызметі туралы» ҚР Заңы', article: '6-бап', what: 'бағалау қашан міндетті, қашан өз қалауыңызбен', doc: 'Z1800000133' },
        { act: '«Бағалау қызметі туралы» ҚР Заңы', article: '9-бап', what: 'бағалау есебі, оны депозитарийге тіркеу және баға мәміле үшін ұсыныс екені', doc: 'Z1800000133' },
        { act: 'Бағалау стандарттары, № 519 бұйрық', article: '6-тармақ', what: 'нарықтық құн деген не', doc: 'V1800016971' },
        { act: 'Ұлттық Банктің № 14 қаулысы', article: 'Қағидалардың 9-тармағы', what: `жөндеу нарықтық бағаның ${f.num(TOTAL_LOSS * 100)}%-ынан қымбат болса, көлік жойылған деп саналады`, doc: 'V1600013460' },
        { act: 'Көлік иелерінің жауапкершілігін міндетті сақтандыру туралы заң', article: '22-бап', what: 'сақтандырушы зиянды мерзімінде есептемесе, бағалаушы жалдау құқығы', doc: 'Z030000446_' },
        { act: 'ҚР Салық кодексі', article: '382, 384-баптар', what: 'есепке қойылғанына бір жыл толмаған көлікті сатудан салық', doc: 'K2500000214' },
      ],
    };
  }

  return {
    heading: 'Как считается рыночная стоимость авто: пример на цифрах',
    intro: `Toyota Camry ${SAMPLE.year} года с пробегом ${f.num(SAMPLE.km)} км. На двери вмятина, ремонт стоит ${f.money(SAMPLE.repair)}.`,
    steps: [
      { title: 'Цена таких же машин', calc: `середина ${carAds(car, SAMPLE.year)} объявлений ${SAMPLE.year} года`, value: f.money(base) },
      { title: 'Пробег больше обычного', calc: `${f.num(SAMPLE.km)} − ${f.num(usual)} = ${f.num(SAMPLE.km - usual)} км, −${f.num(kmRate(SAMPLE.year) * 100, 1)}% за каждые 10 000 км`, value: `−${f.money(-round(r.kmDiff))}` },
      { title: 'Ремонт', calc: 'вычитаем целиком, по смете мастерской', value: `−${f.money(SAMPLE.repair)}` },
    ],
    result: { label: 'Цена для объявления', value: f.money(round(r.price)) },
    note: `Половина таких машин стоит от ${mln(r.low)} до ${mln(r.high)} млн ₸. По трейд-ину автосалон предложит примерно ${mln(r.tradeLow)}–${mln(r.tradeHigh)} млн ₸.`,
    tables: [
      {
        heading: 'Седаны и хэтчбеки: цены по годам',
        intro: 'Середина объявлений Mycar.kz и Aster.kz на 27 декабря 2026 года, млн ₸.',
        columns: ['Модель', ...YEARS.map(String)],
        rows: priceRows(SEDANS, YEARS),
        note: 'Пробег обычный для своего года, коробка — самая частая у модели: у Granta, Vesta, Octavia и Rapid механика, у остальных автомат. Прочерк — объявлений этого года мало.',
      },
      {
        heading: 'Кроссоверы и внедорожники: цены по годам',
        intro: 'Объявления тех же сайтов, млн ₸.',
        columns: ['Модель', ...YEARS.map(String)],
        rows: priceRows(SUVS, YEARS),
        note: 'Привод — самый частый у модели: у RAV4, Tucson, Santa Fe, Outlander и Forester полный, у Creta и Qashqai передний.',
      },
      {
        heading: 'Китайские машины: цены по годам',
        intro: 'Объявления тех же сайтов, млн ₸.',
        columns: ['Модель', ...NEW_YEARS.map(String)],
        rows: priceRows(CHINESE, NEW_YEARS),
      },
      {
        heading: 'Сколько цены остаётся с возрастом',
        intro: 'Доля от цены машины 2026 года, в среднем по всем моделям таблиц. Справа — обычный пробег машин этого года.',
        columns: ['Год', 'Осталось', shy('Пробег, тыс. км')],
        rows: ageRows,
        note: 'Машины 2026 года стоят в объявлениях почти как новые: у большинства пробег меньше 10 тыс. км. У дорогих моделей цена обычно падает быстрее среднего.',
      },
      {
        heading: 'Какие модели лучше держат цену',
        intro: 'Сколько сегодня стоят машины 2025 и 2020 года одной модели, млн ₸.',
        columns: ['Модель', '2025', '2020', shy('Раз|ница')],
        rows: drops,
        note: 'У некоторых моделей между этими годами сменилось поколение, например у Camry: в разницу входит и цена нового поколения.',
      },
      {
        heading: 'Что меняет цену',
        intro: 'Мы сравнили объявления одной модели и одного года. Суммы — для машины за 10 млн ₸.',
        columns: ['Что отличается', 'Цена', shy('Для машины за 10 млн')],
        rows: [
          ['Лишние 10 000 км, 2021–2026 год', pct(-kmStep[0], 1), effect(-kmStep[0])],
          ['Лишние 10 000 км, 2015–2020 год', pct(-kmStep[1], 2), effect(-kmStep[1])],
          ['Лишние 10 000 км, 2014 год и старше', pct(-kmStep[2], 1), effect(-kmStep[2])],
          [shy('Механика вместо авто|мата'), pct(MANUAL - 1), effect(MANUAL - 1)],
          ['Полный привод', pct(AWD - 1), effect(AWD - 1)],
          [shy('Состояние или комплек|тация хуже'), pct(LEVEL.worse.k - 1, 0), effect(LEVEL.worse.k - 1)],
          [shy('Состояние или комплек|тация лучше'), pct(LEVEL.better.k - 1, 0), effect(LEVEL.better.k - 1)],
          ['Алматы или Астана', 'разницы нет', '—'],
        ],
        note: 'В областях такая же машина стоит примерно на 3% дороже. Разница небольшая, поэтому калькулятор не спрашивает город.',
        text: true,
      },
      {
        heading: 'Продать самому или сдать в трейд-ин',
        intro: 'Машина, которая на рынке стоит 10 млн ₸. Суммы в млн ₸.',
        columns: ['Как продаёте', 'Сколько получите', 'На что смотреть'],
        rows: [
          ['Сами, без спешки', span(1, LEVEL.usual.high), 'показы, торг и оформление на вас'],
          ['Сами, быстро', span(LEVEL.usual.low, 1), 'четверть таких машин стоит ещё дешевле'],
          [shy('Трейд-ин в авто|салоне'), span(TRADE_IN.low, TRADE_IN.high), 'деньги сразу; проверьте, покрывает ли скидка на новую машину эту потерю'],
        ],
        note: 'Скидка трейд-ина 7–20% — расчёт Finratings.kz, июнь 2026 года. Точную сумму спросите в двух-трёх автосалонах: предложения отличаются.',
        text: true,
      },
      {
        heading: 'Когда нужен отчёт оценщика',
        columns: ['Ситуация', 'Нужен ли отчёт'],
        rows: [
          ['Продаёте машину частному лицу', 'нет, о цене вы договариваетесь сами'],
          ['Берёте кредит под залог машины', 'решает банк, спросите до подачи заявки'],
          ['Не согласны с ценой судебного исполнителя', 'да, этого требует закон'],
          ['Продаёте машину из наследства, года ещё не прошло', 'да: цена из отчёта уменьшит налог'],
          ['Страховая не посчитала ущерб за 5 рабочих дней после осмотра', 'можно нанять оценщика, его услуги оплатит страховая'],
        ],
        note: 'Цена отчёта на легковую машину — от 20 000 ₸, срок 1 день: прайс одной оценочной компании Алматы, ноябрь 2026 года. Отчёт за 3 рабочих дня регистрируют в депозитарии финансовой отчётности.',
        text: true,
      },
    ],
    laws: [
      { act: 'Закон РК «Об оценочной деятельности»', article: 'ст. 6', what: 'когда оценка обязательна, а когда — по вашему желанию', doc: 'Z1800000133' },
      { act: 'Закон РК «Об оценочной деятельности»', article: 'ст. 9', what: 'отчёт об оценке, его регистрация в депозитарии; цена в отчёте — рекомендация для сделки', doc: 'Z1800000133' },
      { act: 'Стандарты оценки, приказ № 519', article: 'п. 6', what: 'что такое рыночная стоимость', doc: 'V1800016971' },
      { act: 'Постановление Нацбанка № 14', article: 'п. 9 Правил', what: `если ремонт дороже ${f.num(TOTAL_LOSS * 100)}% рыночной стоимости, машину признают уничтоженной`, doc: 'V1600013460' },
      { act: 'Закон РК об обязательном страховании автовладельцев', article: 'ст. 22', what: 'право нанять оценщика, если страховая не посчитала ущерб в срок', doc: 'Z030000446_' },
      { act: 'Налоговый кодекс РК', article: 'ст. 382, 384', what: 'налог с продажи машины, если со дня регистрации не прошёл год', doc: 'K2500000214' },
    ],
  };
};
