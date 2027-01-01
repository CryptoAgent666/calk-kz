/**
 * Цены на сетевой газ для населения и нормы без счётчика — общие для калькулятора газа (GasBillCalculator),
 * разбора (data/guides/gas.ts), текстов (data/gasVars.ts), отопления дома (data/houseHeating.ts) и утепления
 * (data/insulationData.ts). Модуль без импортов.
 *
 * Цены — прайс АО «QazaqGaz Aimaq» с 01.12.2026, 1 группа (население) и IX группа (получатели АСП и жилищной помощи),
 * строки «с учётом тарифа на транспортировку». В прайсе ₸ за 1000 м³ без НДС, числа записаны как там; с НДС 16% их
 * переводит withVat(). Цена одна для квартиры и частного дома. Филиал работает на всю область: Конаев — цена
 * Алматинского филиала, Туркестан — Шымкентского (отдельной строки в прайсе нет), Жезказган — Карагандинского.
 *
 * `january` — прайс с 01.01.2026, `since` — с какой даты действует нынешняя цена (по 25 прайсам 2025–2026 годов; у Актобе
 * и Зайсана цена без НДС не менялась с осени 2025 года, но с 01.01.2026 НДС вырос с 12 до 16%).
 *
 * Обновлять: https://www.aimaq.kz/ru/ → «Тарифы и цены». Прайс выходит за 1–5 дней до начала месяца; файл с датой
 * может содержать только изменившиеся филиалы. В прайсе с 01.01.2027 их три: Атырау подорожал, Тараз и Уральск без
 * изменений. С того же дня у Алматы, Шымкента и Туркестана вырос тариф на транспортировку, розничные цены пока прежние.
 *
 * До 27.12.2026 в файле было шесть городов и придуманный «средний расход» (дом 45–65 м³ в месяц): такого источника нет.
 *
 * Нормы без счётчика — постановления акиматов, м³ на человека в месяц: плита при центральной горячей воде; плита и
 * газовая колонка; плита, когда горячей воды нет вообще. `heating` — м³ на 1 м² в месяц отопительного сезона.
 * - Астана: своей нормы на adilet.zan.kz нет, взята Акмолинская область (V16B0005480, ред. 2022 года);
 * - Шымкент: действует постановление Южно-Казахстанской области 2015 года, в Туркестанской с 2026 года те же числа;
 * - Костанай: в постановлении 2026 года норма отопления 14 м³ подписана «на человека» — опечатка, в прежней
 *   редакции те же 14 м³ на 1 м²;
 * - ЗКО: на отопление 5,5 м³ на 1 м² при площади до 80 м² и 6,5 свыше, платят равными частями круглый год.
 * Сверено 27.12.2026.
 */
interface Names {
  ru: string;
  kk: string;
}

export type Equipment = 'stove' | 'heater' | 'noHotWater';
export const EQUIPMENT: Equipment[] = ['stove', 'heater', 'noHotWater'];

export interface GasNorms extends Record<Equipment, number> {
  heating: number;
  /** Норма отопления для жилья больше 80 м², если она своя */
  heatingBig?: number;
  /** Отопление начисляют равными частями все 12 месяцев */
  yearRound?: boolean;
  /** Чья норма, если не своего региона */
  from?: Names;
  /** Постановление на adilet.zan.kz */
  doc: string;
}

export interface CityGas {
  id: string;
  name: Names;
  /** Подпись в списке, если цена действует шире города */
  label?: Names;
  /** ₸ за 1000 м³ без НДС: население, получатели АСП и жилищной помощи, население в январе 2026 года */
  net: number;
  netAid: number;
  january: number;
  /** С какой даты действует нынешняя цена, ДД.ММ.ГГГГ */
  since: string;
  /** Прайс, если он новее общего GAS_LIST */
  list?: { date: string; url: string };
  norms: GasNorms;
}

export const GAS_VAT = 1.16;
/** Цена за 1 м³ с НДС из строки прайса, до тиына */
export const withVat = (net: number) => Math.round((net * GAS_VAT) / 10) / 100;

/** Действующий прайс для всех филиалов; у города может быть свой, более новый (поле `list`) */
export const GAS_LIST = {
  date: '01.12.2026',
  url: 'https://www.aimaq.kz/wp-content/uploads/2026/11/ceny-s-01.12.2026-rus.doc',
};

/** Прайс с 01.01.2027: только Атырауский, Жамбылский и Западно-Казахстанский филиалы */
const LIST_2027 = {
  date: '01.01.2027',
  url: 'https://www.aimaq.kz/wp-content/uploads/2026/12/ceny-s-01.01.2027-rus.doc',
};
const JULY = '01.07.2026';

/** По алфавиту после трёх крупнейших городов: порядок списка в калькуляторе */
export const GAS_CITIES: CityGas[] = [
  {
    id: 'almaty', name: { ru: 'Алматы', kk: 'Алматы' },
    net: 54095.11, netAid: 29330.26, january: 39279.10, since: '05.09.2026',
    norms: { stove: 10, heater: 24, noHotWater: 14, heating: 6.7, doc: 'V16R0001297' },
  },
  {
    id: 'astana', name: { ru: 'Астана', kk: 'Астана' },
    net: 47250, netAid: 31469.01, january: 38473.26, since: JULY,
    norms: {
      stove: 9.3, heater: 23, noHotWater: 13.7, heating: 8.9, doc: 'V16B0005480',
      from: { ru: 'Акмолинской области', kk: 'Ақмола облысының' },
    },
  },
  {
    id: 'shymkent', name: { ru: 'Шымкент', kk: 'Шымкент' },
    net: 51782.66, netAid: 31199.38, january: 38746.61, since: JULY,
    norms: { stove: 10, heater: 24.4, noHotWater: 14.6, heating: 9.4, doc: 'V15U0003186' },
  },
  {
    id: 'aktau', name: { ru: 'Актау', kk: 'Ақтау' }, label: { ru: 'Актау, Мангистауская область', kk: 'Ақтау, Маңғыстау облысы' },
    net: 21827.81, netAid: 11415.05, january: 16123.19, since: JULY,
    norms: { stove: 10.27, heater: 25.05, noHotWater: 15.03, heating: 9.9, doc: 'V15M0002823' },
  },
  {
    id: 'aktobe', name: { ru: 'Актобе', kk: 'Ақтөбе' }, label: { ru: 'Актобе и область', kk: 'Ақтөбе және облыс' },
    net: 16466.94, netAid: 10112.42, january: 16466.94, since: '01.01.2026',
    norms: { stove: 9.74, heater: 24.09, noHotWater: 14.35, heating: 9.157, doc: 'V17C0005285' },
  },
  {
    id: 'atyrau', name: { ru: 'Атырау', kk: 'Атырау' }, label: { ru: 'Атырау и область', kk: 'Атырау және облыс' },
    net: 16224.14, netAid: 6478.76, january: 11691.95, since: '01.01.2027', list: LIST_2027,
    norms: { stove: 10.6, heater: 26.3, noHotWater: 15.7, heating: 12.4, doc: 'G25T000035A' },
  },
  {
    id: 'zhezkazgan', name: { ru: 'Жезказган', kk: 'Жезқазған' }, label: { ru: 'Жезказган, область Улытау', kk: 'Жезқазған, Ұлытау облысы' },
    net: 47250, netAid: 34391.85, january: 42592.42, since: JULY,
    norms: { stove: 9.1, heater: 22.2, noHotWater: 13.3, heating: 8.4, doc: 'G24H000501A' },
  },
  {
    id: 'zaisan', name: { ru: 'Зайсан', kk: 'Зайсаң' }, label: { ru: 'Зайсан, Восточный Казахстан', kk: 'Зайсаң, Шығыс Қазақстан' },
    net: 11942.77, netAid: 10142.36, january: 11942.77, since: '01.01.2026',
    norms: { stove: 9.74, heater: 24.09, noHotWater: 14.35, heating: 9.157, doc: 'V18V0005638' },
  },
  {
    id: 'karaganda', name: { ru: 'Караганда', kk: 'Қарағанды' }, label: { ru: 'Караганда и область', kk: 'Қарағанды және облыс' },
    net: 47250, netAid: 34391.85, january: 42592.42, since: JULY,
    norms: { stove: 9.4, heater: 23, noHotWater: 13.8, heating: 9.3, doc: 'G25K003112A' },
  },
  {
    id: 'konaev', name: { ru: 'Конаев', kk: 'Қонаев' }, label: { ru: 'Конаев, Алматинская область', kk: 'Қонаев, Алматы облысы' },
    net: 54095.11, netAid: 29330.26, january: 39279.10, since: '05.09.2026',
    norms: { stove: 10, heater: 24.5, noHotWater: 14.5, heating: 7, doc: 'G26D000124A' },
  },
  {
    id: 'kostanay', name: { ru: 'Костанай', kk: 'Қостанай' }, label: { ru: 'Костанай, Рудный и область', kk: 'Қостанай, Рудный және облыс' },
    net: 36090.89, netAid: 24596.48, january: 33543.28, since: JULY,
    norms: { stove: 13.3, heater: 25.8, noHotWater: 15.5, heating: 14, doc: 'G26N000254A' },
  },
  {
    id: 'kyzylorda', name: { ru: 'Кызылорда', kk: 'Қызылорда' }, label: { ru: 'Кызылорда и область', kk: 'Қызылорда және облыс' },
    net: 31708.55, netAid: 14153.15, january: 21544.31, since: JULY,
    norms: { stove: 10, heater: 18.5, noHotWater: 12.5, heating: 9.6, doc: 'V15L0005026' },
  },
  {
    id: 'taldykorgan', name: { ru: 'Талдыкорган', kk: 'Талдықорған' }, label: { ru: 'Талдыкорган, область Жетісу', kk: 'Талдықорған, Жетісу облысы' },
    net: 55535.29, netAid: 30446.25, january: 40510.27, since: '01.09.2026',
    norms: { stove: 11, heater: 27, noHotWater: 16, heating: 7, doc: 'G25I000256A' },
  },
  {
    id: 'taraz', name: { ru: 'Тараз', kk: 'Тараз' }, label: { ru: 'Тараз, Жамбылская область', kk: 'Тараз, Жамбыл облысы' },
    net: 50317.76, netAid: 27085.93, january: 36739.05, since: JULY, list: LIST_2027,
    norms: { stove: 10, heater: 24.4, noHotWater: 14.6, heating: 7.74, doc: 'V14G0002494' },
  },
  {
    id: 'turkestan', name: { ru: 'Туркестан', kk: 'Түркістан' }, label: { ru: 'Туркестан и область', kk: 'Түркістан және облыс' },
    net: 51782.66, netAid: 31199.38, january: 38746.61, since: JULY,
    norms: { stove: 10, heater: 24.4, noHotWater: 14.6, heating: 9.4, doc: 'G26U000057A' },
  },
  {
    id: 'uralsk', name: { ru: 'Уральск', kk: 'Орал' }, label: { ru: 'Уральск, Аксай и ЗКО', kk: 'Орал, Ақсай және БҚО' },
    net: 21703.08, netAid: 17416.87, january: 20128.66, since: '01.09.2026', list: LIST_2027,
    norms: { stove: 10.6, heater: 18.5, noHotWater: 13.5, heating: 5.5, heatingBig: 6.5, yearRound: true, doc: 'V15Z0003927' },
  },
];

export const gasCity = (id: string) => GAS_CITIES.find((c) => c.id === id);
/** ₸ за 1 м³ с НДС */
export const gasPrice = (c: CityGas, aid = false) => withVat(aid ? c.netAid : c.net);
/** Рост цены с января 2026 года, доля */
export const gasGrowth = (c: CityGas) => c.net / c.january - 1;

/** Цена филиалов без повторов: Конаев, Туркестан и Жезказган платят как соседи */
const BRANCHES = GAS_CITIES.filter((c) => !['konaev', 'turkestan', 'zhezkazgan'].includes(c.id));
/** Среднее по 13 филиалам — для городов без сетевого газа в калькуляторе утепления */
export const GAS_AVERAGE = Math.round((BRANCHES.reduce((sum, c) => sum + gasPrice(c), 0) / BRANCHES.length) * 100) / 100;

/** Норма отопления без счётчика, м³ на 1 м² в месяц */
export const heatingNorm = (n: GasNorms, area: number) => (n.heatingBig && area > 80 ? n.heatingBig : n.heating);
/** Объём за месяц без счётчика, м³ */
export const normVolume = (n: GasNorms, equipment: Equipment, people: number, area = 0) =>
  n[equipment] * people + heatingNorm(n, area) * area;
