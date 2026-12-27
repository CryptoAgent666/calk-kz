import type { PageGuide } from './types';
import { shy } from './shy';
import {
  EXAMPLE, estimate, FILM, GAP, HERRINGBONE, layPlanks, JOINT, orderFor, packArea, piecesFor, PRICE, rollCuts, SIZES, SPARE, UNDERLAY,
  type Laying, type Material, type Piece,
} from '../flooringData';

// Размеры, цены и раскладка — в data/flooringData.ts, общие с калькулятором.
//
// Прочитано 28.12.2026:
// - СП РК 2.04-108-2014: п. 4.5.5.18 (линолеум вылёживается и приклеивается ко всему основанию), п. 4.5.5.20 (стяжка до 4%),
//   п. 4.5.8.8 (просвет под 2-метровой рейкой: плитка и рулонные 4 мм, деревянные 2 мм), п. 4.5.8.9 (уступ между плитками до 1 мм);
// - ГОСТ 32304-2013, табл. 2: классы 21–23 жилые, 31–34 общественные помещения, стойкость к истиранию АС1–АС6;
// - Закон «О защите прав потребителей» (Z100000274_), ст. 30 п. 1 пп. 5: линолеум, ковровые изделия и плёнку на метраж не возвращают;
// - Tarkett, руководство по укладке: 48 часов в комнате, зазор от 8 мм, смещение стыков 20/25/30 см, припуск 5–10 см на рулонные.
const AREAS = [10, 12, 14, 15, 16, 18, 20, 25, 30, 40, 50, 60];
const WASTE_AREAS = [4, 6, 10, 15, 20, 30, 40];
const BATHS = [2, 3, 4, 5, 6, 8];
const ROLL_ROOMS: [number, number][] = [[3, 2], [4, 2.5], [4, 3], [5, 3], [5, 3.6], [6, 3.5], [5, 4], [6, 4]];
/** Упаковки ламината с карточек 12.kz: размер доски, толщина, штук */
const PACKS: [number, number, number, number][] = [
  [1380, 191, 8, 8], [1380, 195, 8, 8], [1380, 161, 8, 11], [1285, 192, 8, 9], [1292, 193, 8, 8], [1292, 193, 10, 7], [1292, 193, 12, 6],
];
/** Средняя половина предложений 12.kz, ₸/м² */
const OFFERS = {
  class32: [3_720, 4_920], class33: [4_920, 5_980], class34: [8_800, 9_500], spc: [6_990, 7_290], parquet: [21_900, 25_900],
  linoleum: [2_470, 3_930], carpet: [3_420, 4_500], tile60: [3_190, 3_790], tile120: [4_390, 6_360],
};
const WORK = {
  laminate: [1_150, 2_800], diagonal: 1_700, herringbone: 2_400, vinyl: [2_400, 5_000], parquet: [2_000, 7_000], linoleum: [1_000, 1_550],
  tile: [2_250, 5_300], tile60: 5_200, tile120: 7_800, skirting: 455, remove: [625, 800], level: [1_300, 2_100],
};

const SP_URL = 'https://new-shop.ksm.kz/media/egfntd/ntdgo/SP_RK_2.04-108-2014.pdf';
const GOST_URL = 'https://meganorm.ru/mega_doc/norm/gost_gosudarstvennyj-standart/3/gost_32304-2013_mezhgosudarstvennyy_standart_laminirovannye.html';
const TARKETT_URL = 'https://prod-tarkett-ru.storage.yandexcloud.net/medialibrary/bda/bda5f39f4b25a718038a47ab24cf0932/BR_RU_Flooring_Installation_Guide.pdf';
const PRICE_URL = 'https://12.kz/catalog/pokrytiya-dlya-pola/napolnye-pokrytiya/laminat/';
const TILE_WORK_URL = 'https://sadi.kz/rascenki/plitochnye-raboty/almaty';
const FLOOR_WORK_URL = 'https://sadi.kz/rascenki/styazhka-poly/almaty';

const NBSP = String.fromCharCode(160);
const glue = (text: string) => text
  .replace(/(ст\.|п\.|№|×|÷|≈|=) (?=\d)/g, `$1${NBSP}`)
  .replace(/(\d) (?=(₸|тыс|мың|м²|мм|м(?![а-яәіңғүұқөһ])|см|кг|досо?к|доски|тақтай|упаков|қаптама|плит|ряд|қатар|дана|×|÷|=))/g, `$1${NBSP}`)
  .replace(/(\d)-(?=[а-яәіңғүұқөһ])/g, '$1‑');
function polish<T>(v: T): T {
  if (typeof v === 'string') return glue(v) as T;
  if (Array.isArray(v)) return v.map(polish) as T;
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([key, val]) => [key, key === 'url' || key === 'doc' ? val : polish(val)])) as T;
  }
  return v;
}

/** Отходы раскладки в 21 комнате одной площади: средняя и девятая из десяти, % */
function wasteOf(area: number, material: 'laminate' | 'tile', piece: Piece): [number, number] {
  const list = Array.from({ length: 21 }, (_, i) => {
    const ratio = 1 + i * 0.05;
    const count = piecesFor({ length: Math.sqrt(area * ratio), width: Math.sqrt(area / ratio) }, material, piece, 'straight')!;
    return ((count * piece.length * piece.width) / area - 1) * 100;
  }).sort((a, b) => a - b);
  return [Math.max(0, Math.round(list[10])), Math.max(0, Math.round(list[18]))];
}

export const flooringGuide: PageGuide = (lang, f) => polish(build(lang, f));

const build: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const n = (x: number) => f.num(x);
  const m = (x: number) => f.money(x);
  const d = (x: number, digits = 2) => {
    const s = f.num(x, digits);
    return s.includes(',') ? s.replace(/0+$/, '').replace(/,$/, '') : s;
  };
  const span = ([a, b]: number[]) => `${n(a)}–${n(b)}`;
  const { length: L, width: W } = EXAMPLE;
  const S = L * W;
  const room = [{ length: L, width: W }];
  const [board, , board9] = SIZES.laminate;
  const [t60, t120, t45, t30] = SIZES.tile;
  const size = (p: Piece) => `${Math.round(p.length * 1000)} × ${Math.round(p.width * 1000)}`;

  const e = estimate(orderFor('laminate', room))!;
  const lay = layPlanks(L, W, board, JOINT.laminate)!;
  const across = estimate(orderFor('laminate', room, { along: 'short' }))!;
  const nine = estimate(orderFor('laminate', room, { piece: board9 }))!;
  const extra = (id: string) => e.extras.find((x) => x.id === id)!;
  const extrasCost = e.extras.reduce((sum, x) => sum + x.cost, 0);
  const fewer = e.packs - 1;
  const total = (material: Material, over = {}) => estimate(orderFor(material, room, over))!;

  const packRows = AREAS.map((s) => [
    `${s} м²`, ...[board, board9].map((piece) => n(estimate(orderFor('laminate', [s], { piece }))!.packs)),
    d(estimate(orderFor('laminate', [s]))!.bought, 1),
  ]);
  const contentRows = PACKS.map(([l, w, thick, k]) => [`${l} × ${w}`, n(thick), n(k), d((l * w * k) / 1e6, 3)]);
  const wasteRows = WASTE_AREAS.map((s) => [
    n(s), ...([['laminate', board], ['tile', t30], ['tile', t60], ['tile', t120]] as const).map(([mat, p]) => {
      const [mid, bad] = wasteOf(s, mat, p);
      return mid === bad ? n(mid) : `${mid}–${bad}`;
    }),
  ]);
  const cutText = (l: number, w: number, widest = 4) => {
    const [c] = rollCuts(l, w, widest);
    const one = `${d(c.roll, 1)} × ${d(c.cut)}`;
    return [`${d(l)} × ${d(w)}`, c.strips > 1 ? `${c.strips} × (${one})` : one, d(c.area), n(Math.round(c.area * PRICE.linoleum))];
  };
  const bathRows = BATHS.map((s) => [
    n(s), ...[t30, t45, t60, t120].map((piece) => n(estimate(orderFor('tile', [s], { piece }))!.order)),
  ]);
  const layRows = (names: Record<Laying, string>) => (['straight', 'diagonal', 'herringbone'] as const).map((laying) => {
    const x = total('laminate', { laying });
    return [names[laying], n(x.order), n(x.packs), n(x.cover + x.work)];
  });
  const bath60 = estimate(orderFor('tile', [4], { piece: t60 }))!;
  const bath30 = estimate(orderFor('tile', [4], { piece: t30 }))!;
  const [lino12] = rollCuts(4, 3, 4);
  const [lino20] = rollCuts(5, 4, 4);
  const [lino20wide] = rollCuts(5, 4, 5);

  if (kk) {
    return {
      heading: `${S} м² еденге қанша ламинат керек: мысалмен есептеу`,
      intro: `Бөлме ${d(L)} × ${d(W)} м. Тақтай ${size(board)} мм, қаптамада ${board.perPack} дана — ${d(packArea(board), 3)} м². Тақтайды ұзын қабырғаны бойлай тура төсейміз.`,
      steps: [
        { title: 'Еден ауданы', calc: `${d(L)} × ${d(W)}`, value: `${d(S)} м²` },
        { title: 'Қабырғадан саңылау', calc: `Әр жағынан ${GAP * 100} см қалдырамыз`, value: `${d(L - 2 * GAP)} × ${d(W - 2 * GAP)} м` },
        { title: 'Қатар саны', calc: `${d(W - 2 * GAP)} ÷ ${d(board.width, 3)} = ${d((W - 2 * GAP) / board.width)}, жоғары қарай дөңгелектейміз`, value: `${lay.rows.length} қатар` },
        { title: 'Қиындыларды қосқандағы тақтай', calc: `Бір қатарға ${d((L - 2 * GAP) / board.length)} тақтай кетеді. Қатар соңынан қалған кесікпен келесісін бастаймыз, түйіскен жерлері кемінде 20 см ығысады`, value: `${e.pieces} тақтай` },
        { title: 'Қор', calc: `Ақау мен қате кесуге ${SPARE.laminate}%`, value: `${e.order} тақтай` },
        { title: 'Қаптама', calc: `${e.order} ÷ ${board.perPack} = ${d(e.order / board.perPack)}, жоғары қарай`, value: `${e.packs} қаптама` },
        { title: 'Ламинат бағасы', calc: `${d(e.bought)} м² × ${n(PRICE.laminate)} ₸`, value: m(Math.round(e.cover)) },
        { title: 'Астар, пленка, плинтус', calc: `Астар ${extra('underlay').count} × ${n(UNDERLAY.price)}, пленка ${extra('film').count} × ${n(FILM.price)}, плинтус ${extra('skirting').count} дана`, value: m(extrasCost) },
      ],
      result: { label: `${S} м² еденге барлық материал`, value: m(Math.round(e.materials)) },
      note: `Төсеу — тағы ${m(e.work)}. Төсеуге ${e.pieces} тақтай керек, ал ${fewer} қаптамада олар ${fewer * board.perPack}: ұқыпты шеберге ${fewer} қаптама да жетеді, бірақ қорда небәрі ${fewer * board.perPack - e.pieces} тақтай қалады. Тақтайды ені бойынша төсесеңіз, ${across.pieces} дана шығады. Ішінде 9 тақтайы бар қаптама (${size(board9)} мм) болса, ${nine.packs} қаптама керек.`,
      tables: [
        {
          heading: 'Ауданға қарай қанша қаптама ламинат керек',
          columns: ['Еден', '2,109 м²', '2,22 м²', shy('Сатып ала|сыз, м²')],
          rows: packRows,
          note: `Екінші және үшінші бағандарда — ауданы осындай қаптаманың саны, соңғысында — 2,109 м² қаптамамен қанша шығады. Бір бөлмеге, тура төсеуге, ${SPARE.laminate}% қормен есептелді. Бөлменің пішіні белгісіз болғандықтан, он бөлменің тоғызына жететін санды алдық. Пәтердің әр бөлмесін бөлек есептеңіз.`,
        },
        {
          heading: 'Бір қаптама ламинатта неше шаршы метр бар',
          columns: ['Тақтай, мм', shy('Қалың|дығы, мм'), 'Дана', 'м²'],
          rows: contentRows,
          note: 'Алматыда 2026 жылғы желтоқсанда сатылған Swiss Krono, Kastamonu, Kronospan және Egger қаптамалары. Нақты аудан қорапта жазылады. Тақтай қалың болса, қаптамадағы саны аз.',
        },
        {
          heading: 'Кесуге неше пайыз кетеді: ламинат пен плитка',
          columns: ['м²', shy('Лами|нат'), '30×30', '60×60', '120×60'],
          rows: wasteRows,
          note: 'Тура төсегендегі қалдық, %. Бірінші сан — орташа бөлмеде, екіншісі — өлшемі қолайсыз бөлмеде. Шағын бөлмеде ірі плитканың көбі кесіледі, сондықтан үйреншікті 10% жетпейді. Үлкен бөлмеде ламинатқа 5–6% жеткілікті. Бұған ақауға арналған қор кірмейді.',
        },
        {
          heading: 'Төсеу тәсілі шығынға қалай әсер етеді',
          columns: [shy('Төсеу'), 'Тақтай', shy('Қап|тама'), shy('Ламинат пен жұмыс, ₸')],
          rows: layRows({ straight: 'Тура', diagonal: shy('Диаго|наль'), herringbone: 'Шырша' }),
          note: `Сол ${d(S)} м² бөлме, ${size(board)} мм тақтай. Шыршаға ауданға ${HERRINGBONE}% қостық: өндірушілер 15–20% алуды ұсынады. Шыршаға тек екі жақты — сол және оң құлпы бар арнайы ламинат жарайды. Тақтай бағасын бірдей алдық.`,
        },
        {
          heading: 'Бөлмеге қанша линолеум керек: орам ені мен кесінді',
          columns: ['Бөлме, м', shy('Орам × ұзын|дығы, м'), 'м²', 'Баға, ₸'],
          rows: ROLL_ROOMS.map(([l, w]) => cutText(l, w)),
          note: `Еніне 5 см, ұзындығына 10 см қостық, орам ені 1,5–4 м, 1 м² — ${n(PRICE.linoleum)} ₸. ${d(4)} × ${d(3)} м, яғни 12 м² бөлмеге ені ${d(lino12.roll, 1)} м орамнан ${d(lino12.cut)} қума метр керек. ${d(5)} × ${d(4)} м бөлмеге 4 м орам тар: не ${lino20.strips} жолақты түйістіріп төсейсіз, не ені 5 м орам іздейсіз — сонда бір кесек ${d(lino20wide.area)} м² болады.`,
        },
        {
          heading: 'Жуынатын бөлме мен дәретхананың еденіне қанша плитка керек',
          columns: ['м²', '30×30', '45×45', '60×60', '120×60'],
          rows: bathRows,
          note: `Плитка саны, дана, ${SPARE.tile}% қормен бірге. 4 м² еденге 60 × 60 см плиткадан ${bath60.order} дана, яғни ${bath60.packs} қаптама (${d(bath60.bought)} м²), ал 30 × 30 см — ${bath30.order} дана керек. Ванна астына плитка төсемесеңіз, оның ауданын шегеріңіз.`,
        },
        {
          heading: 'Ламинат, линолеум және плитка қанша тұрады',
          columns: ['Жабын', '1 м², ₸', shy(`${S} м²-ге, ₸`)],
          rows: [
            ['Ламинат, 32-класс', span(OFFERS.class32), n(Math.round(e.bought * 4_005))],
            ['Ламинат, 33-класс', span(OFFERS.class33), n(Math.round(e.bought * 5_330))],
            ['SPC-ламинат', span(OFFERS.spc), n(Math.round(total('vinyl').cover))],
            ['Паркет тақтайы', span(OFFERS.parquet), n(Math.round(total('parquet').cover))],
            ['Линолеум', span(OFFERS.linoleum), n(Math.round(total('linoleum').cover))],
            ['Ковролин', span(OFFERS.carpet), n(Math.round(total('linoleum').bought * 3_480))],
            [shy('Керамо|гранит, 60 × 60'), span(OFFERS.tile60), n(Math.round(total('tile').cover))],
            [shy('Керамо|гранит, 120 × 60'), span(OFFERS.tile120), n(Math.round(total('tile', { piece: t120, price: 4_990 }).cover))],
          ],
          note: `12.kz дүкендер желісінің каталогы, Алматы, 2026 жылғы желтоқсан. Бірінші бағанда ұсыныстардың ортаңғы жартысы, екіншісінде — ${d(L)} × ${d(W)} м бөлмеге бүтін қаптамалармен орташа баға. Паркет пен SPC-дің ұсынысы аз.`,
        },
        {
          heading: 'Еден төсеу бағасы: шебер жұмысы',
          columns: ['Жұмыс', 'Бағасы, ₸'],
          rows: [
            ['Ламинат, тура, 1 м²', span(WORK.laminate)],
            ['Ламинат, диагональмен, 1 м²', `${n(WORK.diagonal)}-ден`],
            ['Ламинат, шырша, 1 м²', `${n(WORK.herringbone)}-ден`],
            ['SPC және ПВХ плитка, 1 м²', span(WORK.vinyl)],
            ['Паркет тақтайы, 1 м²', span(WORK.parquet)],
            ['Линолеум, 1 м²', span(WORK.linoleum)],
            ['Еденге плитка, 1 м²', span(WORK.tile)],
            ['Керамогранит 60 × 60, 1 м²', n(WORK.tile60)],
            ['Керамогранит 120 × 60, 1 м²', n(WORK.tile120)],
            ['Плинтус, 1 м', `${n(WORK.skirting)}-ден`],
            ['Ескі жабынды алу, 1 м²', span(WORK.remove)],
            ['Өздігінен тегістелетін еден, 1 м²', span(WORK.level)],
          ],
          note: 'Алматы, 2026 жылғы желтоқсан, бес фирма мен сервистің прайсы. Бұл — бастапқы бағалар: шағын бөлмеге шебер көбіне тапсырыстың ең аз сомасын алады.',
        },
        {
          heading: 'Ламинаттың қай класын таңдау керек',
          text: true,
          columns: ['Класс', 'Жүктеме', 'Қайда'],
          rows: [
            ['31, АС3', shy('Қоғам|дық орында орташа'), 'Жатын бөлме. 12.kz каталогында жоқ'],
            ['32, АС4', 'Қалыпты', 'Жатын бөлме, балалар бөлмесі, зал'],
            ['33, АС5', shy('Жоғары'), 'Дәліз, ас үй, шағын кеңсе'],
            ['34, АС6', shy('Қарқын|ды'), 'Дүкен, кафе. Үйге артық'],
          ],
          note: 'Кластар мен АС тозуға төзімділігі — МЕМСТ 32304-2013, 2-кесте. 21–23 кластар тұрғын үйге арналған, бірақ қазір сатылмайды. Бөлмелер бойынша кеңес — біздікі, стандарт оны белгілемейді.',
        },
      ],
      lawHeading: 'Нормалар мен баға көздері',
      laws: [
        { act: 'ҚР ЕЖ 2.04-108-2014 «Оқшаулайтын және әрлейтін жабындар»', article: '4.5.5.18, 4.5.5.20, 4.5.8.8, 4.5.8.9-т.', what: 'дайын еденге 2 метрлік рейка қойғанда ағаш еденде 2 мм-ден, плитка, линолеум мен кілемде 4 мм-ден артық саңылау болмауы керек. Көрші плиткалардың бірі екіншісінен 1 мм-ден артық шықпауы керек, жабын астындағы стяжканың ылғалдылығы — 4%-ға дейін.', url: SP_URL },
        { act: '«Тұтынушылардың құқықтарын қорғау туралы» ҚР Заңы', article: '30-бап 1-т.', what: 'ашылмаған артық қаптаманы 14 күнтізбелік күн ішінде қайтаруға болады. Метрлеп сатылатын линолеум, кілем және пленка қайтарылмайды.', doc: 'Z100000274_' },
        { act: 'МЕМСТ 32304-2013 «Ламинатталған еден жабындары»', article: '4.4-т., 2-кесте', what: '21–23 және 31–34 кластар, тозуға төзімділік АС1–АС6.', url: GOST_URL },
        { act: 'Tarkett төсеу нұсқаулығы', article: 'ламинат, SPC, паркет, линолеум', what: 'жабын бөлмеде 48 сағат жатады, қабырғадан саңылау кемінде 8 мм, көрші қатарлардың түйісі ламинатта 20 см, SPC-де 25 см ығысады.', url: TARKETT_URL },
        { act: 'Жабын, астар, плинтус, желім бағасы', article: '12.kz, 28.12.2026', what: 'дүкендер желісінің каталогы.', url: PRICE_URL },
        { act: 'Плитка төсеу бағасы', article: 'SADI.KZ, Алматы, 2026', what: '60 × 60 және 120 × 60 см керамогранит.', url: TILE_WORK_URL },
        { act: 'Линолеум, ПВХ плитка және өздігінен тегістелетін еден бағасы', article: 'SADI.KZ, Алматы, 2026', what: 'жұмыс құны. Ламинат, паркет және плинтус — proff-remont.kz, profi.kz, kromvel.kz және naimi.kz прайстары бойынша.', url: FLOOR_WORK_URL },
      ],
    };
  }

  return {
    heading: `Сколько ламината нужно на комнату ${S} м²: расчёт на примере`,
    intro: `Комната ${d(L)} × ${d(W)} м. Доска ${size(board)} мм, в упаковке ${board.perPack} штук — ${d(packArea(board), 3)} м². Кладём прямо, вдоль длинной стены.`,
    steps: [
      { title: 'Площадь пола', calc: `${d(L)} × ${d(W)}`, value: `${d(S)} м²` },
      { title: 'Зазор у стен', calc: `Оставляем по ${GAP * 100} см с каждой стороны`, value: `${d(L - 2 * GAP)} × ${d(W - 2 * GAP)} м` },
      { title: 'Сколько рядов', calc: `${d(W - 2 * GAP)} ÷ ${d(board.width, 3)} = ${d((W - 2 * GAP) / board.width)}, округляем вверх`, value: `${lay.rows.length} рядов` },
      { title: 'Досок с учётом обрезков', calc: `На ряд уходит ${d((L - 2 * GAP) / board.length)} доски. Обрезком с конца ряда начинаем следующий, стыки сдвигаем не меньше чем на 20 см`, value: `${e.pieces} досок` },
      { title: 'Запас', calc: `${SPARE.laminate}% на брак и ошибки распила`, value: `${e.order} доски` },
      { title: 'Упаковки', calc: `${e.order} ÷ ${board.perPack} = ${d(e.order / board.perPack)}, округляем вверх`, value: `${e.packs} упаковок` },
      { title: 'Цена ламината', calc: `${d(e.bought)} м² × ${n(PRICE.laminate)} ₸`, value: m(Math.round(e.cover)) },
      { title: 'Подложка, плёнка, плинтус', calc: `Подложка ${extra('underlay').count} × ${n(UNDERLAY.price)}, плёнка ${extra('film').count} × ${n(FILM.price)}, плинтус ${extra('skirting').count} планок`, value: m(extrasCost) },
    ],
    result: { label: `Все материалы на пол ${S} м²`, value: m(Math.round(e.materials)) },
    note: `Укладка — ещё ${m(e.work)}. По раскладке нужно ${e.pieces} досок, а в ${fewer} упаковках их ${fewer * board.perPack}: аккуратному мастеру хватит и ${fewer}, но в запасе останется всего ${fewer * board.perPack - e.pieces} доски. Если класть доски поперёк комнаты, выйдет ${across.pieces} штуки. С упаковкой по 9 досок (${size(board9)} мм) нужно ${nine.packs} упаковок.`,
    tables: [
      {
        heading: 'Сколько упаковок ламината нужно: таблица на 10–60 м²',
        columns: ['Пол', '2,109 м²', '2,22 м²', shy('Купите, м²')],
        rows: packRows,
        note: `Во втором и третьем столбцах — число упаковок такой площади, в последнем — сколько это м² при упаковке 2,109. Одна комната, прямая укладка, запас ${SPARE.laminate}%. Форма комнаты неизвестна, поэтому взяли число, которого хватит в девяти комнатах из десяти. Комнаты квартиры считайте по отдельности.`,
      },
      {
        heading: 'Сколько квадратных метров в пачке ламината',
        columns: ['Доска, мм', shy('Тол|щина, мм'), 'Штук', 'м²'],
        rows: contentRows,
        note: 'Упаковки Swiss Krono, Kastamonu, Kronospan и Egger, которые продавались в Алматы в декабре 2026 года. Точная площадь указана на коробке. Чем толще доска, тем меньше штук в пачке.',
      },
      {
        heading: 'Сколько процентов уходит в подрезку: ламинат и плитка',
        columns: ['м²', shy('Лами|нат'), '30×30', '60×60', '120×60'],
        rows: wasteRows,
        note: 'Отходы при прямой укладке, %. Первое число — в средней комнате, второе — в комнате с неудачными размерами. В маленьком помещении крупную плитку почти всю приходится резать, и привычных 10% не хватит. На ламинат в большой комнате достаточно 5–6%. Запас на брак сюда не входит.',
      },
      {
        heading: 'Как способ укладки меняет расход',
        columns: ['Укладка', 'Досок', shy('Упа|ковок'), shy('Ламинат и работа, ₸')],
        rows: layRows({ straight: 'Прямая', diagonal: shy('Диаго|наль'), herringbone: 'Ёлочка' }),
        note: `Та же комната ${d(S)} м², доска ${size(board)} мм. Для ёлочки прибавили к площади ${HERRINGBONE}%: производители советуют 15–20%. Обычный ламинат ёлочкой не положить, нужен специальный, с левым и правым замком. Цену доски взяли одинаковую.`,
      },
      {
        heading: 'Сколько линолеума нужно на комнату: ширина рулона и отрез',
        columns: [shy('Комна|та, м'), shy('Рулон × длина, м'), 'м²', 'Цена, ₸'],
        rows: ROLL_ROOMS.map(([l, w]) => cutText(l, w)),
        note: `К ширине прибавили 5 см, к длине 10 см. Рулоны шириной 1,5–4 м, цена ${n(PRICE.linoleum)} ₸ за 1 м². На комнату 4 × 3 м, то есть 12 м², нужно ${d(lino12.cut)} погонного метра рулона шириной ${d(lino12.roll, 1)} м. Для комнаты 5 × 4 м рулон 4 м узок: либо ${lino20.strips} полосы со швом, либо рулон шириной 5 м — тогда один кусок ${d(lino20wide.area)} м².`,
      },
      {
        heading: 'Сколько плитки нужно на пол ванной и туалета',
        columns: ['м²', '30×30', '45×45', '60×60', '120×60'],
        rows: bathRows,
        note: `Плиток, штук, вместе с запасом ${SPARE.tile}%. На 4 м² уйдёт ${bath60.order} плиток 60 × 60 см — это ${bath60.packs} упаковки (${d(bath60.bought)} м²), или ${bath30.order} плитки 30 × 30 см. Если под ванной плитку не кладёте, вычтите её площадь.`,
      },
      {
        heading: 'Сколько стоят ламинат, линолеум и плитка',
        columns: ['Покрытие', '1 м², ₸', shy(`На ${S} м², ₸`)],
        rows: [
          ['Ламинат, 32 класс', span(OFFERS.class32), n(Math.round(e.bought * 4_005))],
          ['Ламинат, 33 класс', span(OFFERS.class33), n(Math.round(e.bought * 5_330))],
          ['SPC-ламинат', span(OFFERS.spc), n(Math.round(total('vinyl').cover))],
          [shy('Паркет|ная доска'), span(OFFERS.parquet), n(Math.round(total('parquet').cover))],
          ['Линолеум', span(OFFERS.linoleum), n(Math.round(total('linoleum').cover))],
          ['Ковролин', span(OFFERS.carpet), n(Math.round(total('linoleum').bought * 3_480))],
          [shy('Керамо|гранит, 60 × 60'), span(OFFERS.tile60), n(Math.round(total('tile').cover))],
          [shy('Керамо|гранит, 120 × 60'), span(OFFERS.tile120), n(Math.round(total('tile', { piece: t120, price: 4_990 }).cover))],
        ],
        note: `Каталог сети 12.kz, Алматы, декабрь 2026 года. В первом столбце — средняя половина предложений, во втором — комната ${d(L)} × ${d(W)} м по средней цене и целыми упаковками. Паркета и SPC в продаже мало.`,
      },
      {
        heading: 'Сколько стоит укладка: расценки мастеров',
        columns: ['Работа', 'Цена, ₸'],
        rows: [
          ['Ламинат прямо, 1 м²', span(WORK.laminate)],
          ['Ламинат по диагонали, 1 м²', `от ${n(WORK.diagonal)}`],
          ['Ламинат ёлочкой, 1 м²', `от ${n(WORK.herringbone)}`],
          ['SPC и ПВХ-плитка, 1 м²', span(WORK.vinyl)],
          ['Паркетная доска, 1 м²', span(WORK.parquet)],
          ['Линолеум, 1 м²', span(WORK.linoleum)],
          ['Плитка на пол, 1 м²', span(WORK.tile)],
          ['Керамогранит 60 × 60, 1 м²', n(WORK.tile60)],
          ['Керамогранит 120 × 60, 1 м²', n(WORK.tile120)],
          ['Плинтус, 1 м', `от ${n(WORK.skirting)}`],
          ['Снять старое покрытие, 1 м²', span(WORK.remove)],
          ['Наливной пол, 1 м²', span(WORK.level)],
        ],
        note: 'Алматы, декабрь 2026 года, прайсы пяти фирм и сервисов. Это начальные цены: за маленькую комнату мастер часто берёт минимальную сумму заказа.',
      },
      {
        heading: 'Какой класс ламината выбрать',
        text: true,
        columns: ['Класс', 'Нагрузка', 'Куда'],
        rows: [
          ['31, АС3', shy('Умерен|ная в общест|венных помеще|ниях'), 'Спальня. В каталоге 12.kz его нет'],
          ['32, АС4', shy('Нормаль|ная'), 'Спальня, детская, гостиная'],
          ['33, АС5', shy('Повышен|ная'), 'Прихожая, кухня, небольшой офис'],
          ['34, АС6', shy('Интен|сивная'), 'Магазин, кафе. Для дома избыточен'],
        ],
        note: 'Классы и стойкость к истиранию АС — ГОСТ 32304-2013, таблица 2. Классы 21–23 предназначены для жилья, но их в продаже нет. Советы по комнатам — наши, стандарт их не задаёт.',
      },
    ],
    lawHeading: 'Нормы и источники цен',
    laws: [
      { act: 'СП РК 2.04-108-2014 «Изоляционные и отделочные покрытия»', article: 'п. 4.5.5.18, 4.5.5.20, 4.5.8.8, 4.5.8.9', what: 'под двухметровой рейкой просвет готового пола не больше 2 мм у деревянного и 4 мм у плитки, линолеума и ковролина. Уступ между плитками — до 1 мм, влажность стяжки под покрытием — до 4%.', url: SP_URL },
      { act: 'Закон РК «О защите прав потребителей»', article: 'ст. 30 п. 1', what: 'лишнюю нераспечатанную упаковку можно вернуть в течение 14 календарных дней. Линолеум, ковровые изделия и плёнка на метраж возврату не подлежат.', doc: 'Z100000274_' },
      { act: 'ГОСТ 32304-2013 «Ламинированные напольные покрытия»', article: 'п. 4.4, табл. 2', what: 'классы нагрузки 21–23 и 31–34, стойкость к истиранию АС1–АС6.', url: GOST_URL },
      { act: 'Руководство Tarkett по укладке', article: 'ламинат, SPC, паркет, линолеум', what: 'покрытие лежит в комнате 48 часов, зазор у стен — от 8 мм, стыки соседних рядов сдвигают на 20 см у ламината и на 25 см у SPC.', url: TARKETT_URL },
      { act: 'Цены на покрытия, подложку, плинтус, клей', article: '12.kz, 28.12.2026', what: 'каталог сети магазинов.', url: PRICE_URL },
      { act: 'Цены на укладку плитки', article: 'SADI.KZ, Алматы, 2026', what: 'керамогранит 60 × 60 и 120 × 60 см.', url: TILE_WORK_URL },
      { act: 'Цены на линолеум, ПВХ-плитку и наливной пол', article: 'SADI.KZ, Алматы, 2026', what: 'расценки на работу. Ламинат, паркет и плинтус — по прайсам proff-remont.kz, profi.kz, kromvel.kz и naimi.kz.', url: FLOOR_WORK_URL },
    ],
  };
};
