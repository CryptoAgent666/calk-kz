import type { PageGuide } from './types';
import {
  baseR, citiesFor, cityById, defaultFinish, degreeDays, EXAMPLE, FACADE_LABOUR, FACADE_SYSTEM, FUEL_HEAT, fuelPrice, FUELS,
  indoorTemp, insulate, MATERIALS, requiredR, roundUp, WASTE,
  type BaseId, type Construction, type Fuel, type Material,
} from '../insulationData';

// Нормы, климат, λ, цены и источники — в data/insulationData.ts, общие с калькулятором.
//
// Прочитано 26.12.2026:
// - СП РК 2.04-107-2022, п. 5.2.1 (утеплять лучше снаружи) и прил. Ф (пример: по глади 3,82, с дюбелями и откосами 2,75);
// - Закон «О жилищных отношениях» (Z970000094_), ст. 2 пп. 14 (фасад — общее имущество), ст. 42 п. 5 пп. 12 и п. 8:
//   капремонт общего имущества — большинством от ВСЕХ собственников квартир;
// - Правила организации застройки, приказ № 750 (V1500012684), п. 18: нельзя нарушать архитектурный стиль здания, кроме единообразной
//   отделки всего фасада;
// - sadi.kz/rascenki/fasadnye-raboty/almaty (25.12.2026): мокрый фасад 6 700–7 900 ₸/м², леса 1 000–1 200.
const ROOF_CITIES = ['astana', 'almaty', 'shymkent', 'karaganda', 'aktobe', 'kostanay', 'pavlodar', 'oskemen', 'uralsk', 'atyrau'];
const WALLS: [BaseId, number][] = [
  ['brickSolid', 250], ['brickSolid', 380], ['brickSolid', 510], ['brickHollow', 380], ['brickHollow', 510],
  ['claydite', 390], ['panel', 300], ['gasBlock', 300], ['gasBlock', 400], ['wood', 150], ['wood', 200],
];
const EFFECT = [30, 50, 80, 100, 150, 200];
const PRICED: Material[] = ['ecowool', 'glassWool', 'eps', 'woolLight', 'xps', 'woolFacade', 'pir'];
const LABOUR_FROM = 6700;
const SCAFFOLD = [1000, 1200];

const SN_URL = 'https://new-shop.ksm.kz/media/egfntd/ntdgo/2_04_07_2022.pdf';
const SP_URL = 'https://new-shop.ksm.kz/media/egfntd/ntdgo/2_04_107_2022.pdf';
const CLIMATE_URL = 'https://new-shop.ksm.kz/media/egfntd/ntdgo/%D0%A1%D0%9F_%D0%A0%D0%9A_2.04-01-2017.pdf';
const PRICE_URL = 'https://sadi.kz/ceny/uteplitel/almaty';
const LABOUR_URL = 'https://sadi.kz/rascenki/fasadnye-raboty/almaty';

const NBSP = String.fromCharCode(160);
const SHY = String.fromCharCode(173);
// Склейка для телефона: «80 мм», «ст. 42», «0,040 ×» не должны рваться на строке.
const glue = (text: string) => text
  .replace(/(ст\.|п\.|№|×|÷|≈) (?=\d)/g, `$1${NBSP}`)
  .replace(/(\d) (?=(₸|тыс|мың|млн|м²|м³|мм|кг|кВт|°C|года|год|лет|жыл|×|÷))/g, `$1${NBSP}`)
  .replace(/(\d)-(?=[а-яәіңғүұқөһ])/g, '$1‑');
function polish<T>(v: T): T {
  if (typeof v === 'string') return glue(v) as T;
  if (Array.isArray(v)) return v.map(polish) as T;
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([key, val]) => [key, key === 'url' || key === 'doc' ? val : polish(val)])) as T;
  }
  return v;
}

// Мягкие переносы: таблицы на пять столбцов должны помещаться в 309 px
const shy = (text: string) => text.split('|').join(SHY);
const CITY_SHY: Record<string, string> = Object.fromEntries(
  [
    'Петро|пав|ловск', 'Усть-Каме|но|горск', 'Талды|корган', 'Жез|казган', 'Кара|ганда', 'Кокше|тау', 'Коста|най', 'Кызыл|орда', 'Турке|стан', 'Экибас|туз',
    'Петро|павл', 'Талды|қорған', 'Жез|қазған', 'Қара|ғанды', 'Көкше|тау', 'Қоста|най', 'Қызыл|орда', 'Түркі|стан', 'Екібас|тұз', 'Пав|лодар',
  ].map((x) => [x.split('|').join(''), shy(x)]),
);

export const insulationGuide: PageGuide = (lang, f) => polish(build(lang, f));

const build: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const n = (x: number) => f.num(x);
  const r2 = (x: number) => f.num(x, 2);
  const m = (x: number) => f.money(x);
  const trim = (x: number, digits: number) => {
    const s = f.num(x, digits);
    return s.includes(',') ? s.replace(/0+$/, '').replace(/,$/, '') : s;
  };
  const years = (x: number) => {
    const v = x < 10 ? Math.round(x * 10) / 10 : Math.round(x);
    const last = v % 10;
    const word = kk ? 'жыл'
      : v % 1 !== 0 ? 'года'
        : v % 100 >= 11 && v % 100 <= 14 ? 'лет'
          : last === 1 ? 'год' : last >= 2 && last <= 4 ? 'года' : 'лет';
    return `${trim(v, 1)} ${word}`;
  };
  const name = (id: string) => {
    const c = cityById(id);
    const s = kk ? c.kk : c.ru;
    return CITY_SHY[s] ?? s;
  };

  const city = cityById(EXAMPLE.city);
  const { area, mm, material } = EXAMPLE;
  const spec = MATERIALS[material];
  const before = baseR('wall', EXAMPLE.base, mm);
  const heatCost = (fuel: Fuel) => fuelPrice(fuel, city.id) / FUEL_HEAT[fuel];
  const finish = defaultFinish('wall', material);
  const calc = (over: Partial<Parameters<typeof insulate>[0]> = {}) => insulate({
    city, construction: 'wall', before, material, area, finish, heatCost: heatCost('gas'), ...over,
  });
  const r = calc();
  const bridged = roundUp(calc({ bridges: true }).exact, material);
  const saved = r.lossBefore - r.lossAfter;
  const total = r.materialCost + r.finishCost;

  const thicknessFor = (cityId: string, construction: Construction, wallR: number, mat: Material) => {
    const c = cityById(cityId);
    return insulate({ city: c, construction, before: wallR, material: mat, area: 1, finish: 0, heatCost: 0 }).thickness;
  };

  const cityRows = citiesFor(kk).map((c) => [
    name(c.id), r2(requiredR(c, 'wall')),
    ...(['eps', 'xps', 'woolFacade'] as Material[]).map((mat) => n(thicknessFor(c.id, 'wall', before, mat))),
  ]);
  const attic = baseR('attic', 'boards', 40);
  const roof = baseR('roof', 'bare', 0);
  const roofRows = ROOF_CITIES.map((id) => [
    name(id),
    r2(requiredR(cityById(id), 'attic')), n(thicknessFor(id, 'attic', attic, 'woolLight')),
    r2(requiredR(cityById(id), 'roof')), n(thicknessFor(id, 'roof', roof, 'woolLight')),
  ]);
  const wallNames: Record<string, string> = kk ? {
    brickSolid: 'Тұтас кірпіш', brickHollow: 'Қуыс кірпіш', claydite: shy('Керамзит|блок'), panel: shy('Керамзит|бетон панель'), gasBlock: 'Газоблок D500', wood: 'Қарағай брус',
  } : {
    brickSolid: shy('Полно|телый кирпич'), brickHollow: shy('Пусто|телый кирпич'), claydite: shy('Керамзито|блок'), panel: shy('Керамзито|бетонная панель'), gasBlock: 'Газоблок D500', wood: 'Сосновый брус',
  };
  const wallRows = WALLS.map(([base, wallMm]) => {
    const own = baseR('wall', base, wallMm);
    return [`${wallNames[base]}, ${wallMm}`, r2(own), ...['almaty', 'astana'].map((id) => n(thicknessFor(id, 'wall', own, 'eps')))];
  });
  const effectRows = EFFECT.map((x) => {
    const e = calc({ thickness: x });
    return [n(x), `${n((e.lossAfter / e.lossBefore) * 100)}%`, n(e.saving / area), n(e.materialCost / area)];
  });
  const matNames: Record<Material, string> = kk ? {
    eps: shy('Пено|пласт'), woolFacade: shy('Фасад мин|ватасы'), woolLight: shy('Жеңіл мин|вата'), glassWool: shy('Шыны|мақта'), xps: shy('Пено|плекс'), pir: 'PIR', ecowool: shy('Эко|вата'),
  } : {
    eps: shy('Пено|пласт'), woolFacade: shy('Мин|вата фасад|ная'), woolLight: shy('Мин|вата лёгкая'), glassWool: shy('Стекло|вата'), xps: shy('Пено|плекс'), pir: 'PIR', ecowool: shy('Эко|вата'),
  };
  const priceRows = PRICED.map((mat) => {
    const x = calc({ material: mat });
    return [matNames[mat], trim(MATERIALS[mat].lambda, 3), n(MATERIALS[mat].price), n(x.thickness), n(x.materialCost / area)];
  });
  const fuelNames: Record<Fuel, string> = kk ? {
    gas: `Газ, ${trim(fuelPrice('gas', city.id), 2)} ₸/м³`, coal: `Көмір, ${n(fuelPrice('coal', city.id))} ₸/кг`,
    electric: `Электр, ${n(fuelPrice('electric', city.id))} ₸/кВт·сағ`, central: `${shy('Орта|лық')} жылу, ${n(fuelPrice('central', city.id))} ₸/Гкал`,
  } : {
    gas: `Газ, ${trim(fuelPrice('gas', city.id), 2)} ₸/м³`, coal: `Уголь, ${n(fuelPrice('coal', city.id))} ₸/кг`,
    electric: `${shy('Электри|чество')}, ${n(fuelPrice('electric', city.id))} ₸/кВт·ч`, central: `${shy('Централь|ное')} тепло, ${n(fuelPrice('central', city.id))} ₸/Гкал`,
  };
  const fuelRows = FUELS.map((fuel) => {
    const x = calc({ heatCost: heatCost(fuel) });
    return [fuelNames[fuel], n(x.saving), years(x.materialCost / x.saving), years((x.materialCost + x.finishCost) / x.saving)];
  });
  const hundreds = (x: number) => Math.round(x / 100) * 100;
  const perM2 = r.materialCost / area;
  const low = perM2 + FACADE_SYSTEM + LABOUR_FROM;
  const high = perM2 + FACADE_SYSTEM + FACADE_LABOUR + SCAFFOLD[1];

  if (kk) {
    return {
      heading: 'Жылытқыш қалыңдығын қалай есептейді: Алматыдағы үй мысалы',
      intro: `Алматыдағы үй, қабырғасы тұтас кірпіштен, ${mm} мм. Терезесіз ауданы ${area} м². Сыртынан сылақ астына пенопласт саламыз, үй газбен жылытылады.`,
      steps: [
        { title: 'Қала нормасы', calc: `Градус-тәулік: (${indoorTemp(city)} − ${trim(city.avg, 1)}) × ${city.days} = ${n(degreeDays(city))}. R = 0,00035 × ${n(degreeDays(city))} + 1,4`, value: `R ${r2(r.required)}`, law: 'ҚР ҚН 2.04-07-2022, 4-кесте' },
        { title: 'Қабырғаның өзі не береді', calc: `${trim(mm / 1000, 2)} м ÷ 0,70 + 0,16 (екі беттегі ауа)`, value: `R ${r2(before)}`, law: 'ҚР ЕЖ 2.04-107-2022, А қосымшасы' },
        { title: 'Қанша жылытқыш жетпейді', calc: `(${r2(r.required)} − ${r2(before)}) × ${trim(spec.lambda, 3)} = ${n(r.exact)} мм`, value: `${r.thickness} мм` },
        { title: 'Материал', calc: `${area} м² × ${trim(r.thickness / 1000, 2)} м + ${WASTE * 100}% қор = ${trim(r.volume, 1)} м³ × ${m(spec.price)}`, value: m(r.materialCost) },
        { title: 'Маусымда кететін жылу', calc: `Бұрын ${n(r.lossBefore)}, кейін ${n(r.lossAfter)} кВт·сағ`, value: `−${n(saved)} кВт·сағ` },
        { title: 'Жылына үнем', calc: `${n(saved)} ÷ ${trim(FUEL_HEAT.gas, 2)} кВт·сағ = ${n(saved / FUEL_HEAT.gas)} м³ газ × ${trim(fuelPrice('gas', city.id), 2)} ₸`, value: m(r.saving) },
      ],
      result: { label: 'Материал өтеледі', value: years(r.materialCost / r.saving) },
      note: `Жұмысы мен сылағы бар толық фасад ${m(total)} тұрады, тек газ үнемімен ${years(total / r.saving)} өтеледі. Сондықтан фасадқа жылытқышты көбіне жөндеумен бірге, жайлылық үшін салады. Норма дюбельдер мен терезе жақтаулары арқылы кететін жылуды да ескеруді талап етеді: сонда ${r.thickness} емес, шамамен ${bridged} мм керек.`,
      tables: [
        {
          heading: 'Қазақстан қалаларында жылытқыш қандай қалың болуы керек',
          intro: `${mm} мм тұтас кірпіш қабырға үшін, миллиметрмен. R — қала нормасы.`,
          columns: ['Қала', 'R', shy('Пено|пласт'), shy('Пено|плекс'), shy('Мин|вата')],
          rows: cityRows,
          note: 'Сатылатын қалыңдыққа дейін дөңгелектелген: минвата 50 мм қадаммен шығады. R — бүкіл қабырғаның жылу беруге кедергісі, м²·°C/Вт.',
        },
        {
          heading: 'Шатыр мен шатыр асты: қанша миллиметр минвата керек',
          columns: ['Қала', `Шатыр асты, R`, 'мм', shy('Мансар|да, R'), 'мм'],
          rows: roofRows,
          note: 'Шатыр асты — тақтай еденнің үстіне төселген жеңіл минвата. Мансарда — итарқа арасына салынған минвата, ағаштың өзі де есепке алынған. Жылу жоғары көтеріледі, сондықтан нормасы қабырғадан қатаң.',
        },
        {
          heading: 'Қабырғаңызға қанша пенопласт керек',
          columns: ['Қабырға, мм', 'Өз R', 'Алматы', 'Астана'],
          rows: wallRows,
          note: 'Пенопласт қалыңдығы, мм. Алматыда 400 мм газоблок нормаға дерлік жетеді: 1 см үшін фасад жасаудың қажеті жоқ.',
        },
        {
          heading: 'Қалың жылытқыш тиімді ме',
          columns: [shy('Пено|пласт, мм'), 'Қалған шығын', 'Үнем, ₸/м²', shy('Мате|риал, ₸/м²')],
          rows: effectRows,
          note: `Алматы, ${mm} мм кірпіш, газ. Алғашқы 5 см жылу шығынының үштен екісін дерлік алып тастайды, кейінгі сантиметрлер әлдеқайда аз береді. Бірақ жұмыс пен сылақ кез келген қалыңдықта бірдей тұрады, сондықтан фасадты бірден норма бойынша жасаған дұрыс.`,
        },
        {
          heading: 'Жылытқыш бағасы: қайсысы арзанға түседі',
          columns: [shy('Мате|риал'), 'λ', '₸/м³', 'мм', '₸/м²'],
          rows: priceRows,
          note: 'Мысалдағы қабырғаны нормаға жеткізетін қалыңдық, 5% қормен. Бағалар — 2026 жылғы желтоқсандағы Satu.kz ұсыныстары мен SADI.KZ индексі, жұмыссыз. Арзаны бәріне жарамайды: эковата мен шынымақта сылақ астына салынбайды.',
        },
        {
          heading: 'Қай жерге қандай жылытқыш салады',
          text: true,
          columns: ['Қайда', 'Немен', 'Неге'],
          rows: [
            ['Сылақ астындағы қабырға', shy('Пено|пласт немесе тығыз мин|вата (130 кг/м³-ден)'), shy('Жеңіл мин|вата сылақты ұстамай|ды')],
            [shy('Сайдинг не керамо|гранит астындағы қабырға'), shy('Жеңіл мин|вата, желден қорғай|тын үлдірмен'), shy('Плита|лар тордың ішінде тұрады, жүк түспейді')],
            ['Қаңқалы қабырға', shy('Жеңіл мин|вата, шыны|мақта, эковата'), shy('Серпім|ді, тіреу|лердің арасын тығыз толты|рады')],
            ['Шатыр асты', shy('Шыны|мақта, мин|вата, эковата'), 'Жүк жоқ, ең арзанын алуға болады'],
            ['Мансарда', shy('Мин|вата немесе PIR'), shy('Бөлме жағынан бу оқшау|лағыш керек')],
            ['Цоколь, іргетас, топырақ үстіндегі еден', shy('Пено|плекс'), shy('Суды сіңір|мейді дерлік және жүкті көте|реді')],
          ],
          note: 'Пенопласт, пеноплекс және PIR жанады, минвата жанбайды.',
        },
        {
          heading: 'Жылытқыш қанша жылда өтеледі',
          columns: ['Отын', 'Үнем, ₸/жыл', shy('Мате|риал'), 'Бүкіл фасад'],
          rows: fuelRows,
          note: `Алматы, ${area} м² қабырға, ${r.thickness} мм пенопласт. Газ арзан қалаларда (Ақтөбе, Атырау) мерзім бірнеше есе ұзақ.`,
        },
        {
          heading: 'Сылақ фасадтың 1 м²-і қанша тұрады',
          columns: ['Не', '₸/м²'],
          rows: [
            [`Пенопласт, ${r.thickness} мм`, n(perM2)],
            ['Желім, тор, дюбель, сәндік сылақ', `≈ ${n(FACADE_SYSTEM)}`],
            ['Жұмыс', `${n(LABOUR_FROM)}–${n(FACADE_LABOUR)}`],
            ['Құрылыс сатылары (леса)', `${n(SCAFFOLD[0])}–${n(SCAFFOLD[1])}`],
            ['Барлығы', `${n(hundreds(low))}–${n(hundreds(high))}`],
          ],
          note: 'Алматы, 2026 жылғы желтоқсан. Жұмыс бағасы: біріншісі — бригада, екіншісі — компания. Калькулятор компания бағасын алады, сатыларды қоспайды.',
        },
      ],
      lawHeading: 'Нормалар мен баға көздері',
      laws: [
        { act: 'ҚР ҚН 2.04-07-2022 «Ғимараттарды жылумен қорғау»', article: '4-кесте', what: 'қабырға, шатыр және аражабындар үшін талап етілетін R. Тұрақты тұратын жеке үйлерге де қолданылады.', url: SN_URL },
        { act: 'ҚР ЕЖ 2.04-107-2022', article: '5.2.1-тармақ, А және Ф қосымшалары', what: 'жылытқышты сыртынан салған дұрыс, іш жағынан салу ұсынылмайды. Материалдардың жылу өткізгіштігі, дюбельдері бар фасад мысалы.', url: SP_URL },
        { act: 'ҚР ҚЖ 2.04-01-2017* «Құрылыс климатологиясы»', article: '3.1*-кесте', what: 'қалалар бойынша жылыту кезеңінің ұзақтығы мен орташа температурасы.', url: CLIMATE_URL },
        { act: '«Тұрғын үй қатынастары туралы» Заң', article: '2-баптың 14) тармақшасы, 42-баптың 5 және 8-тармақтары', what: 'көппәтерлі үйдің фасады — ортақ мүлік. Оны күрделі жөндеуді жиналыс барлық меншік иелерінің көпшілік даусымен шешеді.', doc: 'Z970000094_' },
        { act: 'Жылытқыш бағасы', article: 'SADI.KZ, Алматы, 25.12.2026', what: 'пенопласт, пеноплекс және минвата индексі.', url: PRICE_URL },
        { act: 'Фасад жұмыстарының бағасы', article: 'SADI.KZ, Алматы, 25.12.2026', what: 'сылақ фасад, желдетілетін фасад, сатылар.', url: LABOUR_URL },
      ],
    };
  }

  return {
    heading: 'Как рассчитать толщину утеплителя: пример дома в Алматы',
    intro: `Дом в Алматы, стены из полнотелого кирпича, ${mm} мм. Площадь без окон — ${area} м². Утепляем снаружи пенопластом под штукатурку, дом отапливается газом.`,
    steps: [
      { title: 'Норма для города', calc: `Градусо-сутки: (${indoorTemp(city)} − ${trim(city.avg, 1)}) × ${city.days} = ${n(degreeDays(city))}. R = 0,00035 × ${n(degreeDays(city))} + 1,4`, value: `R ${r2(r.required)}`, law: 'СН РК 2.04-07-2022, табл. 4' },
      { title: 'Что даёт сама стена', calc: `${trim(mm / 1000, 2)} м ÷ 0,70 + 0,16 (воздух у двух поверхностей)`, value: `R ${r2(before)}`, law: 'СП РК 2.04-107-2022, прил. А' },
      { title: 'Сколько утеплителя не хватает', calc: `(${r2(r.required)} − ${r2(before)}) × ${trim(spec.lambda, 3)} = ${n(r.exact)} мм`, value: `${r.thickness} мм` },
      { title: 'Материал', calc: `${area} м² × ${trim(r.thickness / 1000, 2)} м + ${WASTE * 100}% запаса = ${trim(r.volume, 1)} м³ × ${m(spec.price)}`, value: m(r.materialCost) },
      { title: 'Потери тепла за сезон', calc: `Было ${n(r.lossBefore)}, стало ${n(r.lossAfter)} кВт·ч`, value: `−${n(saved)} кВт·ч` },
      { title: 'Экономия за год', calc: `${n(saved)} ÷ ${trim(FUEL_HEAT.gas, 2)} кВт·ч = ${n(saved / FUEL_HEAT.gas)} м³ газа × ${trim(fuelPrice('gas', city.id), 2)} ₸`, value: m(r.saving) },
    ],
    result: { label: 'Материал окупится за', value: years(r.materialCost / r.saving) },
    note: `Весь фасад с работой и штукатуркой стоит ${m(total)} и на одной экономии газа окупается за ${years(total / r.saving)}. Поэтому фасад чаще утепляют вместе с ремонтом и ради комфорта. Норма требует учесть и тепло, которое уходит через дюбели и откосы окон: тогда нужно не ${r.thickness}, а около ${bridged} мм.`,
    tables: [
      {
        heading: 'Какая толщина утеплителя нужна в городах Казахстана',
        intro: `Для стены из полнотелого кирпича ${mm} мм, в миллиметрах. R — норма для города.`,
        columns: ['Город', 'R', shy('Пено|пласт'), shy('Пено|плекс'), shy('Мин|вата')],
        rows: cityRows,
        note: 'Округлено до толщины, которая есть в продаже: минвата идёт с шагом 50 мм. R — сопротивление теплопередаче всей стены, м²·°C/Вт.',
      },
      {
        heading: 'Крыша и чердак: сколько миллиметров минваты',
        columns: ['Город', 'Чердак, R', 'мм', shy('Ман|сарда, R'), 'мм'],
        rows: roofRows,
        note: 'Чердак — лёгкая минвата поверх дощатого перекрытия. Мансарда — минвата между стропилами, дерево в расчёте учтено. Тепло уходит вверх, поэтому норма для крыши строже, чем для стен.',
      },
      {
        heading: 'Сколько пенопласта нужно под вашу стену',
        columns: ['Стена, мм', 'Её R', 'Алматы', 'Астана'],
        rows: wallRows,
        note: 'Толщина пенопласта, мм. Газоблоку 400 мм в Алматы до нормы не хватает 1 см: ради него фасад не делают.',
      },
      {
        heading: 'Выгодно ли утеплять толще',
        columns: [shy('Пено|пласт, мм'), shy('Оста|лось потерь'), shy('Эконо|мия, ₸/м²'), shy('Мате|риал, ₸/м²')],
        rows: effectRows,
        note: `Алматы, кирпич ${mm} мм, газ. Первые 5 см убирают почти две трети потерь, следующие дают намного меньше. Но работа и штукатурка стоят одинаково при любой толщине, поэтому фасад лучше сразу делать по норме.`,
      },
      {
        heading: 'Цены на утеплитель: какой выйдет дешевле',
        columns: [shy('Мате|риал'), 'λ', '₸/м³', 'мм', '₸/м²'],
        rows: priceRows,
        note: 'Толщина, с которой стена из примера проходит норму, с запасом 5%. Цены — предложения на Satu.kz и индекс SADI.KZ за декабрь 2026 года, без работы. Самый дешёвый подходит не везде: эковату и стекловату под штукатурку не кладут.',
      },
      {
        heading: 'Какой утеплитель куда класть',
        text: true,
        columns: ['Где', 'Чем', 'Почему'],
        rows: [
          [shy('Стена под штука|турку'), shy('Пено|пласт или плотная мин|вата (от 130 кг/м³)'), shy('Лёгкая мин|вата штука|турку не держит')],
          [shy('Стена под сайдинг или керамо|гранит'), shy('Лёгкая мин|вата с ветро|защит|ной плёнкой'), shy('Плиты стоят в обре|шётке, нагруз|ки на них нет')],
          [shy('Каркас|ная стена'), shy('Лёгкая мин|вата, стекло|вата, эковата'), shy('Упругие, плотно запол|няют место между стой|ками')],
          ['Чердак', shy('Стекло|вата, мин|вата, эковата'), 'Нагрузки нет, можно брать самое дешёвое'],
          ['Мансарда', shy('Мин|вата или PIR'), shy('Со стороны комнаты нужна паро|изоля|ция')],
          [shy('Цоколь, фунда|мент, пол по грунту'), shy('Пено|плекс'), shy('Почти не впиты|вает воду и держит нагруз|ку')],
        ],
        note: 'Пенопласт, пеноплекс и PIR горючие, минвата не горит.',
      },
      {
        heading: 'За сколько лет окупится утепление',
        columns: ['Топливо', shy('Эконо|мия, ₸/год'), shy('Мате|риал'), 'Весь фасад'],
        rows: fuelRows,
        note: `Алматы, ${area} м² стен, пенопласт ${r.thickness} мм. Там, где газ дешёвый (Актобе, Атырау), срок в несколько раз длиннее.`,
      },
      {
        heading: 'Сколько стоит 1 м² мокрого фасада',
        columns: ['Что', '₸/м²'],
        rows: [
          [`Пенопласт, ${r.thickness} мм`, n(perM2)],
          ['Клей, сетка, дюбели, «короед»', `≈ ${n(FACADE_SYSTEM)}`],
          ['Работа', `${n(LABOUR_FROM)}–${n(FACADE_LABOUR)}`],
          ['Строительные леса', `${n(SCAFFOLD[0])}–${n(SCAFFOLD[1])}`],
          ['Всего', `${n(hundreds(low))}–${n(hundreds(high))}`],
        ],
        note: 'Алматы, декабрь 2026 года. У работы первая цифра — бригада, вторая — компания. Калькулятор берёт цену компании и не считает леса.',
      },
    ],
    lawHeading: 'Нормы и источники цен',
    laws: [
      { act: 'СН РК 2.04-07-2022 «Тепловая защита зданий»', article: 'таблица 4', what: 'требуемое R для стен, крыш и перекрытий. Действует и для частных домов, где живут постоянно.', url: SN_URL },
      { act: 'СП РК 2.04-107-2022', article: 'п. 5.2.1, приложения А и Ф', what: 'утеплитель лучше ставить снаружи, изнутри не рекомендуется. Теплопроводность материалов и пример фасада с дюбелями.', url: SP_URL },
      { act: 'СП РК 2.04-01-2017* «Строительная климатология»', article: 'таблица 3.1*', what: 'длина и средняя температура отопительного периода по городам.', url: CLIMATE_URL },
      { act: 'Закон РК «О жилищных отношениях»', article: 'ст. 2 пп. 14, ст. 42 п. 5 и 8', what: 'фасад многоквартирного дома — общее имущество. Его капремонт утверждает собрание большинством от всех собственников.', doc: 'Z970000094_' },
      { act: 'Цены на утеплитель', article: 'SADI.KZ, Алматы, 25.12.2026', what: 'индекс на пенопласт, пеноплекс и минвату.', url: PRICE_URL },
      { act: 'Расценки на фасадные работы', article: 'SADI.KZ, Алматы, 25.12.2026', what: 'мокрый фасад, вентфасад, леса.', url: LABOUR_URL },
    ],
  };
};
