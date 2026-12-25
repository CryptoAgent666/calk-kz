import type { PageGuide } from './types';
import { cutRoll, EXAMPLE, GLUE, gluePacks, LABOUR, perimeterFromFloor, ROLLS, TRIM, wallpaperFor, type Pattern } from '../wallpaperData';

// Размеры рулонов, цены и раскрой — в data/wallpaperData.ts, общие с калькулятором.
//
// Прочитано 26.12.2026:
// - СП РК 2.04-108-2014: п. 4.4.1.4 (не ниже 10 °C, влажность до 60%), п. 4.4.2.7 (влажность стен до 8%), п. 4.4.4.13 (стыки, где рисунок
//   не сходится, — в углах и за шторами), п. 4.4.4.14 (до высыхания без сквозняков и солнца, 20–23 °C);
// - Закон «О защите прав потребителей» (Z100000274_), ст. 30 п. 1: возврат в течение 14 календарных дней; обоев среди исключений нет;
// - ГОСТ 6810-2002, п. 4.6 и прил. В; oboi-palitra.ru/advice/rapport — памятка фабрики: к каждой полосе прибавляют целый раппорт;
// - sadi.kz: шпаклёвка стен под обои 1 850–2 200 ₸/м²; 12.kz: грунтовка 10 л — 2 750–6 990 ₸.
const FLOORS = [6, 9, 10, 12, 14, 15, 16, 18, 20, 25, 30, 40];
const ROLL_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const HEIGHTS = [2.4, 2.5, 2.7, 3, 3.2, 3.3, 3.5, 4];
const REPEATS: [Pattern, number][] = [['none', 0], ['straight', 0.32], ['straight', 0.53], ['straight', 0.64], ['offset', 0.64]];
const REPEAT_HEIGHTS = [2.7, 3, 3.1, 3.2];
// Комнаты, где клеят обои: жилые, кухня, прихожая, м²
const FLATS: [number, number[]][] = [[40, [18, 9, 5]], [60, [18, 13, 10, 8]], [80, [20, 14, 12, 11, 10]]];
const PRICES = { paper: [1_150, 3_550], vinylNarrow: [2_950, 4_500], wide: [9_700, 14_900], long: [10_200, 16_300] };
const VINYL_NARROW = 3_650;
const FLEECE_WORK = 1_350;
const VINYL_WORK = 1_450;
const STRIP_OLD = 515;
const PUTTY = [1_850, 2_200];
const PRIMER = [2_750, 6_990];
const GLUE_PRICES = [1_750, 2_540];

const SP_URL = 'https://new-shop.ksm.kz/media/egfntd/ntdgo/SP_RK_2.04-108-2014.pdf';
const GOST_URL = 'https://meganorm.ru/Data1/40/40624/index.htm';
const PRICE_URL = 'https://12.kz/catalog/oboi/rulonnye-oboi/';
const LABOUR_URL = 'https://sadi.kz/rascenki/shtukaturnye-malyarnye/almaty';

const NBSP = String.fromCharCode(160);
const SHY = String.fromCharCode(173);
// Склейка для телефона: «2,7 м», «64 см», «ст. 30» не должны рваться на строке.
const glue = (text: string) => text
  .replace(/(ст\.|п\.|№|×|÷|≈) (?=\d)/g, `$1${NBSP}`)
  .replace(/(\d) (?=(₸|тыс|мың|м²|м(?![а-яәіңғүұқөһ])|см|г(?![а-яәіңғүұқөһ])|°C|рулон|орам|полос|жолақ|пач|қап|×|÷))/g, `$1${NBSP}`)
  .replace(/(\d)-(?=[а-яәіңғүұқөһ])/g, '$1‑');
function polish<T>(v: T): T {
  if (typeof v === 'string') return glue(v) as T;
  if (Array.isArray(v)) return v.map(polish) as T;
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([key, val]) => [key, key === 'url' || key === 'doc' ? val : polish(val)])) as T;
  }
  return v;
}
const shy = (text: string) => text.split('|').join(SHY);

export const wallpaperGuide: PageGuide = (lang, f) => polish(build(lang, f));

const build: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const n = (x: number) => f.num(x);
  const m = (x: number) => f.money(x);
  const d = (x: number, digits = 2) => {
    const s = f.num(x, digits);
    return s.includes(',') ? s.replace(/0+$/, '').replace(/,$/, '') : s;
  };
  const span = ([a, b]: number[]) => `${n(a)}–${n(b)}`;
  const { wide, narrow, long } = ROLLS;
  const { length: L, width: W, height: H } = EXAMPLE;

  const P = 2 * (L + W);
  const area = P * H;
  const a = wallpaperFor(P, H, wide)!;
  const b = wallpaperFor(P, H, narrow)!;
  const c = wallpaperFor(P, H, long)!;
  const packs = gluePacks(area);
  const paper = a.rolls * wide.price;
  const material = paper + packs * GLUE.price;
  const work = area * LABOUR;
  const m2 = (r: { width: number; length: number }) => r.width * r.length;
  const openings = 0.9 * 2 + 1.5 * 1.4; // дверь и окно, м²
  const naiveWide = Math.ceil((area - openings) / m2(wide));
  const naiveNarrow = Math.ceil((area - openings) / m2(narrow));
  const maxHeight = wide.length / 3 - TRIM;

  const floorRows = FLOORS.map((s) => {
    const p = perimeterFromFloor(s);
    return [`${s} м²`, `${d(p, 1)} м`, n(wallpaperFor(p, H, wide)!.rolls), n(wallpaperFor(p, H, narrow)!.rolls)];
  });
  const flatRows = FLATS.map(([size, rooms]) => {
    const sum = (r: typeof wide) => rooms.reduce((acc, s) => acc + wallpaperFor(perimeterFromFloor(s), H, r)!.rolls, 0);
    return [`${size} м²`, n(sum(wide)), n(sum(narrow)), m(sum(wide) * wide.price)];
  });
  const squareRows = ROLL_COUNTS.map((k) => {
    const cell = (r: typeof wide, strips: number) => `${d(k * m2(r), 1)} (${d(k * strips * r.width * H, 1)})`;
    return [n(k), cell(wide, a.most), cell(narrow, b.most)];
  });
  const heightRows = HEIGHTS.map((h) => [`${d(h)} м`, ...[10.05, 15, 25].map((len) => n(cutRoll(h, { width: 1, length: len }, 'none', 0)!.most))]);
  const repeatRows = REPEATS.map(([p, r]) => [
    p === 'none' ? (kk ? 'Суретсіз' : 'Без рисунка') : p === 'offset' ? `${r * 100}/${r * 50}` : `${r * 100} см`,
    ...REPEAT_HEIGHTS.map((h) => n(wallpaperFor(P, h, wide, p, r)!.rolls)),
  ]);
  const r27 = cutRoll(H, wide, 'straight', EXAMPLE.repeat)!;
  const r32 = wallpaperFor(P, 3.2, wide, 'straight', EXAMPLE.repeat)!;

  if (kk) {
    return {
      heading: 'Бөлмеге қанша тұсқағаз керек: 18 м² мысалында есептеу',
      intro: `Бөлме ${d(L)} × ${d(W)} м, төбе биіктігі ${d(H)} м, ені ${d(wide.width)} м метрлік тұсқағаз, суретін сәйкестендіру қажет емес.`,
      steps: [
        { title: 'Периметр', calc: `2 × (${d(L)} + ${d(W)})`, value: `${d(P)} м` },
        { title: 'Қанша жолақ керек', calc: `${d(P)} ÷ ${d(wide.width)} = ${d(P / wide.width)}, жоғары қарай дөңгелектейміз`, value: `${a.strips} жолақ` },
        { title: 'Бір жолақтың ұзындығы', calc: `${d(H)} м + жоғарыдан және төменнен 5 см-ден`, value: `${d(a.strip)} м` },
        { title: 'Бір орамнан шығатын жолақ', calc: `${d(wide.length)} ÷ ${d(a.strip)} = ${d(wide.length / a.strip)}, төмен қарай. ${d(a.tail)} м қалады`, value: `${a.most} жолақ` },
        { title: 'Орам саны', calc: `${a.strips} ÷ ${a.most} = ${d(a.strips / a.most)}`, value: `${a.rolls} орам` },
        { title: `Ені ${d(narrow.width)} м болса`, calc: `${d(P)} ÷ ${d(narrow.width)} → ${b.strips} жолақ; ${b.strips} ÷ ${b.most}`, value: `${b.rolls} орам` },
        { title: 'Желім', calc: `${d(P)} × ${d(H)} = ${d(area, 1)} м² қабырға; ${GLUE.grams} г қап — ${GLUE.area} м²-ге`, value: `${packs} қап` },
        { title: 'Материал құны', calc: `${a.rolls} × ${n(wide.price)} + ${packs} × ${n(GLUE.price)}`, value: m(material) },
      ],
      result: { label: '18 м² бөлмеге тұсқағаз бен желім', value: m(material) },
      note: `Шебердің жұмысы — тағы ${m(work)} (${d(area, 1)} м² × ${n(LABOUR)} ₸). Қабырға ауданын орам ауданына бөлсеңіз, терезе мен есікті алып тастағанда ${naiveWide} метрлік немесе ${naiveNarrow} енсіз орам шығады. Бұл жетпейді: әр орамнан бүтін ${a.most} жолақ қана кесіледі, ал ${d(a.tail)} м қиындыны биіктікке жапсыра алмайсыз.`,
      tables: [
        {
          heading: 'Бөлме ауданына қарай қанша орам керек',
          columns: ['Бөлме', 'Периметр', `${d(wide.width)} м`, `${d(narrow.width)} м`],
          rows: floorRows,
          note: `Орам ұзындығы 10,05 м, төбе 2,42–3,25 м, сурет сәйкестендірілмейді. Бөлменің ұзындығы енінен 1,4 есе үлкен деп алдық; ұзын әрі тар бөлмеге бір-екі орам көбірек кетеді.`,
        },
        {
          heading: 'Пәтерге қанша орам кетеді',
          columns: ['Пәтер', `${d(wide.width)} м`, `${d(narrow.width)} м`, shy('Метр|лігінің бағасы')],
          rows: flatRows,
          note: `Бір, екі және үш бөлмелі пәтер. Бөлмелерге, ас үй мен дәлізге бөлек-бөлек есептелді, жуынатын бөлме кірмейді. Баға — ${m(wide.price)}, бір орам үшін.`,
        },
        {
          heading: 'Бір орамда неше шаршы метр бар',
          columns: ['Орам', `${d(wide.width)} м`, `${d(narrow.width)} м`],
          rows: squareRows,
          note: `Ұзындығы 10,05 м орамның ауданы, м². Жақшада — төбе ${d(H)} м болғанда осы орамдар жабатын қабырға: қалғаны қиындыға кетеді.`,
        },
        {
          heading: 'Төбе биіктігіне қарай орамнан қанша жолақ шығады',
          columns: ['Төбе', '10,05 м', '15 м', '25 м'],
          rows: heightRows,
          note: `Бағандарда — орам ұзындығы. 10,05 м орам төбе ${d(maxHeight)} м-ге дейін үш жолақ береді. Төбе одан жоғары болса, екеу ғана шығады, орам саны бір жарым есе өседі.`,
        },
        {
          heading: 'Раппорт шығынды қаншаға арттырады',
          intro: `Периметрі ${d(P)} м бөлмеге ені ${d(wide.width)} м тұсқағаздан қанша орам керек. Бағандарда — төбе биіктігі.`,
          columns: ['Раппорт', ...REPEAT_HEIGHTS.map((h) => `${d(h)} м`)],
          rows: repeatRows,
          note: `Төбе ${d(H)} м болса, 64 см раппорт жолақ қадамын ${d(r27.strip)}-ден ${d(r27.pitch)} м-ге ұзартады, бірақ орамнан бәрібір ${r27.most} жолақ шығады: артығы қиындыдан алынады. 3,2 м төбеде үшінші жолақ сыймайды, ${r32.rolls} орам керек. Кей фабрикалар әр жолаққа тұтас раппорт қосып есептейді, сонда орам көбірек шығады.`,
        },
        {
          heading: 'Этикеткадағы раппорт нені білдіреді',
          text: true,
          columns: ['Белгі', 'Мағынасы', 'Қалай кесу керек'],
          rows: [
            ['0', shy('Еркін түйісті|ру: сурет сәйкес|тендіріл|мейді'), shy('Жолақтарды қатарынан кесіңіз')],
            ['64', shy('Тура түйісті|ру: сурет әр 64 см сайын қайтала|нады'), shy('Барлық жолақ суреттің бір жерінен баста|лады')],
            ['64/32', shy('Ығысумен: көрші жолақ 32 см төмен түседі'), shy('Әр келесі жолақты 32 см-ге ығыс|тырыңыз')],
            ['↑↓', shy('Қарама-қарсы түйісті|ру'), shy('Әр екінші жолақты төңкеріп жапсы|рыңыз')],
          ],
          note: 'Барлық орамның партия нөмірі бірдей болсын: басқа партияның реңкі өзгеше болуы мүмкін.',
        },
        {
          heading: 'Тұсқағаз қанша тұрады: 18 м² бөлмеге баға',
          columns: ['Түрі', 'Орам, ₸', 'Саны', shy('Бөл|меге, ₸')],
          rows: [
            [shy('Қағаз, 0,53 м'), span(PRICES.paper), n(b.rolls), n(b.rolls * narrow.price)],
            [shy('Винил, 0,53 м'), span(PRICES.vinylNarrow), n(b.rolls), n(b.rolls * VINYL_NARROW)],
            [shy('Винил, 1,06 м'), span(PRICES.wide), n(a.rolls), n(paper)],
            [shy('Бояуға, 25 м'), span(PRICES.long), n(c.rolls), n(c.rolls * long.price)],
          ],
          note: `12.kz дүкендер желісінің каталогы, 385 орам, 2026 жылғы желтоқсан; метрлік тұсқағаздың ең арзаны мен ең қымбаты кірмейді. Бөлмеге баға орташа орам бағасымен есептелді: ${n(narrow.price)}, ${n(VINYL_NARROW)}, ${n(wide.price)} және ${n(long.price)} ₸. Ұзындығы 25 м орамдар көбіне бояуға арналады, бояу бөлек сатып алынады.`,
        },
        {
          heading: 'Желім, дайындық және жапсыру бағасы',
          columns: ['Не', 'Бағасы, ₸'],
          rows: [
            [`Құрғақ желім, ${GLUE.grams} г (≈ ${GLUE.area} м²)`, span(GLUE_PRICES)],
            ['Тереңге сіңетін грунт, 10 л', span(PRIMER)],
            ['Ескі тұсқағазды алу, 1 м²', `${n(STRIP_OLD)}-ден`],
            ['Қабырғаны шпаклёвкалау, 1 м²', span(PUTTY)],
            ['Флизелин тұсқағазды жапсыру, 1 м²', `${n(FLEECE_WORK)}-ден`],
            ['Винил тұсқағазды жапсыру, 1 м²', `${n(VINYL_WORK)}-ден`],
          ],
          note: 'Алматы, 2026 жылғы желтоқсан. Шебер еден емес, қабырға ауданы бойынша санайды: 18 м² бөлмеде ол шамамен 46 м².',
        },
      ],
      lawHeading: 'Нормалар мен баға көздері',
      laws: [
        { act: 'ҚР ЕЖ 2.04-108-2014 «Оқшаулайтын және әрлейтін жабындар»', article: '4.4.1.4, 4.4.2.7, 4.4.4.14-т.', what: 'қабырға ылғалдылығы 8%-дан аспауы керек, бөлмеде 10 °C-тан төмен болмасын. Тұсқағаз 20–23 °C-та, өтпе жел мен күн түспейтін жерде кебеді.', url: SP_URL },
        { act: '«Тұтынушылардың құқықтарын қорғау туралы» ҚР Заңы', article: '30-бап 1-т.', what: 'пайдаланылмаған тауарды 14 күнтізбелік күн ішінде қайтаруға немесе айырбастауға болады. Ерекшеліктер тізімінде тұсқағаз жоқ.', doc: 'Z100000274_' },
        { act: 'МЕМСТ 6810-2002 «Тұсқағаз. Техникалық шарттар»', article: '4.6-т., В қосымшасы', what: 'орам 10,05 м-ден қысқа болмауы керек, ені 53 см-ден 2 мм-ге ғана ауытқиды. Этикеткадағы белгілер.', url: GOST_URL },
        { act: 'Тұсқағаз, желім және грунт бағасы', article: '12.kz, 26.12.2026', what: 'дүкендер желісінің каталогы.', url: PRICE_URL },
        { act: 'Қабырға дайындау бағасы', article: 'SADI.KZ, Алматы, 2026', what: 'тұсқағаз астына шпаклёвка.', url: LABOUR_URL },
      ],
    };
  }

  return {
    heading: 'Сколько обоев нужно на комнату: расчёт на примере 18 м²',
    intro: `Комната ${d(L)} × ${d(W)} м, потолок ${d(H)} м, метровые обои шириной ${d(wide.width)} м, рисунок подгонять не нужно.`,
    steps: [
      { title: 'Периметр', calc: `2 × (${d(L)} + ${d(W)})`, value: `${d(P)} м` },
      { title: 'Сколько нужно полос', calc: `${d(P)} ÷ ${d(wide.width)} = ${d(P / wide.width)}, округляем вверх`, value: `${a.strips} полос` },
      { title: 'Длина одной полосы', calc: `${d(H)} м + по 5 см сверху и снизу`, value: `${d(a.strip)} м` },
      { title: 'Полос из рулона', calc: `${d(wide.length)} ÷ ${d(a.strip)} = ${d(wide.length / a.strip)}, округляем вниз. Остаётся ${d(a.tail)} м`, value: `${a.most} полосы` },
      { title: 'Рулоны', calc: `${a.strips} ÷ ${a.most} = ${d(a.strips / a.most)}`, value: `${a.rolls} рулонов` },
      { title: `Если ширина ${d(narrow.width)} м`, calc: `${d(P)} ÷ ${d(narrow.width)} → ${b.strips} полосы; ${b.strips} ÷ ${b.most}`, value: `${b.rolls} рулонов` },
      { title: 'Клей', calc: `${d(P)} × ${d(H)} = ${d(area, 1)} м² стен; пачка ${GLUE.grams} г — на ${GLUE.area} м²`, value: `${packs} пачки` },
      { title: 'Цена материалов', calc: `${a.rolls} × ${n(wide.price)} + ${packs} × ${n(GLUE.price)}`, value: m(material) },
    ],
    result: { label: 'Обои и клей на комнату 18 м²', value: m(material) },
    note: `Работа мастера — ещё ${m(work)} (${d(area, 1)} м² × ${n(LABOUR)} ₸). Если делить площадь стен на площадь рулона, без окна и двери выйдет ${naiveWide} метровых или ${naiveNarrow} узких рулонов. Этого не хватит: из рулона получается только ${a.most} целые полосы, а обрезок ${d(a.tail)} м на всю высоту не наклеишь.`,
    tables: [
      {
        heading: 'Сколько рулонов обоев нужно на комнату: таблица по площади',
        columns: ['Комната', 'Периметр', `${d(wide.width)} м`, `${d(narrow.width)} м`],
        rows: floorRows,
        note: 'Рулоны длиной 10,05 м, потолок от 2,42 до 3,25 м, рисунок без подгонки. Длину комнаты взяли в 1,4 раза больше ширины; на узкую и вытянутую уйдёт на один-два рулона больше.',
      },
      {
        heading: 'Сколько рулонов уйдёт на квартиру',
        columns: ['Квартира', `${d(wide.width)} м`, `${d(narrow.width)} м`, shy('Цена метро|вых')],
        rows: flatRows,
        note: `Одно-, двух- и трёхкомнатная. Комнаты, кухню и прихожую считали отдельно, санузел не входит. Цена — по ${m(wide.price)} за рулон.`,
      },
      {
        heading: 'Сколько квадратных метров в рулоне обоев',
        columns: ['Рулонов', `${d(wide.width)} м`, `${d(narrow.width)} м`],
        rows: squareRows,
        note: `Площадь рулонов длиной 10,05 м, м². В скобках — сколько стен они закроют при потолке ${d(H)} м: остальное уйдёт в обрезки.`,
      },
      {
        heading: 'Сколько полос выходит из рулона при разной высоте потолка',
        columns: ['Потолок', '10,05 м', '15 м', '25 м'],
        rows: heightRows,
        note: `В столбцах — длина рулона. Обычный рулон 10,05 м даёт три полосы, пока потолок не выше ${d(maxHeight)} м. Если выше, полос только две, и рулонов нужно в полтора раза больше.`,
      },
      {
        heading: 'Насколько раппорт увеличивает расход',
        intro: `Рулонов шириной ${d(wide.width)} м на комнату с периметром ${d(P)} м. В столбцах — высота потолка.`,
        columns: ['Раппорт', ...REPEAT_HEIGHTS.map((h) => `${d(h)} м`)],
        rows: repeatRows,
        note: `При потолке ${d(H)} м раппорт 64 см удлиняет шаг полосы с ${d(r27.strip)} до ${d(r27.pitch)} м, но из рулона всё равно выходит ${r27.most} полосы: лишнее берётся из обрезка. При 3,2 м третья полоса уже не помещается, и нужно ${r32.rolls} рулонов. Некоторые фабрики прибавляют к каждой полосе целый раппорт, поэтому рулонов у них получается больше.`,
      },
      {
        heading: 'Что значит раппорт на этикетке',
        text: true,
        columns: ['Знак', 'Что значит', 'Как резать'],
        rows: [
          ['0', shy('Свобод|ная стыковка: рисунок не подго|няют'), 'Полосы подряд'],
          ['64', shy('Прямая: рисунок повто|ряется через 64 см'), shy('Каждую полосу начи|найте с одного места рисунка')],
          ['64/32', shy('Со смеще|нием: соседняя полоса ниже на 32 см'), shy('Каждую следующую полосу сдви|гайте на 32 см')],
          ['↑↓', shy('Встреч|ная стыковка'), shy('Каждую вторую полосу перевер|ните')],
        ],
        note: 'Номер партии на всех рулонах должен совпадать: у другой партии может отличаться оттенок.',
      },
      {
        heading: 'Сколько стоят обои: цена на комнату 18 м²',
        columns: ['Вид', 'Рулон, ₸', shy('Руло|нов'), shy('На ком|нату, ₸')],
        rows: [
          [shy('Бумаж|ные, 0,53 м'), span(PRICES.paper), n(b.rolls), n(b.rolls * narrow.price)],
          [shy('Винил, 0,53 м'), span(PRICES.vinylNarrow), n(b.rolls), n(b.rolls * VINYL_NARROW)],
          [shy('Винил, 1,06 м'), span(PRICES.wide), n(a.rolls), n(paper)],
          [shy('Под покрас|ку, 25 м'), span(PRICES.long), n(c.rolls), n(c.rolls * long.price)],
        ],
        note: `Каталог сети 12.kz, 385 рулонов, декабрь 2026 года; для метровых — без самых дешёвых и самых дорогих. На комнату считали по средней цене рулона: ${n(narrow.price)}, ${n(VINYL_NARROW)}, ${n(wide.price)} и ${n(long.price)} ₸. Рулоны по 25 м чаще идут под покраску, краску покупают отдельно.`,
      },
      {
        heading: 'Сколько стоят клей, подготовка стен и поклейка',
        columns: ['Что', 'Цена, ₸'],
        rows: [
          [`Сухой клей, ${GLUE.grams} г (≈ ${GLUE.area} м²)`, span(GLUE_PRICES)],
          ['Грунтовка, 10 л', span(PRIMER)],
          ['Снять старые обои, 1 м²', `от ${n(STRIP_OLD)}`],
          ['Зашпаклевать стены, 1 м²', span(PUTTY)],
          ['Поклеить флизелиновые, 1 м²', `от ${n(FLEECE_WORK)}`],
          ['Поклеить виниловые, 1 м²', `от ${n(VINYL_WORK)}`],
        ],
        note: 'Алматы, декабрь 2026 года. Мастер считает по площади стен, а не пола: в комнате 18 м² это около 46 м².',
      },
    ],
    lawHeading: 'Нормы и источники цен',
    laws: [
      { act: 'СП РК 2.04-108-2014 «Изоляционные и отделочные покрытия»', article: 'п. 4.4.1.4, 4.4.2.7, 4.4.4.14', what: 'влажность стен — не больше 8%, в помещении не холоднее 10 °C. Сохнут обои при 20–23 °C, без сквозняков и прямого солнца.', url: SP_URL },
      { act: 'Закон РК «О защите прав потребителей»', article: 'ст. 30 п. 1', what: 'неиспользованный товар можно вернуть или обменять в течение 14 календарных дней. Обоев в списке исключений нет.', doc: 'Z100000274_' },
      { act: 'ГОСТ 6810-2002 «Обои. Технические условия»', article: 'п. 4.6, приложение В', what: 'рулон не короче 10,05 м, ширина 53 см может отличаться не больше чем на 2 мм. Знаки на этикетке.', url: GOST_URL },
      { act: 'Цены на обои, клей и грунтовку', article: '12.kz, 26.12.2026', what: 'каталог сети магазинов.', url: PRICE_URL },
      { act: 'Цены на подготовку стен', article: 'SADI.KZ, Алматы, 2026', what: 'шпаклёвка под обои.', url: LABOUR_URL },
    ],
  };
};
