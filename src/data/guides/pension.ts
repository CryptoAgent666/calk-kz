import type { PageGuide } from './types';

// ⚠️ Rollover: константы года — 2027 (src/data/budgetConstants.ts и
// PensionCalculator.tsx): YEAR 2027, PM 55 173, MRP 4 693 (потолок дохода 55 МРП = 258 115 ₸),
// MIN_PENSION 74 919 (12 минимальных пенсий = 899 028 ₸), MIN_BASE_PENSION 38 622,
// BASE_MAX_PCT 120 (Соцкодекс ст. 206 п. 1 «с 1 января 2027 года»: потолок наступает на 35-м году
// стажа, строки таблицы перестраиваются сами). Закон о бюджете на 2027–2029 годы (№ 14-I от
// 30.11.2026) в «Әділет» — Z2600000014: заменить BUDGET_LAW (doc, статью — там ст. 8).
// Ставки ст. 206/210/211 и Методики ПП № 521 (6,5 %, +5 %, 70 % ПМ, 12 мин. пенсий) в 2027 те же.
const YEAR = 2027;
const PM = 55173;
const MRP = 4693;
const MIN_PENSION = 74919;
const MIN_BASE_PENSION = 38622;
const BASE_MAX_PCT = 120;
// Закон о бюджете на 2027–2029 годы (№ 14-I от 30.11.2026) в «Әділет» на 03.12.2026 ещё нет —
// ссылка не строится (doc пустой). Когда опубликуют, вписать doc (вероятно Z26000000xx).
const BUDGET_LAW: { ru: { act: string; article: string }; kk: { act: string; article: string }; doc?: string } = {
  ru: { act: 'Закон РК от 30.11.2026 № 14-I «О республиканском бюджете на 2027–2029 годы»', article: 'ст. 8' },
  kk: { act: '«2027–2029 жылдарға арналған республикалық бюджет туралы» ҚР 30.11.2026 № 14-I Заңы', article: '8-бап' },
  doc: 'Z2600000014',
};

// Формулы — как в PensionCalculator.tsx
const BASE_MIN_PCT = 70; // ст. 206 п. 1: при стаже 10 лет и меньше
const BASE_STEP_PCT = 2; // за каждый полный год сверх 10
const BASE_FREE_YEARS = 10;
const SOL_RATE = 0.6; // ст. 210 п. 1
const SOL_STEP = 0.01; // ст. 210 п. 5: +1 % за год сверх нормы
const SOL_MAX = 0.75;
const SOL_CAP_MRP = 55; // ст. 211 п. 2
const NORM_MEN = 25; // ст. 210 п. 4
const NORM_WOMEN = 20;
const ENPF_RATE = 0.065; // Методика к ПП № 521, приложение
const ENPF_FLOOR_PM = 0.7; // не меньше 70 % ПМ
const LUMP_SUM_MIN_PENSIONS = 12; // до 12 минимальных пенсий — единовременно
const RETIREMENT_AGE_MEN = 63; // ст. 207 п. 1

// Пример: мужчина выходит на пенсию в этом году; 15 лет стажа до 1998 года и 17 лет с взносами после,
// средний доход за 3 года подряд 300 000 ₸ (выше потолка 55 МРП), в ЕНПФ 8 млн ₸.
const BIRTH_YEAR = YEAR - RETIREMENT_AGE_MEN;
const STAGE_BEFORE = 15;
const STAGE_AFTER = 17;
const INCOME = 300_000;
const SAVINGS = 8_000_000;

const TABLE_BASE_YEARS = [11, 12, 15, 20, 25, 30];
const TABLE_SOL_YEARS = [3, 5, 8, 10, 12, 15, 18, 20];

const basePct = (stage: number) =>
  Math.min(BASE_MIN_PCT + Math.max(0, Math.floor(stage - BASE_FREE_YEARS)) * BASE_STEP_PCT, BASE_MAX_PCT);
const basePension = (stage: number) => Math.max((PM * basePct(stage)) / 100, MIN_BASE_PENSION);
const solidarity = (income: number, stageBefore: number, norm: number) => {
  if (stageBefore < 0.5) return 0;
  const inc = Math.min(income, SOL_CAP_MRP * MRP);
  const rate = Math.min(SOL_RATE + SOL_STEP * Math.max(0, Math.floor(stageBefore - norm)), SOL_MAX);
  const full = Math.max(inc * rate, MIN_PENSION);
  return stageBefore >= norm ? full : full * (stageBefore / norm);
};
const enpfMonthly = (savings: number) =>
  savings <= LUMP_SUM_MIN_PENSIONS * MIN_PENSION ? 0 : Math.max((savings * ENPF_RATE) / 12, ENPF_FLOOR_PM * PM);

const yearsRu = (n: number) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'год';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'года';
  return 'лет';
};

export const pensionGuide: PageGuide = (lang, f) => {
  const kk = lang === 'kk';
  const stage = STAGE_BEFORE + STAGE_AFTER;
  const rawPct = BASE_MIN_PCT + Math.max(0, Math.floor(stage - BASE_FREE_YEARS)) * BASE_STEP_PCT;
  const pct = basePct(stage);
  const base = basePension(stage);
  const cap = SOL_CAP_MRP * MRP;
  const incomeUsed = Math.min(INCOME, cap);
  const fullRate = Math.min(SOL_RATE + SOL_STEP * Math.max(0, Math.floor(STAGE_BEFORE - NORM_MEN)), SOL_MAX);
  const fullRaw = incomeUsed * fullRate;
  const full = Math.max(fullRaw, MIN_PENSION);
  const sol = solidarity(INCOME, STAGE_BEFORE, NORM_MEN);
  const enpf = enpfMonthly(SAVINGS);
  const enpfRaw = (SAVINGS * ENPF_RATE) / 12;
  const enpfFloor = ENPF_FLOOR_PM * PM;
  const total = base + sol + enpf;
  const lumpSum = LUMP_SUM_MIN_PENSIONS * MIN_PENSION;
  const floorSavings = (enpfFloor * 12) / ENPF_RATE;
  const lowIncome = Math.floor(MIN_PENSION / SOL_RATE);
  const capYears = BASE_FREE_YEARS + (BASE_MAX_PCT - BASE_MIN_PCT) / BASE_STEP_PCT;
  const ratePct = f.num(fullRate * 100);

  const baseYears = [BASE_FREE_YEARS, ...TABLE_BASE_YEARS.filter((n) => n < capYears - 1), capYears - 1, capYears];
  const baseRows = (label: (n: number) => string) =>
    baseYears.map((n) => [label(n), `${basePct(n)}%`, f.money(basePension(n))]);
  const solRows = TABLE_SOL_YEARS.map((n) => [
    String(n),
    f.num(solidarity(0, n, NORM_MEN)),
    f.num(solidarity(cap, n, NORM_MEN)),
    f.num(solidarity(0, n, NORM_WOMEN)),
    f.num(solidarity(cap, n, NORM_WOMEN)),
  ]);

  if (kk) {
    return {
      heading: `Зейнетақы қалай есептеледі: ${YEAR} жылғы сандармен мысал`,
      intro: `${BIRTH_YEAR} жылы туған ер адам ${YEAR} жылы ${RETIREMENT_AGE_MEN} жасқа толып, зейнеткерлікке шығады. 1998 жылға дейінгі еңбек өтілі — ${STAGE_BEFORE} жыл, 1998 жылдан кейін зейнетақы жарналары төленген ${STAGE_AFTER} жыл бар. 1998 жылдан бергі қатарынан кез келген 3 жылдағы орташа табысы (ең жоғары жылдар алынды) — айына ${f.money(INCOME)}, БЖЗҚ-дағы жинағы — ${f.money(SAVINGS)}.`,
      steps: [
        { title: 'Зейнетақы жүйесіне қатысу өтілі', calc: `1998 жылға дейін ${STAGE_BEFORE} жыл + 1998 жылдан кейін жарна төленген ${STAGE_AFTER} жыл`, value: `${stage} жыл`, law: 'ҚР Әлеуметтік кодексі, 206-бап 2-т.' },
        { title: 'Базалық зейнетақы', calc: rawPct > BASE_MAX_PCT
          ? `${BASE_MIN_PCT}% + ${BASE_STEP_PCT}% × (${stage} − ${BASE_FREE_YEARS} жыл) = ${rawPct}% — шектен асады, КД-нің ${BASE_MAX_PCT}%-ы алынады; ${f.num(PM)} × ${pct}%`
          : `${BASE_MIN_PCT}% + ${BASE_STEP_PCT}% × (${stage} − ${BASE_FREE_YEARS} жыл) = КД-нің ${pct}%-ы; ${f.num(PM)} × ${pct}%`,
        value: f.money(base), law: 'ҚР Әлеуметтік кодексі, 206-бап 1-т.' },
        { title: 'Ынтымақтастық зейнетақысына арналған табыс', calc: INCOME > cap
          ? `${f.num(INCOME)} ₸ 55 АЕК шегінен асады (${SOL_CAP_MRP} × ${f.num(MRP)} = ${f.money(cap)}), есепке шек алынады`
          : `${f.num(INCOME)} ₸ 55 АЕК шегінен (${SOL_CAP_MRP} × ${f.num(MRP)} = ${f.money(cap)}) аспайды`,
        value: f.money(incomeUsed), law: 'ҚР Әлеуметтік кодексі, 210-бап 2-т., 211-бап 2-т.' },
        { title: 'Толық көлемдегі ынтымақтастық зейнетақысы', calc: fullRaw >= MIN_PENSION
          ? `${f.num(incomeUsed)} × ${ratePct}%; бұл ең төмен зейнетақыдан (${f.money(MIN_PENSION)}) көп`
          : `${f.num(incomeUsed)} × ${ratePct}% = ${f.money(fullRaw)} — ең төмен зейнетақыдан аз, сондықтан ${f.money(MIN_PENSION)}`,
        value: f.money(full), law: 'ҚР Әлеуметтік кодексі, 210-бап 1 және 5-т.' },
        { title: '1998 жылға дейінгі өтіл үшін ынтымақтастық зейнетақысы', calc: `${f.num(full)} × ${STAGE_BEFORE} ÷ ${NORM_MEN} жыл: ерлерге толық көлем 1998 жылғы 1 қаңтарда ${NORM_MEN} жыл өтіл болғанда тағайындалады`, value: f.money(sol), law: 'ҚР Әлеуметтік кодексі, 210-бап 4 және 7-т.' },
        { title: 'БЖЗҚ-дан төлем', calc: enpfRaw >= enpfFloor
          ? `${f.num(SAVINGS)} × 6,5% ÷ 12 ай; бұл КД-нің 70%-ынан (${f.money(enpfFloor)}) көп`
          : `${f.num(SAVINGS)} × 6,5% ÷ 12 ай = ${f.money(enpfRaw)} — КД-нің 70%-ынан аз, сондықтан ${f.money(enpfFloor)}`,
        value: f.money(enpf), law: 'ҚР Үкіметінің № 521 қаулысы, Әдістеме 4 және 6-т.' },
      ],
      result: { label: 'Айлық зейнетақы', value: f.money(total) },
      note: `Базалық ${f.money(base)} + ынтымақтастық ${f.money(sol)} + БЖЗҚ-дан ${f.money(enpf)}. Базалық және ынтымақтастық зейнетақыны мемлекет төлейді, БЖЗҚ төлемі — жеке жинақтан; екінші жылдан бастап ол жыл сайын 5%-ға өседі. 1998 жылға дейінгі өтіл ${NORM_MEN} жыл немесе одан көп болса, ынтымақтастық зейнетақы толық — ${f.money(full)} болар еді. Табыс ${f.money(lowIncome)} немесе одан аз болса, оның 60%-ы ең төмен зейнетақыдан аз шығады, сондықтан толық көлем ${f.money(MIN_PENSION)} болып белгіленеді. Жинақ ${f.money(lumpSum)}-ден көп, бірақ ${f.money(floorSavings)}-ден аз болса, 6,5% мөлшерлемемен ${f.money(enpfFloor)}-ден аз шығады, сондықтан БЖЗҚ шотта ақша біткенге дейін айына ${f.money(enpfFloor)} төлейді. ${f.money(lumpSum)} немесе одан аз жинақты БЖЗҚ бірден толық береді.`,
      tables: [
        {
          heading: `${YEAR} жылы базалық зейнетақы қанша: өтіл бойынша есептеу кестесі`,
          intro: `Базалық зейнетақы = КД × пайыз: өтіл ${BASE_FREE_YEARS} жыл және одан аз болса немесе мүлде болмаса — ${BASE_MIN_PCT}%, одан асқан әр толық жыл үшін +${BASE_STEP_PCT}%, бірақ ${BASE_MAX_PCT}%-дан аспайды.`,
          columns: ['Қатысу өтілі', 'КД-ге шаққанда', `${YEAR} жылғы базалық зейнетақы`],
          rows: baseRows((n) => (n === BASE_FREE_YEARS ? `${n} жыл және одан аз` : n === capYears ? `${n} жыл және одан көп` : `${n} жыл`)),
          note: `${YEAR} жылғы ең төмен күнкөріс деңгейі (КД) — ${f.money(PM)}. ${BASE_FREE_YEARS} жылдан асқан толық жылдар ғана есептеледі: 15 жыл 11 ай — бұл 15 жыл. Қатысу өтіліне 1998 жылға дейінгі еңбек өтілі, зейнетақы жарналары төленген жылдар, баланы 3 жасқа дейін күту (жиыны 12 жылдан аспайды), әскери қызмет және 206-баптың 2-тармағындағы басқа кезеңдер кіреді. Базалық зейнетақы жалақыға байланысты емес және басқа зейнетақы төлемдеріне қарамастан беріледі.`,
        },
        {
          heading: `${YEAR} жылы ынтымақтастық зейнетақысы қанша: 1998 жылға дейінгі өтіл бойынша кесте`,
          intro: `Толық зейнетақы — табыстың 60%-ы, бірақ ең төмен зейнетақыдан (${f.money(MIN_PENSION)}) кем емес; табыс 55 АЕК-тен (${f.money(cap)}) жоғары алынбайды. Өтіл нормадан аз болса, оның үлесі төленеді: өтіл ÷ норма.`,
          columns: ['Өтіл, жыл', 'Ерлер, ең азы, ₸', 'Ерлер, ең көбі, ₸', 'Әйел\u00ADдер, ең азы, ₸', 'Әйел\u00ADдер, ең көбі, ₸'],
          rows: solRows,
          note: `Ең азы — табыс ${f.money(lowIncome)} немесе одан аз болғанда: толық көлем ең төмен зейнетақыға дейін көтеріледі. Ең көбі — табыс ${f.money(cap)} (55 АЕК) немесе одан көп болғанда. Олардың арасында: табыс × 60% × өтіл ÷ норма (ерлерге ${NORM_MEN} жыл, әйелдерге ${NORM_WOMEN} жыл). 1998 жылға дейін өтіл болмаса немесе 6 айдан аз болса, ынтымақтастық зейнетақы тағайындалмайды.`,
        },
      ],
      lawHeading: 'Нормативтік база: есеп қандай заңдарға негізделген',
      laws: [
        { act: 'ҚР Әлеуметтік кодексі', article: '206-бап 1-т.', what: `мемлекеттік базалық зейнетақы төлемі: өтіл ${BASE_FREE_YEARS} жыл және одан аз болса — КД-нің ${BASE_MIN_PCT}%-ы, ${BASE_FREE_YEARS} жылдан асқан әр толық жыл үшін +${BASE_STEP_PCT}%, ${YEAR} жылы КД-нің ${BASE_MAX_PCT}%-ынан аспайды${YEAR < 2027 ? ' (2027 жылдан — 120%)' : ''}.`, doc: 'K2300000224' },
        { act: 'ҚР Әлеуметтік кодексі', article: '206-бап 2-т.', what: 'зейнетақы жүйесіне қатысу өтіліне 1998 жылға дейінгі еңбек өтілі, міндетті зейнетақы жарналары төленген кезеңдер, баланы 3 жасқа дейін күту, әскери қызмет және басқа кезеңдер кіреді.', doc: 'K2300000224' },
        { act: 'ҚР Әлеуметтік кодексі', article: '207-бап 1-т.', what: 'зейнеткерлік жас: ерлерге — 63 жас, әйелдерге — 61 жас; 2028 жылдан бастап әйелдердің зейнеткерлік жасы жыл сайын жарты жылға өседі, 2031 жылы — 63 жас.', doc: 'K2300000224' },
        { act: 'ҚР Әлеуметтік кодексі', article: '210-бап 1–2-т.', what: 'ынтымақтастық зейнетақысы (кодексте — жасына байланысты зейнетақы төлемдері) толық көлемде 1998 жылғы 1 қаңтардан бергі қатарынан кез келген үш жылдағы орташа айлық табыстың 60%-ы болып есептеледі.', doc: 'K2300000224' },
        { act: 'ҚР Әлеуметтік кодексі', article: '210-бап 4–7-т.', what: 'толық көлем 1998 жылғы 1 қаңтарда ерлерге 25 жыл, әйелдерге 20 жыл өтіл болғанда; нормадан асқан әр толық жылға +1%, табыстың 75%-ынан аспайды; ең төмен зейнетақыдан кем емес; өтіл аз болса (кемінде 6 ай) — өтілге барабар үлесі.', doc: 'K2300000224' },
        { act: 'ҚР Әлеуметтік кодексі', article: '211-бап', what: 'табыс = қатарынан 36 айдағы табыс сомасы ÷ 36; ол 55 АЕК-тен аспауға тиіс.', doc: 'K2300000224' },
        { act: 'ҚР Әлеуметтік кодексі', article: '224-бап 1–2-т.', what: 'БЖЗҚ-дан зейнетақы ай сайын кесте бойынша төленеді, мөлшерін Үкімет бекіткен әдістеме айқындайды.', doc: 'K2300000224' },
        { act: 'БЖЗҚ-дан зейнетақы төлемдерін жүзеге асыру қағидалары (ҚР Үкіметінің 30.06.2023 № 521 қаулысы)', article: '3-т. 1) тт.', what: 'айлық төлем — жылдық соманың он екіден бірі, КД-нің 70%-ынан кем емес; жинақ ең төмен зейнетақының он екі еселенген мөлшерінен аспаса — бір жолғы төлем.', doc: 'P2300000521' },
        { act: 'Зейнетақы төлемдерінің мөлшерін есептеуді жүзеге асыру әдістемесі (сол қаулы)', article: '4, 6-т., қосымша', what: 'бірінші жылғы төлем сомасы = жинақ × 6,5%; кейінгі жылдары айлық төлем 5%-ға индекстеледі.', doc: 'P2300000521' },
        { act: BUDGET_LAW.kk.act, article: BUDGET_LAW.kk.article, what: `КД — ${f.money(PM)}, ең төмен зейнетақы — ${f.money(MIN_PENSION)}, ең төмен базалық зейнетақы — ${f.money(MIN_BASE_PENSION)}, АЕК — ${f.money(MRP)}.`, doc: BUDGET_LAW.doc },
      ],
    };
  }

  return {
    heading: `Как рассчитать пенсию: пример на цифрах ${YEAR} года`,
    intro: `Мужчина ${BIRTH_YEAR} года рождения в ${YEAR} году достигает ${RETIREMENT_AGE_MEN} лет и выходит на пенсию. Стаж до 1998 года — ${STAGE_BEFORE} лет, после 1998 года — ${STAGE_AFTER} лет с пенсионными взносами. Средний доход за любые 3 года подряд с 1998 года (выбраны самые высокие) — ${f.money(INCOME)} в месяц, накопления в ЕНПФ — ${f.money(SAVINGS)}.`,
    steps: [
      { title: 'Стаж участия в пенсионной системе', calc: `${STAGE_BEFORE} лет до 1998 года + ${STAGE_AFTER} лет с пенсионными взносами после 1998 года`, value: `${stage} ${yearsRu(stage)}`, law: 'Соцкодекс РК, ст. 206 п. 2' },
      { title: 'Базовая пенсия', calc: rawPct > BASE_MAX_PCT
        ? `${BASE_MIN_PCT}% + ${BASE_STEP_PCT}% × (${stage} − ${BASE_FREE_YEARS} лет) = ${rawPct}% — выше потолка, берём ${BASE_MAX_PCT}% ПМ; ${f.num(PM)} × ${pct}%`
        : `${BASE_MIN_PCT}% + ${BASE_STEP_PCT}% × (${stage} − ${BASE_FREE_YEARS} лет) = ${pct}% ПМ; ${f.num(PM)} × ${pct}%`,
      value: f.money(base), law: 'Соцкодекс РК, ст. 206 п. 1' },
      { title: 'Доход для солидарной пенсии', calc: INCOME > cap
        ? `${f.num(INCOME)} ₸ больше потолка 55 МРП (${SOL_CAP_MRP} × ${f.num(MRP)} = ${f.money(cap)}), в расчёт идёт потолок`
        : `${f.num(INCOME)} ₸ не больше потолка 55 МРП (${SOL_CAP_MRP} × ${f.num(MRP)} = ${f.money(cap)})`,
      value: f.money(incomeUsed), law: 'Соцкодекс РК, ст. 210 п. 2, ст. 211 п. 2' },
      { title: 'Солидарная пенсия в полном объёме', calc: fullRaw >= MIN_PENSION
        ? `${f.num(incomeUsed)} × ${ratePct}%; это больше минимальной пенсии ${f.money(MIN_PENSION)}`
        : `${f.num(incomeUsed)} × ${ratePct}% = ${f.money(fullRaw)} — меньше минимальной пенсии, поэтому ${f.money(MIN_PENSION)}`,
      value: f.money(full), law: 'Соцкодекс РК, ст. 210 п. 1 и 5' },
      { title: 'Солидарная пенсия за стаж до 1998 года', calc: `${f.num(full)} × ${STAGE_BEFORE} ÷ ${NORM_MEN} лет: полный объём мужчине положен при стаже ${NORM_MEN} лет на 1 января 1998 года`, value: f.money(sol), law: 'Соцкодекс РК, ст. 210 п. 4 и 7' },
      { title: 'Выплата из ЕНПФ', calc: enpfRaw >= enpfFloor
        ? `${f.num(SAVINGS)} × 6,5% ÷ 12 месяцев; это больше нижней границы 70% ПМ (${f.money(enpfFloor)})`
        : `${f.num(SAVINGS)} × 6,5% ÷ 12 месяцев = ${f.money(enpfRaw)} — меньше 70% ПМ, поэтому ${f.money(enpfFloor)}`,
      value: f.money(enpf), law: 'ПП РК № 521, Методика, п. 4 и 6' },
    ],
    result: { label: 'Пенсия в месяц', value: f.money(total) },
    note: `Базовая ${f.money(base)} + солидарная ${f.money(sol)} + из ЕНПФ ${f.money(enpf)}. Базовую и солидарную пенсию платит государство, выплату из ЕНПФ — фонд из личных накоплений; со второго года она растёт на 5% в год. При стаже до 1998 года ${NORM_MEN} лет и больше солидарная пенсия была бы полной — ${f.money(full)}. Если доход не больше ${f.money(lowIncome)}, 60% от него меньше минимальной пенсии, и полный объём поднимается до ${f.money(MIN_PENSION)}. Если накоплений больше ${f.money(lumpSum)}, но меньше ${f.money(floorSavings)}, по ставке 6,5% выходит меньше ${f.money(enpfFloor)}, и ЕНПФ платит ${f.money(enpfFloor)} в месяц, пока на счёте есть деньги. Накопления до ${f.money(lumpSum)} включительно ЕНПФ выдаёт сразу целиком.`,
    tables: [
      {
        heading: `Какая базовая пенсия в ${YEAR} году: таблица расчёта по стажу`,
        intro: `Базовая пенсия = ПМ × процент: ${BASE_MIN_PCT}% при стаже ${BASE_FREE_YEARS} лет и меньше или без стажа, плюс ${BASE_STEP_PCT}% за каждый полный год сверх ${BASE_FREE_YEARS}, но не больше ${BASE_MAX_PCT}%.`,
        columns: ['Стаж участия', 'Процент от ПМ', `Базовая пенсия в ${YEAR} году`],
        rows: baseRows((n) => (n === BASE_FREE_YEARS ? `${n} лет и меньше` : n === capYears ? `${n} ${yearsRu(n)} и больше` : `${n} ${yearsRu(n)}`)),
        note: `Прожиточный минимум (ПМ) ${YEAR} года — ${f.money(PM)}. Считаются только полные годы сверх ${BASE_FREE_YEARS}: 15 лет и 11 месяцев — это 15 лет. В стаж участия входят стаж до 1998 года, годы с пенсионными взносами, уход за ребёнком до 3 лет (не больше 12 лет в сумме), воинская служба и другие периоды из ст. 206 п. 2. Базовая пенсия не зависит от зарплаты и назначается независимо от других пенсионных выплат.`,
      },
      {
        heading: `Какая солидарная пенсия в ${YEAR} году: таблица по стажу до 1998 года`,
        intro: `Полная пенсия — 60% дохода, но не меньше минимальной пенсии ${f.money(MIN_PENSION)}; доход берётся не выше 55 МРП (${f.money(cap)}). При стаже меньше нормы платят долю: стаж ÷ норма.`,
        columns: ['Стаж, лет', 'Муж\u00ADчины, мин., ₸', 'Муж\u00ADчины, макс., ₸', 'Жен\u00ADщины, мин., ₸', 'Жен\u00ADщины, макс., ₸'],
        rows: solRows,
        note: `Минимум — при доходе до ${f.money(lowIncome)}: полный объём поднимается до минимальной пенсии. Максимум — при доходе от ${f.money(cap)} (55 МРП). Между ними: доход × 60% × стаж ÷ норма (${NORM_MEN} лет у мужчин, ${NORM_WOMEN} у женщин). Без стажа до 1998 года или при стаже меньше 6 месяцев солидарной пенсии нет.`,
      },
    ],
    laws: [
      { act: 'Социальный кодекс РК', article: 'ст. 206 п. 1', what: `базовая пенсия: при стаже 10 лет и меньше — ${BASE_MIN_PCT}% ПМ, за каждый полный год сверх 10 — плюс ${BASE_STEP_PCT}%, в ${YEAR} году не больше ${BASE_MAX_PCT}% ПМ${YEAR < 2027 ? ' (с 2027 года — 120%)' : ''}.`, doc: 'K2300000224' },
      { act: 'Социальный кодекс РК', article: 'ст. 206 п. 2', what: 'в стаж участия в пенсионной системе входят стаж до 1998 года, периоды уплаты пенсионных взносов, уход за ребёнком до 3 лет, воинская служба и другие периоды.', doc: 'K2300000224' },
      { act: 'Социальный кодекс РК', article: 'ст. 207 п. 1', what: 'пенсионный возраст: мужчины — 63 года, женщины — 61 год; с 2028 года возраст женщин растёт на полгода в год, до 63 лет в 2031 году.', doc: 'K2300000224' },
      { act: 'Социальный кодекс РК', article: 'ст. 210 п. 1–2', what: 'солидарная пенсия (в кодексе — пенсионные выплаты по возрасту) в полном объёме — 60% среднемесячного дохода за любые три года подряд с 1 января 1998 года.', doc: 'K2300000224' },
      { act: 'Социальный кодекс РК', article: 'ст. 210 п. 4–7', what: 'полный объём — при стаже на 1 января 1998 года 25 лет у мужчин и 20 у женщин; +1% за каждый полный год сверх нормы, не больше 75% дохода; не ниже минимальной пенсии; при меньшем стаже (от 6 месяцев) — доля пропорционально стажу.', doc: 'K2300000224' },
      { act: 'Социальный кодекс РК', article: 'ст. 211', what: 'доход = сумма за 36 месяцев работы подряд ÷ 36; не больше 55 МРП.', doc: 'K2300000224' },
      { act: 'Социальный кодекс РК', article: 'ст. 224 п. 1–2', what: 'выплаты из ЕНПФ идут ежемесячно по графику, размер определяет методика, утверждённая Правительством.', doc: 'K2300000224' },
      { act: 'Правила пенсионных выплат из ЕНПФ (постановление Правительства РК от 30.06.2023 № 521)', article: 'п. 3 пп. 1', what: 'ежемесячная выплата — 1/12 годовой суммы, не меньше 70% ПМ; накопления не больше 12 минимальных пенсий выплачиваются единовременно.', doc: 'P2300000521' },
      { act: 'Методика расчёта размера пенсионных выплат (то же постановление)', article: 'п. 4, 6, приложение', what: 'годовая сумма первого года = накопления × 6,5%; в следующие годы ежемесячная выплата индексируется на 5%.', doc: 'P2300000521' },
      { act: BUDGET_LAW.ru.act, article: BUDGET_LAW.ru.article, what: `ПМ — ${f.money(PM)}, минимальная пенсия — ${f.money(MIN_PENSION)}, минимальная базовая пенсия — ${f.money(MIN_BASE_PENSION)}, МРП — ${f.money(MRP)}.`, doc: BUDGET_LAW.doc },
    ],
  };
};
