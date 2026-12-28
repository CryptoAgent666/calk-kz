import type { PageGuide } from './types';
import { shy } from './shy';

// ⚠️ Rollover: константы года. В ветке rollover-2027 TeacherSalaryCalculator.tsx берёт МРП и МЗП
// из budgetConstants: YEAR 2027, MRP 4 693 (вычет 30 МРП = 140 790 ₸), MZP 110 000 (потолки
// ОПВ 50 МЗП и ВОСМС 20 МЗП зарплату учителя не задевают). БДО 17 697 ₸ в ветке не меняется
// («на 2027 изменений БДО не найдено — перепроверить после 01.01.2027»); коэффициенты прил. 2
// ПП № 1193, поправочный коэффициент 2,0 и доплаты прил. 4 тоже прежние.
const YEAR = 2026;
const BDO = 17_697;
const MRP = 4_325;
const MZP = 85_000;

// Логика — копия TeacherSalaryCalculator.tsx (ступень, стажевая полоса, нагрузка, доплаты, удержания)
const TEACHER_FACTOR = 2.0;
const NORM_HOURS = 16;
const OPV = 0.1;
const VOSMS = 0.02;
const IPN = 0.1;
const DEDUCTION_MRP = 30;
const RURAL = 0.25;
const CLASS_TEACHER_5_11 = 0.6; // % БДО, с учётом нагрузки
const NOTEBOOK = 0.4; // % БДО; в 5–11 классах — с учётом нагрузки

// Ступень 2 звена В2 (первая категория), 11 стажевых полос — прил. 2 ПП № 1193
const BANDS = [0, 1, 2, 3, 5, 7, 10, 13, 16, 20, 25];
const COEFF_TIER2 = [4.39, 4.5, 4.57, 4.65, 4.72, 4.79, 4.86, 4.95, 5.03, 5.12, 5.2];

type Ped = 'none' | 'moderator' | 'expert' | 'researcher' | 'master';
const PED_RATE: Record<Ped, number> = { none: 0, moderator: 0.3, expert: 0.35, researcher: 0.4, master: 0.5 };
const PEDS: Ped[] = ['none', 'moderator', 'expert', 'researcher', 'master'];

// Пример: учитель математики 5–11 классов, город, стаж 10 лет, педагог-модератор,
// 18 часов в неделю, классное руководство и проверка тетрадей
const EXPERIENCE = 10;
const HOURS = 18;
const PED: Ped = 'moderator';

const bandIndex = (years: number) => {
  for (let i = BANDS.length - 1; i >= 0; i--) if (years >= BANDS[i]) return i;
  return 0;
};

function pay(years: number, hours: number, ped: Ped, rural: boolean, classTeacher: boolean, notebook: boolean) {
  const coeff = COEFF_TIER2[bandIndex(years)];
  const baseOklad = Math.round(BDO * coeff * TEACHER_FACTOR);
  const loadFactor = hours / NORM_HOURS;
  const okladByLoad = Math.round(baseOklad * loadFactor);
  const pedBonus = Math.round(okladByLoad * PED_RATE[ped]);
  const ruralBonus = rural ? Math.round(okladByLoad * RURAL) : 0;
  const classBonus = classTeacher ? Math.round(CLASS_TEACHER_5_11 * BDO * loadFactor) : 0;
  const notebookBonus = notebook ? Math.round(NOTEBOOK * BDO * loadFactor) : 0;
  const gross = okladByLoad + pedBonus + ruralBonus + classBonus + notebookBonus;
  const opv = Math.round(Math.min(gross, 50 * MZP) * OPV);
  const vosms = Math.round(Math.min(gross, 20 * MZP) * VOSMS);
  const deduction = DEDUCTION_MRP * MRP;
  const taxable = Math.max(0, gross - opv - vosms - deduction);
  const ipn = Math.round(taxable * IPN);
  const net = gross - opv - vosms - ipn;
  return { coeff, baseOklad, okladByLoad, pedBonus, ruralBonus, classBonus, notebookBonus, gross, opv, vosms, deduction, taxable, ipn, net };
}

export const teacherSalaryGuide: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const r = pay(EXPERIENCE, HOURS, PED, false, true, true);
  const rural = pay(EXPERIENCE, HOURS, PED, true, true, true);
  const bi = bandIndex(EXPERIENCE);
  const band = bi + 1 < BANDS.length ? `${BANDS[bi]}–${BANDS[bi + 1]}` : `${BANDS[bi]}+`;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const coeffStr = f.num(r.coeff, 2);
  const factorStr = f.num(TEACHER_FACTOR, 1);

  const rowsFor = (labels: Record<Ped, string>) => PEDS.map((p) => {
    const t = pay(EXPERIENCE, NORM_HOURS, p, false, false, false);
    const tc = pay(EXPERIENCE, NORM_HOURS, p, false, true, false);
    return [
      PED_RATE[p] > 0 ? `${labels[p]}, +${pct(PED_RATE[p])}` : labels[p],
      // «на руки» — сразу за категорией: на телефоне итог виден без прокрутки таблицы
      f.num(t.net),
      f.num(tc.net),
      f.num(t.gross),
    ];
  });
  const t16 = pay(EXPERIENCE, NORM_HOURS, 'none', false, true, false);

  if (kk) {
    return {
      heading: `Мұғалімнің жалақысы қалай есептеледі: ${YEAR} жылғы сандармен мысал`,
      intro: `Қалалық мектептің 5–11 сыныптарында математика пәнінің мұғалімі. Өтілі ${EXPERIENCE} жыл, В2 буынының 2-сатысы (бірінші санат), педагог-модератор санаты бар. Жүктеме — аптасына ${HOURS} сағат, сынып жетекшілігі мен дәптер тексеру бар. Басқа қосымша ақылар жоқ.`,
      steps: [
        { title: 'Бір ставкаға лауазымдық жалақы', calc: `${f.num(BDO)} (БЛЖ) × ${coeffStr} (2-саты, өтілі ${band} жыл) × ${factorStr} (педагогтерге түзету коэффициенті)`, value: f.money(r.baseOklad), law: 'ҚР Үкіметінің № 1193 қаулысы, 3-т. 2) тт., 2-қосымша' },
        { title: 'Жүктеме бойынша жалақы', calc: `${f.num(r.baseOklad)} × ${HOURS} сағ ÷ ${NORM_HOURS} сағ (мектептегі норма)`, value: f.money(r.okladByLoad), law: '«Педагог мәртебесі туралы» Заң, 8-бап 3-т. 1) тт.; № 191 Қағидалар, 13-т.' },
        { title: `Педагог-модератор санаты үшін үстемақы ${pct(PED_RATE[PED])}`, calc: `${f.num(r.okladByLoad)} × ${pct(PED_RATE[PED])} — жүктеме бойынша жалақыдан`, value: f.money(r.pedBonus), law: '№ 1193 қаулы, 4-қосымша, 7-жол' },
        { title: 'Сынып жетекшілігі, 5–11 сыныптар', calc: `${f.num(BDO)} × ${pct(CLASS_TEACHER_5_11)} × ${HOURS} ÷ ${NORM_HOURS} — БЛЖ-нің пайызы, жүктемеге қарай`, value: f.money(r.classBonus), law: '№ 1193 қаулы, 4-қосымша, 2-жол 2) тт.; № 191 Қағидалар, 37-т.' },
        { title: 'Дәптер тексеру', calc: `${f.num(BDO)} × ${pct(NOTEBOOK)} × ${HOURS} ÷ ${NORM_HOURS}`, value: f.money(r.notebookBonus), law: '№ 1193 қаулы, 4-қосымша, 2-жол 3) тт.' },
        { title: 'Есептелген жалақы', calc: `${f.num(r.okladByLoad)} + ${f.num(r.pedBonus)} + ${f.num(r.classBonus)} + ${f.num(r.notebookBonus)}`, value: f.money(r.gross) },
        { title: 'МЗЖ 10%', calc: `${f.num(r.gross)} × 10%`, value: f.money(r.opv), law: 'ҚР Әлеуметтік кодексі, 249-бап 1-т.' },
        { title: 'МӘМС 2%', calc: `${f.num(r.gross)} × 2%`, value: f.money(r.vosms), law: '«МӘМС туралы» Заң, 28-бап 1-т.' },
        { title: 'ЖТС 10%', calc: `(${f.num(r.gross)} − ${f.num(r.opv)} − ${f.num(r.vosms)} − ${f.num(r.deduction)} (${DEDUCTION_MRP} АЕК шегерімі)) × 10% = ${f.num(r.taxable)} × 10%`, value: f.money(r.ipn), law: 'ҚР Салық кодексі, 363, 402, 403-баптар' },
      ],
      result: { label: 'Қолға тиетін сома', value: f.money(r.net) },
      note: `Ауылдық мектепте жалақы кемінде ${pct(RURAL)}-ға жоғары (мәслихат шешімі): калькулятор жүктеме бойынша жалақыға ${f.money(rural.ruralBonus)} қосады, есептелгені ${f.money(rural.gross)}, қолға ${f.money(rural.net)}. Оқушысы 15-тен аз сыныпта сынып жетекшілігі мен дәптер тексеру үшін қосымша ақы екі есе аз (4-қосымшаның 1-ескертпесі). 5–11 сыныптарда тіл мен әдебиет мұғалімдеріне дәптер тексеру үшін БЛЖ-нің 50%-ы төленеді.`,
      tables: [{
        heading: `${YEAR} жылы мұғалімнің жалақысы санаттар бойынша: кесте`,
        intro: `Бір ставка — аптасына ${NORM_HOURS} сағат, 2-саты (бірінші санат), өтілі ${EXPERIENCE} жыл, қалалық мектеп. Бір ставкаға лауазымдық жалақы — ${f.money(t16.baseOklad)}; санат үшін үстемақы осы сомадан пайызбен есептеледі.`,
        columns: ['Санат, үстемақы', 'Қолға, ₸', shy('Сынып жетек|шілігімен, ₸'), shy('Ұсталым|дарға дейін, ₸')],
        rows: rowsFor({ none: 'Педагог / санатсыз', moderator: 'Педагог-модератор', expert: 'Педагог-сарапшы', researcher: shy('Педагог-зерт|теуші'), master: 'Педагог-шебер' }),
        note: `«Сынып жетекшілігімен» бағаны — қолға тиетін сома 5–11 сыныптардағы сынып жетекшілігімен: ${f.num(BDO)} × ${pct(CLASS_TEACHER_5_11)} = ${f.money(t16.classBonus)}. Ауылдық үстеме мен дәптер тексеру кестеге кірмейді. Ұсталымдар: МЗЖ 10%, МӘМС 2%, ${DEDUCTION_MRP} АЕК (${f.money(DEDUCTION_MRP * MRP)}) шегерімінен кейін ЖТС 10%.`,
      }],
      lawHeading: 'Нормативтік база: есеп қандай заңдарға негізделген',
      laws: [
        { act: 'ҚР Үкіметінің 2015 жылғы 31 желтоқсандағы № 1193 қаулысы', article: '1-т. 1) тт., 3-т. 2) тт.', what: `базалық лауазымдық жалақы (БЛЖ) — ${f.money(BDO)}; лауазымдық жалақы = коэффициент × БЛЖ, мектеп педагогтеріне 2023 жылғы 1 қаңтардан ${factorStr} түзету коэффициенті қолданылады.`, doc: 'P1500001193' },
        { act: 'ҚР Үкіметінің № 1193 қаулысы', article: '1 және 2-қосымшалар', what: `мұғалім — В блогы, В2 буыны, санатына қарай 1–4 сатылар; БЛЖ-ге коэффициенттер 11 өтіл жолағы бойынша (2-саты, ${band} жыл — ${coeffStr}).`, doc: 'P1500001193' },
        { act: 'ҚР Үкіметінің № 1193 қаулысы', article: '4-қосымша, 7-жол', what: 'мұғалімдерге санат үшін қосымша ақы: педагог-модератор 30%, сарапшы 35%, зерттеуші 40%, шебер 50% — лауазымдық жалақыдан, нақты жүктемеге қарай.', doc: 'P1500001193' },
        { act: 'ҚР Үкіметінің № 1193 қаулысы', article: '4-қосымша, 1-жол 2) тт., 2-жол 2)–3) тт., 1-ескертпе', what: 'кабинет меңгерушілігі — БЛЖ-нің 20%-ы; сынып жетекшілігі — 1–4 сыныптарда 50%, 5–11 (12) сыныптарда 60%; дәптер тексеру — 40–50%; оқушысы 15-тен аз сыныптарда — осы қосымша ақылардың жартысы.', doc: 'P1500001193' },
        { act: '«Педагог мәртебесі туралы» ҚР Заңы', article: '8-бап 3-т. 1) тт.', what: 'орта білім беру ұйымдарында апталық оқу жүктемесінің нормасы — 16 сағат.', doc: 'Z1900000293' },
        { act: '«Педагог мәртебесі туралы» ҚР Заңы', article: '12-бап 5-т. 1) тт.', what: 'ауылдық елді мекендегі педагогтің жалақысы мен ставкасы мәслихат шешімімен қаладағыдан кемінде 25%-ға жоғары белгіленеді.', doc: 'Z1900000293' },
        { act: 'Педагогтердің жалақысын есептеу қағидалары (ҚР БҒМ 2020 жылғы 11 мамырдағы № 191 бұйрығы)', article: '13 және 37-т.', what: 'мұғалімнің айлық жалақысы = лауазымдық жалақы × нақты апталық жүктеме ÷ норма; қосымша ақылар нақты жүктемеден есептеледі, 1–4 сыныптардың негізгі мұғалімінің дәптер тексеруінен басқа.', doc: 'V2000020622' },
        { act: 'ҚР Әлеуметтік кодексі', article: '249-бап 1-т.', what: 'міндетті зейнетақы жарналары — табыстың 10%-ы, айына 50 ЕТЖ-дан аспайтын табыстан.', doc: 'K2300000224' },
        { act: '«Міндетті әлеуметтік медициналық сақтандыру туралы» ҚР Заңы', article: '28-бап 1-т.', what: 'қызметкердің МӘМС жарнасы — табыстың 2%-ы.', doc: 'Z1500000405' },
        { act: 'ҚР Салық кодексі', article: '363, 402, 403-баптар', what: 'ЖТС мөлшерлемесі 10% (жылына 8 500 АЕК-ке дейін); МЗЖ мен МӘМС шегеріледі; айына 30 АЕК базалық шегерім.', doc: 'K2500000214' },
      ],
    };
  }

  return {
    heading: `Как рассчитать зарплату учителя в ${YEAR} году: пример на цифрах`,
    intro: `Учитель математики в городской школе, 5–11 классы. Стаж ${EXPERIENCE} лет, ступень 2 звена В2 (первая категория), категория «педагог-модератор». Нагрузка ${HOURS} часов в неделю, есть классное руководство и проверка тетрадей. Других доплат нет.`,
    steps: [
      { title: 'Должностной оклад за ставку', calc: `${f.num(BDO)} (БДО) × ${coeffStr} (ступень 2, стаж ${band} лет) × ${factorStr} (поправочный коэффициент педагогов)`, value: f.money(r.baseOklad), law: 'ПП РК № 1193, п. 3 пп. 2, прил. 2' },
      { title: 'Оклад по нагрузке', calc: `${f.num(r.baseOklad)} × ${HOURS} ч ÷ ${NORM_HOURS} ч (норма для школы)`, value: f.money(r.okladByLoad), law: 'Закон «О статусе педагога», ст. 8 п. 3 пп. 1; Правила № 191, п. 13' },
      { title: `Доплата за категорию «педагог-модератор» ${pct(PED_RATE[PED])}`, calc: `${f.num(r.okladByLoad)} × ${pct(PED_RATE[PED])} — от оклада по нагрузке`, value: f.money(r.pedBonus), law: 'ПП РК № 1193, прил. 4, стр. 7' },
      { title: 'Классное руководство, 5–11 классы', calc: `${f.num(BDO)} × ${pct(CLASS_TEACHER_5_11)} × ${HOURS} ÷ ${NORM_HOURS} — процент от БДО, по нагрузке`, value: f.money(r.classBonus), law: 'ПП РК № 1193, прил. 4, стр. 2 пп. 2; Правила № 191, п. 37' },
      { title: 'Проверка тетрадей', calc: `${f.num(BDO)} × ${pct(NOTEBOOK)} × ${HOURS} ÷ ${NORM_HOURS}`, value: f.money(r.notebookBonus), law: 'ПП РК № 1193, прил. 4, стр. 2 пп. 3' },
      { title: 'Начислено', calc: `${f.num(r.okladByLoad)} + ${f.num(r.pedBonus)} + ${f.num(r.classBonus)} + ${f.num(r.notebookBonus)}`, value: f.money(r.gross) },
      { title: 'ОПВ 10%', calc: `${f.num(r.gross)} × 10%`, value: f.money(r.opv), law: 'Социальный кодекс РК, ст. 249 п. 1' },
      { title: 'ВОСМС 2%', calc: `${f.num(r.gross)} × 2%`, value: f.money(r.vosms), law: 'Закон об ОСМС, ст. 28 п. 1' },
      { title: 'ИПН 10%', calc: `(${f.num(r.gross)} − ${f.num(r.opv)} − ${f.num(r.vosms)} − ${f.num(r.deduction)} (вычет ${DEDUCTION_MRP} МРП)) × 10% = ${f.num(r.taxable)} × 10%`, value: f.money(r.ipn), law: 'НК РК, ст. 363, 402 и 403' },
    ],
    result: { label: 'На руки', value: f.money(r.net) },
    note: `В сельской школе оклад выше не меньше чем на ${pct(RURAL)} (решение маслихата): калькулятор добавляет ${f.money(rural.ruralBonus)} к окладу по нагрузке, начислено ${f.money(rural.gross)}, на руки ${f.money(rural.net)}. В классе меньше 15 учеников доплаты за классное руководство и тетради вдвое меньше (прил. 4, примечание 1). Учителям языков и литературы в 5–11 классах за тетради платят 50% БДО.`,
    tables: [{
      heading: `Зарплата учителя в ${YEAR} году по категориям: таблица`,
      intro: `Одна ставка — ${NORM_HOURS} часов в неделю, ступень 2 (первая категория), стаж ${EXPERIENCE} лет, городская школа. Оклад за ставку — ${f.money(t16.baseOklad)}; доплата за категорию — процент от этой суммы.`,
      columns: ['Категория и доплата', 'На руки, ₸', shy('С классным руко|водством, ₸'), shy('До удер|жаний, ₸')],
      rows: rowsFor({ none: 'Педагог / без категории', moderator: 'Педагог-модератор', expert: 'Педагог-эксперт', researcher: shy('Педагог-иссле|дователь'), master: 'Педагог-мастер' }),
      note: `Столбец «С классным руководством» — сумма на руки с классным руководством в 5–11 классах: ${f.num(BDO)} × ${pct(CLASS_TEACHER_5_11)} = ${f.money(t16.classBonus)}. Сельская надбавка и проверка тетрадей в таблицу не входят. Удержания: ОПВ 10%, ВОСМС 2%, ИПН 10% после вычета ${DEDUCTION_MRP} МРП (${f.money(DEDUCTION_MRP * MRP)}).`,
    }],
    laws: [
      { act: 'Постановление Правительства РК от 31.12.2015 № 1193', article: 'п. 1 пп. 1, п. 3 пп. 2', what: `базовый должностной оклад (БДО) — ${f.money(BDO)}; должностной оклад = коэффициент × БДО, для педагогов школ с 1 января 2023 года применяется поправочный коэффициент ${factorStr}.`, doc: 'P1500001193' },
      { act: 'Постановление Правительства РК № 1193', article: 'прил. 1 и 2', what: `учитель — блок В, звено В2, ступени 1–4 по категории; коэффициенты к БДО по 11 стажевым полосам (ступень 2, стаж ${band} лет — ${coeffStr}).`, doc: 'P1500001193' },
      { act: 'Постановление Правительства РК № 1193', article: 'прил. 4, стр. 7', what: 'доплата учителям за категорию: педагог-модератор 30%, эксперт 35%, исследователь 40%, мастер 50% должностного оклада с учётом фактической нагрузки.', doc: 'P1500001193' },
      { act: 'Постановление Правительства РК № 1193', article: 'прил. 4, стр. 1 пп. 2, стр. 2 пп. 2–3, примечание 1', what: 'заведование кабинетом — 20% БДО; классное руководство — 50% БДО в 1–4 классах и 60% в 5–11 (12); проверка тетрадей — 40–50% БДО; в классах меньше 15 учеников — половина этих доплат.', doc: 'P1500001193' },
      { act: 'Закон РК «О статусе педагога»', article: 'ст. 8 п. 3 пп. 1', what: 'норма учебной нагрузки в организациях среднего образования — 16 часов в неделю.', doc: 'Z1900000293' },
      { act: 'Закон РК «О статусе педагога»', article: 'ст. 12 п. 5 пп. 1', what: 'педагогу в сельском населённом пункте оклады и ставки повышают не меньше чем на 25% по сравнению с городскими — решением маслихата.', doc: 'Z1900000293' },
      { act: 'Правила исчисления заработной платы педагогов (приказ МОН РК от 11.05.2020 № 191)', article: 'п. 13 и 37', what: 'зарплата учителя = оклад × фактическая нагрузка в неделю ÷ норма; доплаты считаются от фактической нагрузки, кроме проверки тетрадей у основного учителя 1–4 классов.', doc: 'V2000020622' },
      { act: 'Социальный кодекс РК', article: 'ст. 249 п. 1', what: 'обязательные пенсионные взносы — 10% дохода, доход для взносов не больше 50 МЗП в месяц.', doc: 'K2300000224' },
      { act: 'Закон РК «Об обязательном социальном медицинском страховании»', article: 'ст. 28 п. 1', what: 'взносы ВОСМС работника — 2% дохода.', doc: 'Z1500000405' },
      { act: 'Налоговый кодекс РК', article: 'ст. 363, 402 и 403', what: 'ставка ИПН 10% (до 8 500 МРП в год); ОПВ и ВОСМС вычитаются из дохода; базовый вычет 30 МРП в месяц.', doc: 'K2500000214' },
    ],
  };
};
