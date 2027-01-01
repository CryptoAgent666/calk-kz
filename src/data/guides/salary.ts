import type { PageGuide } from './types';

// ⚠️ Rollover: константы года — 2027 (src/data/budgetConstants.ts и
// src/utils/salary2026.ts): YEAR 2027, MZP 110 000, MRP 4 693 (вычет 30 МРП = 140 790 ₸,
// минимум объекта СН 14 МРП = 65 702 ₸, порог ставки 15 % — 8 500 МРП = 39 890 500 ₸ в год),
// OPVR_RATE 0.045 (Соцкодекс ст. 251 п. 1: 4,5 % с 2027 года, 5 % с 2028). Ставки ОПВ 10 %,
// ВОСМС 2 %, ИПН 10/15 %, СО 5 %, ООСМС 3 %, СН 6 % и потолки в МЗП (50/20/7/40) не меняются.
// Закон о бюджете на 2027–2029 годы (№ 14-I от 30.11.2026) в «Әділет» — Z2600000014:
// заменить BUDGET_LAW (doc, статью — там ст. 8).
const YEAR = 2027;
const MZP = 110000;
const MRP = 4693;
const OPVR_RATE = 0.045;
// Закон о бюджете на 2027–2029 годы (№ 14-I от 30.11.2026) в «Әділет» на 03.12.2026 ещё нет —
// ссылка не строится (doc пустой). Когда опубликуют, вписать doc (вероятно Z26000000xx).
const BUDGET_LAW: { ru: { act: string; article: string }; kk: { act: string; article: string }; doc?: string } = {
  ru: { act: 'Закон РК от 30.11.2026 № 14-I «О республиканском бюджете на 2027–2029 годы»', article: 'ст. 8' },
  kk: { act: '«2027–2029 жылдарға арналған республикалық бюджет туралы» ҚР 30.11.2026 № 14-I Заңы', article: '8-бап' },
  doc: 'Z2600000014',
};

// Ставки и базы — как в src/utils/salary2026.ts
const OPV_RATE = 0.1;
const VOSMS_RATE = 0.02;
const IPN_RATE = 0.1;
const IPN_RATE_HIGH = 0.15;
const IPN_THRESHOLD_MRP = 8500; // в год
const DEDUCTION_MRP = 30; // базовый вычет в месяц
const SO_RATE = 0.05;
const OOSMS_RATE = 0.03;
const SN_RATE = 0.06;
const SN_MIN_MRP = 14;
const OPV_MAX_MZP = 50; // ОПВ и ОПВР
const VOSMS_MAX_MZP = 20;
const SO_MAX_MZP = 7;
const OOSMS_MAX_MZP = 40;

// Пример: оклад 400 000 ₸, резидент, основное место работы, вычет 30 МРП, родился после 1975 года
const GROSS = 400_000;
const TABLE_SALARIES = [MZP, 150_000, 200_000, 300_000, 500_000, 1_000_000];

const calc = (gross: number, withDeduction = true) => {
  const opv = Math.min(gross, OPV_MAX_MZP * MZP) * OPV_RATE;
  const vosms = Math.min(gross, VOSMS_MAX_MZP * MZP) * VOSMS_RATE;
  const deduction = withDeduction ? DEDUCTION_MRP * MRP : 0;
  const taxable = Math.max(0, gross - opv - vosms - deduction);
  const threshold = (IPN_THRESHOLD_MRP * MRP) / 12;
  const ipn = taxable <= threshold ? taxable * IPN_RATE : threshold * IPN_RATE + (taxable - threshold) * IPN_RATE_HIGH;
  const snBase = Math.max(gross - opv - vosms, SN_MIN_MRP * MRP);
  const sn = snBase * SN_RATE;
  const soBase = Math.min(Math.max(gross - opv, MZP), SO_MAX_MZP * MZP);
  const so = soBase * SO_RATE;
  const oosms = Math.min(gross, OOSMS_MAX_MZP * MZP) * OOSMS_RATE;
  const opvr = Math.min(Math.max(gross, MZP), OPV_MAX_MZP * MZP) * OPVR_RATE;
  const deducted = opv + vosms + ipn;
  const employer = sn + so + oosms + opvr;
  return { opv, vosms, deduction, taxable, ipn, deducted, net: gross - deducted, sn, so, soBase, oosms, opvr, employer, cost: gross + employer };
};

export const salaryGuide: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const r = calc(GROSS);
  const second = calc(GROSS, false);
  const opvrPct = f.num(OPVR_RATE * 100, Number.isInteger(OPVR_RATE * 100) ? 0 : 1);
  const ipnFreeUpTo = Math.floor((DEDUCTION_MRP * MRP) / (1 - OPV_RATE - VOSMS_RATE));
  const soCap = SO_MAX_MZP * MZP;
  const big = calc(TABLE_SALARIES[TABLE_SALARIES.length - 1]);
  const yearThreshold = IPN_THRESHOLD_MRP * MRP;
  const ipnCalc = r.taxable <= yearThreshold / 12 ? `${f.num(r.taxable)} × 10%` : `${f.num(yearThreshold / 12, 2)} × 10% + ${f.num(r.taxable - yearThreshold / 12, 2)} × 15%`;
  const soCalc = r.soBase === GROSS - r.opv; // база СО не упёрлась ни в 1 МЗП, ни в 7 МЗП

  const rows = (mzpLabel: string) => TABLE_SALARIES.map((s) => {
    const x = calc(s);
    // «на руки» — второй колонкой: на телефоне итог виден без прокрутки таблицы
    // ОПВ и ВОСМС — одним столбцом (12% оклада): шесть столбцов на телефоне не помещаются
    return [s === MZP ? `${f.num(s)} (${mzpLabel})` : s % 1e6 ? f.num(s) : `${f.num(s / 1e6)} млн`, f.num(x.net), f.num(x.opv + x.vosms), f.num(x.ipn), f.num(x.employer)];
  });

  if (kk) {
    return {
      heading: `Қолға тиетін жалақы қалай есептеледі: ${YEAR} жылғы сандармен мысал`,
      intro: `Айлық жалақы ${f.money(GROSS)}, қызметкер — ҚР резиденті, бұл оның негізгі жұмыс орны, өтініш бойынша 30 АЕК шегерімі қолданылады. Қызметкер 1975 жылғы 1 қаңтардан кейін туған, жеңілдігі мен мүгедектігі жоқ.`,
      steps: [
        { title: 'МЗЖ 10%', calc: `${f.num(GROSS)} × 10%`, value: f.money(r.opv), law: 'ҚР Әлеуметтік кодексі, 249-бап 1-т.' },
        { title: 'МӘМС 2%', calc: `${f.num(GROSS)} × 2%`, value: f.money(r.vosms), law: '«МӘМС туралы» Заң, 28-бап 1-т.' },
        { title: 'Салық салынатын табыс', calc: `${f.num(GROSS)} − ${f.num(r.opv)} МЗЖ − ${f.num(r.vosms)} МӘМС − ${f.num(r.deduction)} базалық шегерім (${DEDUCTION_MRP} × ${f.num(MRP)})`, value: f.money(r.taxable), law: 'ҚР Салық кодексі, 402 және 403-баптар' },
        { title: 'ЖТС 10%', calc: ipnCalc, value: f.money(r.ipn), law: 'ҚР Салық кодексі, 363-бап 1) тт.' },
        { title: `ЖМЗЖ ${opvrPct}% — жұмыс беруші есебінен`, calc: `${f.num(GROSS)} × ${opvrPct}%`, value: f.money(r.opvr), law: 'ҚР Әлеуметтік кодексі, 251-бап 1-т.' },
        { title: 'ӘА 5%', calc: soCalc ? `(${f.num(GROSS)} − ${f.num(r.opv)} МЗЖ) × 5%` : `${f.num(r.soBase)} × 5%`, value: f.money(r.so), law: 'ҚР Әлеуметтік кодексі, 244-бап 1-т., 245-бап 1-т.' },
        { title: 'ЖМӘМС 3%', calc: `${f.num(GROSS)} × 3%`, value: f.money(r.oosms), law: '«МӘМС туралы» Заң, 27-бап 1-т.' },
        { title: 'ӘС 6%', calc: `(${f.num(GROSS)} − ${f.num(r.opv)} МЗЖ − ${f.num(r.vosms)} МӘМС) × 6%`, value: f.money(r.sn), law: 'ҚР Салық кодексі, 556 және 557-баптар' },
      ],
      result: { label: 'Қолға тиетін сома', value: f.money(r.net) },
      note: `Қолға: ${f.num(GROSS)} − ${f.num(r.opv)} − ${f.num(r.vosms)} − ${f.num(r.ipn)} = ${f.money(r.net)}. Жалақыдан бөлек жұмыс беруші ${f.num(r.opvr)} + ${f.num(r.so)} + ${f.num(r.oosms)} + ${f.num(r.sn)} = ${f.money(r.employer)} төлейді, қызметкердің толық құны — ${f.money(r.cost)}. 30 АЕК шегерімі басқа жұмыс орнында қолданылса, мұнда ЖТС — ${f.money(second.ipn)}, қолға — ${f.money(second.net)}. 1975 жылғы 1 қаңтарға дейін туған қызметкер үшін ЖМЗЖ төленбейді. ${YEAR} жылы ӘС ӘА сомасына азайтылмайды.`,
      tables: [{
        heading: `${YEAR} жылы қолға қанша тиеді: жалақы бойынша кесте`,
        intro: `Резидент, негізгі жұмыс орны, 30 АЕК шегерімі (${f.money(DEDUCTION_MRP * MRP)}), жеңілдіксіз. МЗЖ (10%) мен МӘМС (2%) бір бағанда. Соңғы баған — жұмыс беруші жалақыдан бөлек төлейтін ЖМЗЖ, ӘА, ЖМӘМС және ӘС.`,
        columns: ['Жалақы', 'Қолға, ₸', 'МЗЖ + МӘМС', 'ЖТС, ₸', 'Жұмыс беруші төлейді'],
        rows: rows('ЕТЖ'),
        note: `Жалақы ${f.money(ipnFreeUpTo)} немесе одан аз болса, ЖТС 0 ₸: МЗЖ, МӘМС және 30 АЕК шегерілгеннен кейін салық салынатын табыс қалмайды. ӘА 7 ЕТЖ-ден (${f.money(soCap)}) жоғары базадан есептелмейді, сондықтан ${f.money(TABLE_SALARIES[TABLE_SALARIES.length - 1])} жалақыда ӘА — ${f.money(big.so)}. 15% мөлшерлеме жылына ${f.money(yearThreshold)}-ден (8 500 АЕК) асатын салық салынатын табысқа ғана қолданылады, кестеде ондай жалақы жоқ.`,
      }],
      lawHeading: 'Нормативтік база: есеп қандай заңдарға негізделген',
      laws: [
        { act: 'ҚР Әлеуметтік кодексі', article: '249-бап 1-т. 1) тт.', what: 'міндетті зейнетақы жарналары (МЗЖ) — айлық табыстың 10%-ы; табыс 50 ЕТЖ-ден жоғары алынбайды.', doc: 'K2300000224' },
        { act: '«Міндетті әлеуметтік медициналық сақтандыру туралы» ҚР Заңы', article: '28-бап 1 және 5-2-т.', what: 'қызметкердің МӘМС жарналары — табыстың 2%-ы; табыс 20 ЕТЖ-ден жоғары алынбайды.', doc: 'Z1500000405' },
        { act: 'ҚР Салық кодексі', article: '402 және 403-баптар', what: 'МЗЖ мен МӘМС табыстан ЖТС есептелгенге дейін шегеріледі; базалық салықтық шегерім — әр айға 30 АЕК, жылына 360 АЕК-тен аспайды.', doc: 'K2500000214' },
        { act: 'ҚР Салық кодексі', article: '437-бап 2–3-т.', what: 'базалық шегерім қызметкердің өтініші бойынша және тек бір салық агентінде қолданылады.', doc: 'K2500000214' },
        { act: 'ҚР Салық кодексі', article: '363-бап 1) тт.', what: 'ЖТС — жылына 8 500 АЕК-ке дейінгі салық салынатын табыстан 10%, асқан бөлігінен 15%.', doc: 'K2500000214' },
        { act: 'ҚР Әлеуметтік кодексі', article: '251-бап 1–2-т., 248-бап 6-т.', what: 'жұмыс берушінің міндетті зейнетақы жарналары (ЖМЗЖ): 2026 жылы 3,5%, 2027 жылы 4,5%, 2028 жылдан 5%; база 1 ЕТЖ-ден кем емес, 50 ЕТЖ-ден көп емес; 1975 жылғы 1 қаңтарға дейін туғандар, зейнеткерлік жастағылар және мерзімсіз I–II топ мүгедектігі барлар үшін төленбейді.', doc: 'K2300000224' },
        { act: 'ҚР Әлеуметтік кодексі', article: '244-бап 1-т., 245-бап 1-т.', what: 'әлеуметтік аударымдар (ӘА) — 5%; объектісі — табыс минус МЗЖ, 7 ЕТЖ-ден аспайды; ЕТЖ-дан аз болса, ӘА ЕТЖ-дан есептеледі.', doc: 'K2300000224' },
        { act: '«Міндетті әлеуметтік медициналық сақтандыру туралы» ҚР Заңы', article: '27-бап 1 және 2-2-т.', what: 'жұмыс берушінің МӘМС аударымдары (ЖМӘМС) — 3%; табыс 40 ЕТЖ-ден жоғары алынбайды.', doc: 'Z1500000405' },
        { act: 'ҚР Салық кодексі', article: '556-бап 2–3-т., 557-бап 1-т.', what: 'әлеуметтік салық (ӘС) — МЗЖ мен МӘМС шегерілген табыстан 6%; объект 14 АЕК-тен аз болса, ӘС 14 АЕК-тен есептеледі.', doc: 'K2500000214' },
        { act: BUDGET_LAW.kk.act, article: BUDGET_LAW.kk.article, what: `ЕТЖ — ${f.money(MZP)}, АЕК — ${f.money(MRP)}.`, doc: BUDGET_LAW.doc },
      ],
    };
  }

  return {
    heading: `Как рассчитать зарплату на руки: пример на цифрах ${YEAR} года`,
    intro: `Оклад ${f.money(GROSS)} в месяц, работник — резидент РК, это основное место работы, по заявлению применяется вычет 30 МРП. Работник родился после 1 января 1975 года, льгот и инвалидности нет.`,
    steps: [
      { title: 'ОПВ 10%', calc: `${f.num(GROSS)} × 10%`, value: f.money(r.opv), law: 'Соцкодекс РК, ст. 249 п. 1' },
      { title: 'ВОСМС 2%', calc: `${f.num(GROSS)} × 2%`, value: f.money(r.vosms), law: 'Закон об ОСМС, ст. 28 п. 1' },
      { title: 'Облагаемый доход', calc: `${f.num(GROSS)} − ${f.num(r.opv)} ОПВ − ${f.num(r.vosms)} ВОСМС − ${f.num(r.deduction)} базовый вычет (${DEDUCTION_MRP} × ${f.num(MRP)})`, value: f.money(r.taxable), law: 'НК РК, ст. 402 и 403' },
      { title: 'ИПН 10%', calc: ipnCalc, value: f.money(r.ipn), law: 'НК РК, ст. 363 пп. 1' },
      { title: `ОПВР ${opvrPct}% — за счёт работодателя`, calc: `${f.num(GROSS)} × ${opvrPct}%`, value: f.money(r.opvr), law: 'Соцкодекс РК, ст. 251 п. 1' },
      { title: 'СО 5%', calc: soCalc ? `(${f.num(GROSS)} − ${f.num(r.opv)} ОПВ) × 5%` : `${f.num(r.soBase)} × 5%`, value: f.money(r.so), law: 'Соцкодекс РК, ст. 244 п. 1, ст. 245 п. 1' },
      { title: 'ООСМС 3%', calc: `${f.num(GROSS)} × 3%`, value: f.money(r.oosms), law: 'Закон об ОСМС, ст. 27 п. 1' },
      { title: 'СН 6%', calc: `(${f.num(GROSS)} − ${f.num(r.opv)} ОПВ − ${f.num(r.vosms)} ВОСМС) × 6%`, value: f.money(r.sn), law: 'НК РК, ст. 556 и 557' },
    ],
    result: { label: 'На руки', value: f.money(r.net) },
    note: `На руки: ${f.num(GROSS)} − ${f.num(r.opv)} − ${f.num(r.vosms)} − ${f.num(r.ipn)} = ${f.money(r.net)}. Сверх оклада работодатель платит ${f.num(r.opvr)} + ${f.num(r.so)} + ${f.num(r.oosms)} + ${f.num(r.sn)} = ${f.money(r.employer)}, всего работник обходится в ${f.money(r.cost)}. Если вычет 30 МРП применяется на другом месте работы, здесь ИПН — ${f.money(second.ipn)}, на руки — ${f.money(second.net)}. За работника, родившегося до 1 января 1975 года, ОПВР не платят. В ${YEAR} году СН не уменьшается на сумму СО.`,
    tables: [{
      heading: `Сколько на руки в ${YEAR} году: таблица по окладу`,
      intro: `Резидент, основное место работы, вычет 30 МРП (${f.money(DEDUCTION_MRP * MRP)}), без льгот. ОПВ (10%) и ВОСМС (2%) — в одном столбце. Последний столбец — ОПВР, СО, ООСМС и СН, которые работодатель платит сверх оклада.`,
      columns: ['Оклад, ₸', 'На руки, ₸', 'ОПВ + ВОСМС', 'ИПН, ₸', 'Сверху платит работо\u00ADдатель'],
      rows: rows('МЗП'),
      note: `При окладе до ${f.money(ipnFreeUpTo)} ИПН 0 ₸: после ОПВ, ВОСМС и вычета 30 МРП облагать нечего. СО не считаются с базы выше 7 МЗП (${f.money(soCap)}), поэтому при окладе ${f.money(TABLE_SALARIES[TABLE_SALARIES.length - 1])} СО — ${f.money(big.so)}. Ставка ИПН 15% действует только для облагаемого дохода сверх 8 500 МРП в год (${f.money(yearThreshold)}), в таблице таких окладов нет.`,
    }],
    laws: [
      { act: 'Социальный кодекс РК', article: 'ст. 249 п. 1 пп. 1', what: 'обязательные пенсионные взносы (ОПВ) — 10% ежемесячного дохода; доход для взносов не больше 50 МЗП.', doc: 'K2300000224' },
      { act: 'Закон РК «Об обязательном социальном медицинском страховании»', article: 'ст. 28 п. 1 и 5-2', what: 'взносы работника (ВОСМС) — 2% дохода; доход для взносов не больше 20 МЗП.', doc: 'Z1500000405' },
      { act: 'Налоговый кодекс РК', article: 'ст. 402 и 403', what: 'ОПВ и ВОСМС вычитаются из дохода до расчёта ИПН; базовый вычет — 30 МРП за каждый месяц, не больше 360 МРП в год.', doc: 'K2500000214' },
      { act: 'Налоговый кодекс РК', article: 'ст. 437 п. 2–3', what: 'базовый вычет применяется по заявлению работника и только у одного налогового агента.', doc: 'K2500000214' },
      { act: 'Налоговый кодекс РК', article: 'ст. 363 пп. 1', what: 'ИПН — 10% с облагаемого дохода до 8 500 МРП за год, 15% с превышения.', doc: 'K2500000214' },
      { act: 'Социальный кодекс РК', article: 'ст. 251 п. 1–2, ст. 248 п. 6', what: 'ОПВР: 3,5% в 2026 году, 4,5% в 2027, 5% с 2028; база не меньше 1 МЗП и не больше 50 МЗП; не платятся за родившихся до 1 января 1975 года, пенсионеров по возрасту и лиц с инвалидностью I–II группы бессрочно.', doc: 'K2300000224' },
      { act: 'Социальный кодекс РК', article: 'ст. 244 п. 1, ст. 245 п. 1', what: 'социальные отчисления (СО) — 5%; объект — доход минус ОПВ, не больше 7 МЗП; если он меньше МЗП, СО считаются с МЗП.', doc: 'K2300000224' },
      { act: 'Закон РК «Об обязательном социальном медицинском страховании»', article: 'ст. 27 п. 1 и 2-2', what: 'отчисления работодателя (ООСМС) — 3%; доход для отчислений не больше 40 МЗП.', doc: 'Z1500000405' },
      { act: 'Налоговый кодекс РК', article: 'ст. 556 п. 2–3, ст. 557 п. 1', what: 'социальный налог (СН) — 6% с дохода за минусом ОПВ и ВОСМС; если объект меньше 14 МРП, СН считается с 14 МРП.', doc: 'K2500000214' },
      { act: BUDGET_LAW.ru.act, article: BUDGET_LAW.ru.article, what: `МЗП — ${f.money(MZP)}, МРП — ${f.money(MRP)}.`, doc: BUDGET_LAW.doc },
    ],
  };
};
