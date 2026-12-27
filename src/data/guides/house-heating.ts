import type { PageGuide } from './types';
import { citiesFor, cityById, degreeDays, indoorTemp } from '../insulationData';
import {
  boilerPower, CEILING, COAL_FINE, defaultPrice, exampleHouse, FUELS, heatingCost, HOUSE_FACTOR, INSTALL, installCost,
  normQ, POWER_CITIES, powerTariff, seasonHeat, seasonMonths, UNIT_HEAT,
  type Fuel, type HouseType,
} from '../houseHeating';

// Модель, климат, тарифы и источники — в data/houseHeating.ts, общие с калькулятором.
//
// Прочитано 27.12.2026:
// - Правила охраны атмосферного воздуха Алматы (V25R0037770, маслихат, № 272 от 30.12.2025), п. 52 пп. 1: в газифицированных районах
//   котлы частных домов и бань не топят твёрдым и жидким топливом; действует через год после опубликования (январь 2027 года).
//   Первый этап — квадрат Богенбай батыра, Желтоксан, Абая, Достык (krisha.kz со ссылкой на акимат);
// - КоАП, ст. 324 ч. 1: предупреждение или 10 МРП с физлиц;
// - Правила дифференциации тарифов (V090005602_): уровни на человека, отдельные ставки с электроплитами;
// - G25K003112A (Карагандинская обл., 04.06.2025): без счётчика 9,3 м³ газа на 1 м² в месяц.
const AREAS = [50, 70, 100, 150, 200, 300];
const TYPE_ORDER: HouseType[] = ['efficient', 'norm', 'usual', 'old'];

const SN_URL = 'https://new-shop.ksm.kz/media/egfntd/ntdgo/2_04_07_2022.pdf';
const CLIMATE_URL = 'https://new-shop.ksm.kz/media/egfntd/ntdgo/%D0%A1%D0%9F_%D0%A0%D0%9A_2.04-01-2017.pdf';
const GAS_URL = 'https://www.aimaq.kz/wp-content/uploads/2026/11/ceny-s-01.12.2026-rus.doc';

const NBSP = String.fromCharCode(160);
const SHY = String.fromCharCode(173);
const glue = (text: string) => text
  .replace(/(ст\.|п\.|№|×|÷|≈|−) (?=\d)/g, `$1${NBSP}`)
  .replace(/(\d) (?=(₸|тыс|мың|млн|м²|м³|кВт|°C|т(?![а-яә])|л(?![а-яә])|МРП|АЕК|×|÷|−))/g, `$1${NBSP}`)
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
const MONTHS = {
  ru: [shy('Ян|варь'), shy('Фев|раль'), 'Март', shy('Ап|рель'), 'Май', 'Июнь', 'Июль', 'Август', shy('Сен|тябрь'), shy('Ок|тябрь'), 'Ноябрь', shy('Де|кабрь')],
  kk: [shy('Қаң|тар'), 'Ақпан', shy('Нау|рыз'), 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', shy('Қыр|күйек'), 'Қазан', shy('Қара|ша'), shy('Желтоқ|сан')],
};

export const houseHeatingGuide: PageGuide = (lang, f) => polish(build(lang, f));

const build: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const n = (x: number) => f.num(x);
  const m = (x: number) => f.money(x);
  const hundred = (x: number) => f.num(Math.round(x / 100) * 100);
  const thousand = (x: number) => f.num(Math.round(x / 1000));
  const trim = (x: number, digits: number) => {
    const s = f.num(x, digits);
    return s.includes(',') ? s.replace(/0+$/, '').replace(/,$/, '') : s;
  };
  const name = (id: string) => {
    const c = cityById(id);
    const s = kk ? c.kk : c.ru;
    return CITY_SHY[s] ?? s;
  };

  const house = exampleHouse();
  const { city, area } = house;
  const heat = seasonHeat(house);
  const cost = (over: Parameters<typeof exampleHouse>[0], fuel: Fuel) => heatingCost(exampleHouse(over), fuel);
  const gas = cost({}, 'gas')!;
  const coal = cost({}, 'coal')!;
  const q = normQ(area, house.floors);
  const factor = HOUSE_FACTOR[house.type];
  const volume = area * CEILING;
  const months = seasonMonths(city);
  const gasPrice = defaultPrice('gas', city.id)!;

  const cityRows = citiesFor(kk).map((c) => [
    name(c.id),
    ...(['gas', 'coal', 'electric'] as Fuel[]).map((fuel) => {
      const x = cost({ city: c.id }, fuel);
      return x ? hundred(x.average) : '—';
    }),
  ]);
  const areaRows = AREAS.map((a) => {
    const over = { area: a, floors: a > 100 ? 2 : 1 };
    return [n(a), hundred(cost(over, 'gas')!.average), hundred(cost(over, 'coal')!.average), hundred(cost(over, 'electric')!.average), n(boilerPower(exampleHouse(over)))];
  });
  const monthRows = gas.months.map((x, i) => [MONTHS[lang][x.month], trim(x.temp, 1).replace('-', '−'), n(x.amount), hundred(x.cost), trim(coal.months[i].amount, 1)]);
  const typeNames: Record<HouseType, string> = kk ? {
    efficient: shy('Энергия үнем|дейтін'), norm: shy('Норма бойынша оқшау|ланған'), usual: shy('Кәдім|гі'), old: 'Ескі',
  } : {
    efficient: 'Утеплён с запасом', norm: shy('Утеплён по норме'), usual: 'Обычный', old: 'Старый',
  };
  const typeRows = TYPE_ORDER.map((type) => [
    typeNames[type], hundred(cost({ type }, 'gas')!.average), trim(cost({ type }, 'coal')!.amount, 1), hundred(cost({ type }, 'electric')!.average),
  ]);
  const gasRows = citiesFor(kk).filter((c) => defaultPrice('gas', c.id) !== null).map((c) => {
    const x = cost({ city: c.id }, 'gas')!;
    return [name(c.id), f.num(defaultPrice('gas', c.id)!, 2), n(Math.round(x.amount / 10) * 10), hundred(x.cost)];
  });
  const fuelNames: Record<Fuel, string> = kk ? {
    gas: 'Газ, м³', coal: 'Көмір, т', heatpump: 'Жылу сорғысы, кВт·сағ', diesel: 'Дизель, л', electric: shy('Электр қазан|дығы, кВт·сағ'),
  } : {
    gas: 'Газ, м³', coal: 'Уголь, т', heatpump: 'Тепловой насос, кВт·ч', diesel: 'Дизель, л', electric: shy('Электро|котёл, кВт·ч'),
  };
  const fuelRows = FUELS.map((fuel) => {
    const x = cost({}, fuel)!;
    return [fuelNames[fuel], trim(UNIT_HEAT[fuel], 1), trim(x.cost / x.amount, 1), trim(x.cost / heat, 1)];
  });
  const powerRows = POWER_CITIES.map((id) => {
    const { rates, limits } = powerTariff(id);
    return [name(id), ...rates.map((x) => f.num(x, 2)), n(limits[1])];
  });

  const range = ([a, b]: [number, number]) => `${thousand(a)}–${thousand(b)}`;
  const sets: [number, number][] = [[6, 60], [8, 80]];
  const radiators = (count: number) => count * INSTALL.sections * INSTALL.section;
  const setRow = (label: string, value: (count: number, pipes: number) => string) => [label, ...sets.map(([count, pipes]) => value(count, pipes))];
  const installRows = (L: { boiler: string; radiators: string; radiatorWork: string; pipes: string; total: string }) => [
    setRow(L.boiler, () => range(INSTALL.boiler.gas)),
    setRow(L.radiators, (count) => thousand(radiators(count))),
    setRow(L.radiatorWork, (count) => thousand(count * INSTALL.radiatorWork)),
    setRow(L.pipes, (_, pipes) => thousand(pipes * INSTALL.pipeWork)),
    setRow(L.total, (count, pipes) => range([installCost(count, pipes) + INSTALL.boiler.gas[0], installCost(count, pipes) + INSTALL.boiler.gas[1]])),
  ];
  const { boiler } = INSTALL;
  const millions = (x: number) => trim(x / 1e6, 1);

  if (kk) {
    return {
      heading: 'Үйді жылыту құнын қалай есептейді: Астанадағы 100 м² үй мысалы',
      intro: `Астанадағы бір қабатты ${area} м² үй: пластик терезе қойылған, шатыр асты оқшауланған, қасбеті оқшауланбаған. Үй газбен жылытылады.`,
      steps: [
        { title: 'Жылу шығынының нормасы', calc: `Бір қабатты ${area} м² үй, 1 м³ көлемге, 1 °C айырмаға`, value: `${trim(q, 3)} Вт`, law: 'ҚР ҚН 2.04-07-2022, 8-кесте' },
        { title: 'Үйге түзету', calc: `Кәдімгі үй нормадан бір жарым есе көп жылу жоғалтады: ${trim(q, 3)} × ${trim(factor, 1)}`, value: `${trim(q * factor, 3)} Вт`, law: '10-кесте, D сыныбы' },
        { title: 'Қала климаты', calc: `Градус-тәулік: (${indoorTemp(city)} − (${trim(city.avg, 1).replace('-', '−')})) × ${city.days} тәулік`, value: n(degreeDays(city)), law: 'ҚР ЕЖ 2.04-01-2017*, 3.1*-кесте' },
        { title: 'Маусымдағы жылу', calc: `0,024 × ${n(degreeDays(city))} × ${trim(q * factor, 3)} × ${n(volume)} м³ көлем`, value: `${n(heat)} кВт·сағ` },
        { title: 'Маусымдағы газ', calc: `${n(heat)} ÷ ${trim(UNIT_HEAT.gas, 2)} кВт·сағ = ${n(gas.amount)} м³ × ${f.num(gasPrice, 2)} ₸`, value: m(gas.cost) },
        { title: 'Бір айға', calc: `${m(gas.cost)} ÷ ${trim(months, 1)} ай`, value: m(gas.average) },
      ],
      result: { label: 'Газға орта есеппен айына', value: m(gas.average) },
      note: `Қаңтарда шамамен ${hundred(gas.peak)} ₸ шығады, қазан мен сәуірде екі еседей аз. Бұл — тек жылытуға кететін газ: ыстық су мен плита бөлек қосылады. Дәл сондай үйді көмірмен жылытуға маусымда ${trim(coal.amount, 1)} т керек.`,
      tables: [
        {
          heading: '100 м² үйді жылыту айына қанша тұрады: қалалар бойынша',
          intro: 'Кәдімгі бір қабатты үй, үш адам тұрады. Жылыту маусымындағы бір айдың орташа шығыны, теңге.',
          columns: ['Қала', 'Газ', 'Көмір', 'Электр'],
          rows: cityRows,
          note: '«—» — қалада желілік газ жоқ не таппадық. Көмір жеткізусіз. Ең суық айда шығын орташадан 20–35% көп. Электр — электр қазандығы, тұтыну деңгейлері ескерілген.',
        },
        {
          heading: 'Үй ауданы бойынша: 50-ден 300 м²-ге дейін',
          columns: ['м²', 'Газ', 'Көмір', 'Ток', shy('Қа|зан|дық, кВт')],
          rows: areaRows,
          note: 'Астана, айына теңге. 100 м²-ден үлкен үй екі қабатты деп алынды. Үй үлкейген сайын 1 м²-ге аз жылу кетеді: қабырғасы көлеміне шаққанда азырақ.',
        },
        {
          heading: 'Айлар бойынша қанша газ бен көмір кетеді',
          columns: ['Ай', '°C', 'Газ, м³', 'Газ, ₸', 'Көмір, т'],
          rows: monthRows,
          note: `Астана, ${area} м². °C — айдың көпжылдық орташа температурасы. Нақты қыс жылырақ не суығырақ болса, шығын да сонша өзгереді.`,
        },
        {
          heading: 'Газбен жылыту: қалалардың тарифі және шығын',
          columns: ['Қала', '₸/м³', shy('Маусым|да, м³'), shy('Маусым|да, ₸')],
          rows: gasRows,
          note: '100 м² кәдімгі үй. Халыққа арналған баға, ҚҚС-пен, 2026 жылғы 1 желтоқсаннан. Түркістанға Шымкент филиалының, Қонаевқа Алматы филиалының бағасы алынды.',
        },
        {
          heading: 'Немен жылыту арзан: 1 кВт·сағ жылудың бағасы',
          columns: ['Отын', shy('Бірлік|тен жылу, кВт·сағ'), 'Бағасы, ₸', 'кВт·сағ құны, ₸'],
          rows: fuelRows,
          note: 'Астана. Қазандықтың ПӘК-і ескерілген: газ 92%, көмір 70%, дизель 90%, электр 99%. Жылу сорғысы 1 кВт·сағ токтан маусымда орта есеппен 2,5 кВт·сағ жылу береді, аязда аз.',
        },
        {
          heading: 'Электрмен жылыту: қалалардың тарифі',
          intro: 'Деңгейлер бойынша баға, 1 кВт·сағ үшін теңге, ҚҚС-пен, электр плитасы бар үйлерге. «Шек» — бір адамға айына қанша кВт·сағ-тан кейін үшінші деңгей басталады.',
          columns: ['Қала', '1-ші', '2-ші', '3-ші', 'Шек'],
          rows: powerRows,
          note: 'Электр қазандығы токтың көбін осы деңгеймен алады. Өскемен тарифі Семей мен Риддерге де қолданылады.',
        },
        {
          heading: 'Үйді оқшауласа, жылыту қаншаға арзандайды',
          columns: ['Үй', 'Газ', 'Көмір, т', 'Электр'],
          rows: typeRows,
          note: `Астана, ${area} м², газ бен электр айына теңгемен. Ескі үй — 2000 жылға дейін салынған, оқшауланбаған. Энергия үнемдейтін үйдің жылу шығыны нормадан 30% аз, ол көбіне жеке жобамен салынады.`,
        },
        {
          heading: 'Үйге жылыту жүргізу қанша тұрады',
          intro: 'Газ қазандығы, биметалл радиаторлар және монтаж, мың теңге.',
          columns: ['Не', '70 м²', '100 м²'],
          rows: installRows({
            boiler: 'Газ қазандығы, 18–24 кВт', radiators: shy('Радиатор|лар, әрқайсысы 10 секция'), radiatorWork: shy('Радиатор|ларды орнату'), pipes: shy('Құбыр жүргізу жұмысы'), total: 'Барлығы',
          }),
          note: `70 м² үйге 6 радиатор мен 60 м құбыр, 100 м² үйге 8 радиатор мен 80 м құбыр алынды. Құбырдың өзі, сорғы, бак пен мұржа кірмейді. Бағалар — Алматы, 2026 жылғы желтоқсан. Көмір қазандығы ${range(boiler.coal)}, электр қазандығы ${range(boiler.electric)} мың теңге, жылу сорғысы ${millions(boiler.heatpump[0])} млн теңгеден. Астанада үйді газға қосу 2025 жылы орта есеппен ${thousand(INSTALL.gasConnection)} мың теңгеге түсті.`,
        },
      ],
      lawHeading: 'Нормалар мен тарифтер',
      laws: [
        { act: 'ҚР ҚН 2.04-07-2022 «Ғимараттарды жылумен қорғау»', article: '8 және 10-кестелер', what: 'бір пәтерлі үйлердің жылу шығынының нормасы ауданы мен қабаты бойынша, энергия тиімділігі сыныптары.', url: SN_URL },
        { act: 'ҚР ЕЖ 2.04-01-2017* «Құрылыс климатологиясы»', article: '3.1* және 3.3*-кестелер', what: 'қалалардың жылыту кезеңі және әр айдың орташа температурасы.', url: CLIMATE_URL },
        { act: 'QazaqGaz Aimaq', article: '01.12.2026 бағалары', what: 'филиалдар бойынша халыққа арналған газ бағасы.', url: GAS_URL },
        { act: 'Электр энергиясына тарифтерді саралау қағидалары', article: '8-т.', what: 'үш деңгей үйде тұратын адам санына қарай есептеледі, электр плитасы бар үйлердің тарифі бөлек.', doc: 'V090005602_' },
        { act: 'Алматының атмосфералық ауасын қорғау қағидалары', article: '52-т. 1) тармақшасы', what: 'газдандырылған аудандарда жеке үйдің қазандығына қатты және сұйық отын жағуға болмайды.', doc: 'V25R0037770' },
        { act: 'ӘҚБтК', article: '324-бап', what: `экологиялық талапты бұзғаны үшін ескерту не 10 АЕК айыппұл, 2027 жылы ${m(COAL_FINE)}.`, doc: 'K1400000235' },
        { act: 'Қарағанды облысының газ тұтыну нормалары', article: '31/12 қаулы', what: 'есептегішсіз үйде жылытуға 1 м²-ге айына 9,3 м³ газ есептеледі.', doc: 'G25K003112A' },
      ],
    };
  }

  return {
    heading: 'Как посчитать стоимость отопления: дом 100 м² в Астане',
    intro: `Одноэтажный дом ${area} м² в Астане: стоят пластиковые окна, чердак утеплён, фасад нет. Топят газом.`,
    steps: [
      { title: 'Норма потерь тепла', calc: `Одноэтажный дом ${area} м², на 1 м³ объёма и 1 °C разницы`, value: `${trim(q, 3)} Вт`, law: 'СН РК 2.04-07-2022, табл. 8' },
      { title: 'Поправка на дом', calc: `Обычный дом теряет в полтора раза больше нормы: ${trim(q, 3)} × ${trim(factor, 1)}`, value: `${trim(q * factor, 3)} Вт`, law: 'табл. 10, класс D' },
      { title: 'Климат города', calc: `Градусо-сутки: (${indoorTemp(city)} − (${trim(city.avg, 1).replace('-', '−')})) × ${city.days} суток`, value: n(degreeDays(city)), law: 'СП РК 2.04-01-2017*, табл. 3.1*' },
      { title: 'Тепло за сезон', calc: `0,024 × ${n(degreeDays(city))} × ${trim(q * factor, 3)} × ${n(volume)} м³ объёма`, value: `${n(heat)} кВт·ч` },
      { title: 'Газ за сезон', calc: `${n(heat)} ÷ ${trim(UNIT_HEAT.gas, 2)} кВт·ч = ${n(gas.amount)} м³ × ${f.num(gasPrice, 2)} ₸`, value: m(gas.cost) },
      { title: 'За месяц', calc: `${m(gas.cost)} ÷ ${trim(months, 1)} месяца`, value: m(gas.average) },
    ],
    result: { label: 'Газ в среднем за месяц', value: m(gas.average) },
    note: `В январе выйдет около ${hundred(gas.peak)} ₸, в октябре и апреле — примерно вдвое меньше. Это газ только на отопление: горячая вода и плита добавятся отдельно. Углём на такой же дом нужно ${trim(coal.amount, 1)} т за сезон.`,
    tables: [
      {
        heading: 'Сколько стоит отопить дом 100 м² в месяц: по городам',
        intro: 'Обычный одноэтажный дом, живут трое. Средний месяц отопительного сезона, в тенге.',
        columns: ['Город', 'Газ', 'Уголь', shy('Электри|чество')],
        rows: cityRows,
        note: 'Прочерк — сетевого газа в городе нет или мы его не нашли. Уголь без доставки. В самый холодный месяц выходит на 20–35% больше среднего. Электричество — электрокотёл, уровни тарифа учтены.',
      },
      {
        heading: 'По площади дома: от 50 до 300 м²',
        columns: ['м²', 'Газ', 'Уголь', shy('Элек|три|чество'), shy('Ко|тёл, кВт')],
        rows: areaRows,
        note: 'Астана, тенге в месяц. Дома больше 100 м² считаем двухэтажными. Чем больше дом, тем меньше тепла уходит с каждого метра: стен на тот же объём приходится меньше.',
      },
      {
        heading: 'Сколько газа и угля уходит по месяцам',
        columns: ['Месяц', '°C', 'Газ, м³', 'Газ, ₸', 'Уголь, т'],
        rows: monthRows,
        note: `Астана, ${area} м². °C — средняя температура месяца за много лет. Если зима теплее или холоднее, расход изменится вместе с ней.`,
      },
      {
        heading: 'Газ для отопления: тариф и расход по городам',
        columns: ['Город', '₸/м³', 'За сезон, м³', 'За сезон, ₸'],
        rows: gasRows,
        note: 'Обычный дом 100 м². Цена для населения с НДС, с 1 декабря 2026 года. Для Туркестана взята цена Шымкентского филиала, для Конаева — Алматинского.',
      },
      {
        heading: 'Чем дешевле топить: цена 1 кВт·ч тепла',
        columns: ['Топливо', shy('Тепла с еди|ницы, кВт·ч'), 'Цена, ₸', '1 кВт·ч, ₸'],
        rows: fuelRows,
        note: 'Астана. КПД котлов учтён: газовый 92%, угольный 70%, дизельный 90%, электрический 99%. Тепловой насос за сезон даёт в среднем 2,5 кВт·ч тепла с 1 кВт·ч тока, в мороз меньше.',
      },
      {
        heading: 'Отопление электричеством: тарифы по городам',
        intro: 'Цена по уровням, тенге за 1 кВт·ч с НДС, в домах с электроплитами. Порог — после скольких кВт·ч на человека в месяц начинается третий уровень.',
        columns: ['Город', '1-й', '2-й', '3-й', shy('По|рог')],
        rows: powerRows,
        note: 'Электрокотёл берёт почти весь ток по нему. Тариф Усть-Каменогорска действует и в Семее с Риддером.',
      },
      {
        heading: 'На сколько дешевле отопить утеплённый дом',
        columns: ['Дом', 'Газ', 'Уголь, т', shy('Электри|чество')],
        rows: typeRows,
        note: `Астана, ${area} м², газ и электричество — тенге в месяц. Старый — построен до 2000 года и не утеплён. С запасом — потери на 30% ниже нормы, такой дом обычно строят по отдельному проекту.`,
      },
      {
        heading: 'Сколько стоит провести отопление в дом',
        intro: 'Газовый котёл, биметаллические радиаторы и монтаж, тысяч тенге.',
        columns: ['Что', '70 м²', '100 м²'],
        rows: installRows({
          boiler: 'Газовый котёл, 18–24 кВт', radiators: shy('Радиаторы по 10 секций'), radiatorWork: shy('Установка радиато|ров'), pipes: shy('Работа по про|клад|ке труб'), total: 'Всего',
        }),
        note: `На 70 м² взято 6 радиаторов и 60 м труб, на 100 м² — 8 радиаторов и 80 м. Сами трубы, насос, бак и дымоход не входят. Цены — Алматы, декабрь 2026 года. Угольный котёл стоит ${range(boiler.coal)} тыс. ₸, электрический ${range(boiler.electric)} тыс. ₸, тепловой насос от ${millions(boiler.heatpump[0])} млн ₸. Подключить дом к газу в Астане в 2025 году стоило в среднем ${thousand(INSTALL.gasConnection)} тыс. ₸.`,
      },
    ],
    lawHeading: 'Нормы и тарифы',
    laws: [
      { act: 'СН РК 2.04-07-2022 «Тепловая защита зданий»', article: 'табл. 8 и 10', what: 'норма потерь тепла для одноквартирных домов по площади и этажам, классы энергоэффективности.', url: SN_URL },
      { act: 'СП РК 2.04-01-2017* «Строительная климатология»', article: 'табл. 3.1* и 3.3*', what: 'отопительный период по городам и средняя температура каждого месяца.', url: CLIMATE_URL },
      { act: 'QazaqGaz Aimaq', article: 'цены с 01.12.2026', what: 'цена газа для населения по филиалам.', url: GAS_URL },
      { act: 'Правила дифференциации тарифов на электроэнергию', article: 'п. 8', what: 'три уровня считают на каждого проживающего, для домов с электроплитами ставки отдельные.', doc: 'V090005602_' },
      { act: 'Правила охраны атмосферного воздуха Алматы', article: 'п. 52 пп. 1', what: 'в газифицированных районах котлы частных домов нельзя топить твёрдым и жидким топливом: углём, дровами, дизелем.', doc: 'V25R0037770' },
      { act: 'КоАП РК', article: 'ст. 324', what: `предупреждение или штраф 10 МРП за нарушение экологических требований, в 2027 году это ${m(COAL_FINE)}.`, doc: 'K1400000235' },
      { act: 'Нормы потребления газа Карагандинской области', article: 'постановление № 31/12', what: 'без счётчика на отопление начисляют 9,3 м³ газа на 1 м² в месяц.', doc: 'G25K003112A' },
    ],
  };
};
