/**
 * Реестр официальных источников по calculatorId.
 *
 * Используется в FAQSection через `getSources(calculatorId)`:
 *   <FAQSection items={[...]} sources={getSources('income-tax')} />
 *
 * Принципы:
 * - Только авторитетные источники (нормативные акты РК, госорганы, международные стандарты)
 * - Для финансовых/налоговых — НК РК (adilet.zan.kz), КГД, НБРК, ЕНПФ
 * - Для юридических — ГК РК, СК, Кодекс о браке (adilet.zan.kz)
 * - Для социальных — ТК РК, Закон о пенсиях, ГФСС
 * - Для медицинских — WHO, NIH, CDC, NHLBI, ACOG, NICHD, USDA, EFSA, IOM
 * - Для строительных — СН РК / СП РК (СНиП РК отменены), ГОСТ
 * - Для крипто — НК РК + МФЦА
 * - Для авто — Закон о транспорте, ТК ЕАЭС, КГД
 */

import i18n from '../i18n';
import { POVERTY_SOURCE } from './povertyLines';

export interface CalculatorSource {
  title: string;
  url: string;
}

// ============ Часто используемые источники (экспорт для переиспользования) ============
// Первичный официальный источник — adilet.zan.kz (государственная правовая база),
// новый Налоговый кодекс РК 2026 (K2500000214). E-E-A-T: primary, не агрегатор.
const NK_RK = { title: 'Налоговый кодекс РК (adilet.zan.kz)', url: 'https://adilet.zan.kz/rus/docs/K2500000214' };
const ADILET_NK = NK_RK;
const TK_RK = { title: 'Трудовой кодекс РК (adilet.zan.kz)', url: 'https://adilet.zan.kz/rus/docs/K1500000414' };
const GK_RK = { title: 'Гражданский кодекс РК', url: 'https://adilet.zan.kz/rus/docs/K940001000_' };
const FAMILY_CODE = { title: 'Кодекс о браке и семье РК', url: 'https://adilet.zan.kz/rus/docs/K1100000518' };
// Ссылок на egov.kz здесь нет намеренно: в декабре 2026 портал сменил адреса, и все статьи
// egov.kz/cms/... стали вести на главную. Источник — статья закона на adilet.zan.kz.
const SOCIAL_CODE = { title: 'Социальный кодекс РК', url: 'https://adilet.zan.kz/rus/docs/K2300000224' };
const VEHICLE_RULES = { title: 'Правила государственной регистрации транспортных средств (приказ МВД № 862)', url: 'https://adilet.zan.kz/rus/docs/V14C0010056' };
const COURT_FEE = { title: 'НК РК, ст. 665 — госпошлина в судах', url: 'https://adilet.zan.kz/rus/docs/K2500000214' };
const KGD = { title: 'КГД МФ РК', url: 'https://kgd.gov.kz/' };
const ENPF = { title: 'ЕНПФ', url: 'https://www.enpf.kz/' };
const NBK = { title: 'Национальный Банк РК', url: 'https://www.nationalbank.kz/' };
const STAT = { title: 'Бюро статистики РК', url: 'https://stat.gov.kz/' };
const GFSS = { title: 'ГФСС РК', url: 'https://www.gfss.kz/' };
const MFCA = { title: 'МФЦА (AIFC)', url: 'https://aifc.kz/' };

// ============ Источники по calculatorId ============
export const CALCULATOR_SOURCES: Record<string, CalculatorSource[]> = {
  // === НАЛОГИ ===
  'income-tax': [NK_RK, KGD],
  'vat': [NK_RK, KGD],
  'vat-threshold': [NK_RK, KGD],
  'vehicle-tax': [
    { title: 'Налоговый кодекс РК, ст. 563–567', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
  ],
  'property-tax': [
    { title: 'Налоговый кодекс РК, гл. 67 — налог на имущество физлиц (ст. 597–604)', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
  ],
  'property-sale-tax': [NK_RK, KGD],
  'luxury-tax': [
    { title: 'Налоговый кодекс РК: акциз — ст. 535–553, транспорт — ст. 565, недвижимость — ст. 600–604', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    { title: 'Минфин РК: отдельного налога на роскошь нет (22.06.2026)', url: 'https://www.gov.kz/org/minfin/documents/details/1030415?lang=ru' },
  ],
  'casino-winnings-tax': [
    { title: 'Налоговый кодекс РК: выигрыш — ст. 21, 363, 379, 436, 439, 440, нерезиденты — ст. 682', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    { title: 'Закон РК «Об игорном бизнесе»', url: 'https://adilet.zan.kz/rus/docs/Z070000219_' },
    { title: 'Закон РК «О лотереях и лотерейной деятельности»', url: 'https://adilet.zan.kz/rus/docs/Z1600000495' },
  ],
  'corporate-income-tax': [NK_RK, KGD],
  'crypto-tax': [NK_RK, MFCA, KGD],
  'rental-income-tax': [NK_RK, KGD],
  'unified-payment': [NK_RK, KGD],
  'tax-deductions': [NK_RK, KGD],
  'dividend-tax': [NK_RK, KGD],
  'self-employed': [NK_RK, KGD, SOCIAL_CODE],
  'mobile-transfers': [KGD, NK_RK],
  'ip-payments': [NK_RK, KGD, ENPF],
  'enpf-threshold': [ENPF, SOCIAL_CODE],
  'gph-tax': [NK_RK, KGD],
  'production-calendar': [
    { title: 'Закон РК «О праздниках в Республике Казахстан» (adilet.zan.kz)', url: 'https://adilet.zan.kz/rus/docs/Z010000267_' },
    TK_RK,
  ],
  'work-experience': [TK_RK, SOCIAL_CODE],
  'tip-split': [],
  'mrp-converter': [
    { title: 'Закон РК «О республиканском бюджете на 2027–2029 годы»', url: 'https://adilet.zan.kz/rus/docs/Z2600000014' },
  ],
  'alcohol-blood': [
    { title: 'КоАП РК, ст. 608 (adilet.zan.kz)', url: 'https://adilet.zan.kz/rus/docs/K1400000235' },
    { title: 'NIH: Alcohol calculations and their uncertainty', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4361698/' },
  ],
  'kdif-guarantee': [
    { title: 'КФГД (kdif.kz)', url: 'https://kdif.kz/' },
    { title: 'Закон РК «Об обязательном гарантировании депозитов», ст. 18', url: 'https://adilet.zan.kz/rus/docs/Z060000169_' },
  ],
  'bad-habits-cost': [
    { title: 'МРЦ на сигареты (adilet.zan.kz)', url: 'https://adilet.zan.kz/rus/docs/V2200026923' },
    STAT,
  ],
  'mortgage-compare': [
    { title: 'КФУ — программа 7-20-25', url: 'https://kfu.kz/' },
    { title: 'Отбасы банк (hcsbk.kz)', url: 'https://hcsbk.kz/' },
    NBK,
  ],
  'house-heating': [
    { title: 'СН РК 2.04-07-2022 Тепловая защита зданий, табл. 8 и 10: потери тепла и классы домов', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/2_04_07_2022.pdf' },
    { title: 'СП РК 2.04-01-2017* Строительная климатология, табл. 3.1* и 3.3*: сезон и температура по месяцам', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/%D0%A1%D0%9F_%D0%A0%D0%9A_2.04-01-2017.pdf' },
    { title: 'АО «QazaqGaz Aimaq»: цены на газ с 01.12.2026', url: 'https://www.aimaq.kz/wp-content/uploads/2026/11/ceny-s-01.12.2026-rus.doc' },
    { title: 'ДКРЕМ: тарифы на электроэнергию для населения на 1 декабря 2026 года', url: 'https://www.gov.kz/memleket/entities/krem/documents/details/1109480' },
    { title: 'Правила охраны атмосферного воздуха Алматы, п. 52', url: 'https://adilet.zan.kz/rus/docs/V25R0037770' },
  ],
  'tax-regime-comparison': [NK_RK, KGD, SOCIAL_CODE],
  'universal-declaration': [
    { title: 'НК РК, ст. 417–424 — декларации о доходах и об активах', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    KGD,
  ],
  'ip-simplified': [NK_RK, KGD],
  'excise-tax': [NK_RK, KGD],

  // === АВТО ===
  'customs-clearance': [
    { title: 'Кодекс РК «О таможенном регулировании»', url: 'https://adilet.zan.kz/rus/docs/K1700000123' },
    KGD,
  ],
  'recycling-fee': [
    { title: 'Методика расчёта утилизационного платежа (приказ № 448)', url: 'https://adilet.zan.kz/rus/docs/V2100025100' },
    { title: 'Приказ № 54 от 20.03.2026 — новая редакция коэффициентов', url: 'https://adilet.zan.kz/rus/docs/V2600038306' },
    { title: 'Оператор РОП', url: 'https://recycle.kz/' },
  ],
  'registration-fee': [NK_RK, VEHICLE_RULES],
  'insurance-premium': [
    { title: 'Закон об ОГПО ВТС, ст. 13, 19 и 20', url: 'https://adilet.zan.kz/rus/docs/Z030000446_' },
    { title: 'Правила бонус-малус: классы и коэффициенты', url: 'https://adilet.zan.kz/rus/docs/V1600013928' },
    { title: 'Поправочные коэффициенты регионов на 2026 год (АРРФР, № 72)', url: 'https://adilet.zan.kz/rus/docs/G2500000072' },
  ],
  'kasko': [
    { title: 'Закон о страховой деятельности', url: 'https://adilet.zan.kz/rus/docs/Z000000126_' },
    NBK,
  ],
  'parcel-customs': [
    { title: 'Кодекс РК «О таможенном регулировании»', url: 'https://adilet.zan.kz/rus/docs/K1700000123' },
    { title: 'ЕЭК — правила для товаров электронной торговли с 01.01.2027', url: 'https://eec.eaeunion.org/comission/department/dep_tamoj_zak/ecommerce-goods-movement/' },
    KGD,
  ],
  'vehicle-tco': [
    { title: 'НК РК — налог на ТС', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    { title: 'Закон об ОГПО ВТС', url: 'https://adilet.zan.kz/rus/docs/Z030000446_' },
  ],
  'auto-leasing': [
    { title: 'Закон РК «О финансовом лизинге», ст. 20, 23, 24, 24-5 — условия для физлиц, риски, возврат и изъятие', url: 'https://adilet.zan.kz/rus/docs/Z000000078_' },
    { title: 'Приказ министра промышленности и строительства № 476 — предельная ГЭСВ по лизингу для физлиц', url: 'https://adilet.zan.kz/rus/docs/G26IS000476' },
    { title: 'НК РК, ст. 213 и 478 — лизинг от трёх лет без НДС на вознаграждение', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
  ],
  'car-market-value': [
    { title: 'Закон РК «Об оценочной деятельности», ст. 6 и 9 — когда нужна оценка и что такое отчёт', url: 'https://adilet.zan.kz/rus/docs/Z1800000133' },
    { title: 'Стандарты оценки, приказ № 519 — определение рыночной стоимости', url: 'https://adilet.zan.kz/rus/docs/V1800016971' },
    { title: 'Постановление Нацбанка № 14, п. 9 — ремонт дороже 80% рыночной стоимости машины', url: 'https://adilet.zan.kz/rus/docs/V1600013460' },
    { title: 'НК РК, ст. 384 — доход от продажи транспорта', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
  ],
  'car-transfer': [NK_RK, VEHICLE_RULES],
  'fuel-cost': [
    { title: 'OILCLUB — цены АЗС по городам Казахстана', url: 'https://oilclub.kz/prices_azs' },
    { title: 'Постановление Правительства РК № 1210 — нормы расхода топлива', url: 'https://adilet.zan.kz/rus/docs/P090001210_' },
  ],
  'traffic-fines': [
    { title: 'КоАП РК', url: 'https://adilet.zan.kz/rus/docs/K1400000235' },
  ],
  'fancy-plates': [
    { title: 'НК РК ст. 667 п. 3 пп. 7 — госпошлина за номера', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    { title: 'Правила регистрации ТС (приказ МВД № 862) — выбор, хранение и дубликат номера', url: 'https://adilet.zan.kz/rus/docs/V14C0010056' },
    { title: 'Заказ госномера — услуга на gov.kz', url: 'https://www.gov.kz/services/5126?lang=ru' },
  ],
  'tire-size': [
    { title: 'ГОСТ ISO 4000-1-2013 Шины для легковых автомобилей (метрические серии)', url: 'https://new-shop.ksm.kz/catalog/document/57192/' },
    { title: 'ГОСТ 4754-97 Шины пневматические для легковых автомобилей', url: 'https://new-shop.ksm.kz/catalog/document/33963/' },
  ],

  // === ФИНАНСЫ ===
  'credit': [
    { title: 'Закон о банках № 258-VIII, ст. 53 и 58', url: 'https://adilet.zan.kz/rus/docs/Z2600000258' },
    { title: 'Требования к условиям банковской деятельности (АРРФР, № 91): графики и формулы платежей', url: 'https://adilet.zan.kz/rus/docs/V2600038748' },
    { title: 'Предельная ГЭСВ (АРРФР № 84 и Нацбанк № 51)', url: 'https://adilet.zan.kz/rus/docs/V2600038605' },
  ],
  'deposit': [
    { title: 'Казахстанский фонд гарантирования депозитов', url: 'https://www.kdif.kz/' },
    NBK,
  ],
  'mortgage-specialized': [
    { title: 'Отбасы банк (Жилстройсбербанк)', url: 'https://hcsbk.kz/' },
    NBK,
  ],
  'rent-vs-buy': [NBK, STAT],
  'compound-interest': [NBK],
  'refinancing': [NBK],
  'microloan': [
    { title: 'Закон о МФО', url: 'https://adilet.zan.kz/rus/docs/Z1200000056' },
    NBK,
  ],
  'early-repayment': [
    { title: 'Закон о банках № 258-VIII, ст. 53 и 57', url: 'https://adilet.zan.kz/rus/docs/Z2600000258' },
    { title: 'Закон о микрофинансовой деятельности, ст. 4, 7 и 9', url: 'https://adilet.zan.kz/rus/docs/Z1200000056' },
    { title: 'Гражданский кодекс РК (Особенная часть), ст. 722', url: 'https://adilet.zan.kz/rus/docs/K990000409_' },
  ],
  'otbasy-bank': [
    { title: 'Отбасы банк', url: 'https://hcsbk.kz/' },
    NBK,
  ],
  'fire': [
    { title: 'Trinity Study (Bengen 4% Rule)', url: 'https://www.bogleheads.org/wiki/Trinity_study' },
  ],
  'business-roi': [
    { title: 'Гражданский кодекс РК — предпринимательство', url: 'https://adilet.zan.kz/rus/docs/K940001000_' },
  ],
  'break-even': [],
  'margin-markup': [
    { title: 'Закон РК «О регулировании торговой деятельности», ст. 9: предельная надбавка 15% на социально значимые продукты', url: 'https://adilet.zan.kz/rus/docs/Z040000544_' },
    { title: 'Kaspi Гид: комиссии за продажи по категориям товаров, 2026 год', url: 'https://guide.kaspi.kz/partner/ru/shop/conditions/q1344' },
    { title: 'Бюро национальной статистики: финансово-хозяйственная деятельность предприятий, II квартал 2026 года', url: 'https://stat.gov.kz/ru/industries/business-statistics/stat-struct/publications/348000/' },
    NK_RK,
  ],
  'cashback': [
    { title: 'BES.media: какие кешбэки предлагают банки Казахстана (24.08.2026)', url: 'https://bes.media/news/do-30-no-ne-na-vse-kakie-keshbeki-predlagayut-banki-kazahstana/' },
    NBK,
  ],
  'debt-burden': [
    { title: 'Нормативы НБ РК о коэффициенте долговой нагрузки (пост. № 52)', url: 'https://adilet.zan.kz/rus/docs/V2500036722' },
    NBK,
  ],
  'inflation': [STAT, NBK],
  'cash-flow-gap': [NK_RK],
  'franchise-payback': [
    { title: 'ГК РК (Особенная часть), глава 45 — комплексная предпринимательская лицензия (франчайзинг)', url: 'https://adilet.zan.kz/rus/docs/K990000409_' },
    NK_RK,
  ],

  // === СОЦИАЛЬНЫЕ / ТРУДОВЫЕ ===
  'salary': [TK_RK, NK_RK, ENPF],
  'sick-leave': [
    { title: 'ТК РК, ст. 133 — пособие по временной нетрудоспособности', url: 'https://adilet.zan.kz/rus/docs/K1500000414' },
    { title: 'Правила назначения и выплаты пособия по временной нетрудоспособности (приказ № 907)', url: 'https://adilet.zan.kz/rus/docs/V1500012521' },
    { title: 'Единые правила исчисления средней заработной платы (приказ № 908)', url: 'https://adilet.zan.kz/rus/docs/V1500012533' },
    NK_RK,
  ],
  'maternity-benefits': [
    TK_RK,
    GFSS,
    // Раньше: P1500001076 — это проект указа о госслужбе, а не пособия по рождению
    { title: 'Социальный кодекс РК, ст. 76–85 — выплаты по беременности и родам, по уходу, пособие на рождение', url: 'https://adilet.zan.kz/rus/docs/K2300000224' },
    { title: 'Правила № 248 — расчёт, перерасчёт и сроки социальных выплат', url: 'https://adilet.zan.kz/rus/docs/V2300032912' },
    // В «Әділет» документа нет (02.01.2027: old. — 404, новый сайт — «Ошибка загрузки документа»), казахского текста нет и здесь
    { title: 'Постановление Правительства № 870 — кому с 2027 года не дают пособия из бюджета', url: 'https://zakon.uchet.kz/rus/docs/P2600000870' },
    { title: 'Приказ № ҚР ДСМ-198/2020 — лист нетрудоспособности и перечень осложнённых родов', url: 'https://adilet.zan.kz/rus/docs/V2000021660' },
  ],
  'pension': [
    ENPF,
    { title: 'Социальный кодекс РК (ст. 206 — базовая пенсия, ст. 207 — пенсионный возраст)', url: 'https://adilet.zan.kz/rus/docs/K2300000224' },
  ],
  'pension-annuity': [
    ENPF,
    { title: 'Halyk Life — пенсионные аннуитеты', url: 'https://www.halyklife.kz/' },
  ],
  'unemployment': [GFSS, TK_RK],
  'family-wellbeing': [
    // Самой методики (рег. № 40090) в открытом доступе нет: 02.01.2027 old.adilet V2600040090 — 404. Признаки — с брифинга, ссылки стоят под карточками уровней.
    { title: 'Постановление Правительства № 870 — кому с 2027 года не дают пособия из бюджета', url: 'https://zakon.uchet.kz/rus/docs/P2600000870' },
    { title: 'Закон № 306-VIII — оценка уровня благополучия семьи и согласие на проверку данных', url: 'https://adilet.zan.kz/rus/docs/Z2600000306' },
    { title: 'Приказ № 485 — правила согласия на проверку данных', url: 'https://adilet.zan.kz/rus/docs/V2600040572' },
    { title: 'Приказ № 462 — отмена прежней методики № 267', url: 'https://adilet.zan.kz/rus/docs/V2600040464' },
  ],
  'social-assistance': [
    // Закон об АСП Z010000246_ утратил силу с введением Социального кодекса (ст. 263 п. 7)
    { title: 'Социальный кодекс РК, ст. 120–128 — адресная социальная помощь', url: 'https://adilet.zan.kz/rus/docs/K2300000224' },
    { title: 'Приказ Минтруда № 160 — размер черты бедности', url: 'https://adilet.zan.kz/rus/docs/V2300032547' },
    { title: 'Постановление Правительства № 931 — размер, условия и критерии АСП с 2027 года', url: 'https://adilet.zan.kz/rus/docs/P2600000931' },
    { title: 'Приказ Минтруда № 181 — какие доходы учитывают для АСП', url: 'https://adilet.zan.kz/rus/docs/V2300032609' },
    { title: 'Бюро национальной статистики — прожиточный минимум по регионам', url: POVERTY_SOURCE },
  ],
  'gons': [
    { title: 'Закон РК «О Государственной образовательной накопительной системе»', url: 'https://adilet.zan.kz/rus/docs/Z1300000067' },
    { title: 'Отбасы банк — ГОНС', url: 'https://hcsbk.kz/' },
  ],
  'alimony': [
    FAMILY_CODE,
    { title: 'Судебная практика по алиментам', url: 'https://sud.gov.kz/' },
  ],
  'vacation-pay': [
    { title: 'Единые правила исчисления средней заработной платы (приказ № 908)', url: 'https://adilet.zan.kz/rus/docs/V1500012533' },
    TK_RK,
    NK_RK,
  ],
  'severance-pay': [TK_RK],
  'salary-reverse': [TK_RK, NK_RK],
  'business-trip': [
    { title: 'НК РК, ст. 366 пп. 2 — необлагаемые суточные (6 МРП по РК, 8 МРП за рубежом)', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    { title: 'ПП РК от 11.05.2018 № 256 — возмещение командировочных расходов за счёт бюджета', url: 'https://adilet.zan.kz/rus/docs/P1800000256' },
    TK_RK,
  ],
  'average-earnings': [
    { title: 'Единые правила исчисления средней заработной платы (приказ № 908)', url: 'https://adilet.zan.kz/rus/docs/V1500012533' },
    { title: 'ТК РК, ст. 114 — исчисление средней заработной платы', url: 'https://adilet.zan.kz/rus/docs/K1500000414' },
    { title: 'Социальный кодекс РК, ст. 78, 85, 118, 245 — средний доход для социальных выплат', url: 'https://adilet.zan.kz/rus/docs/K2300000224' },
    { title: 'Правила исчисления выплаты по случаю потери работы (приказ № 237)', url: 'https://adilet.zan.kz/rus/docs/V2300032881' },
  ],
  'overtime': [TK_RK],
  'second-job': [TK_RK, NK_RK],
  'teacher-salary': [
    { title: 'ПП РК № 1193 от 31.12.2015 — система оплаты труда (БДО, коэффициенты, поправочный коэффициент педагогов)', url: 'https://adilet.zan.kz/rus/docs/P1500001193' },
    // Раньше здесь стоял «Указ Президента о БДО педагогов» со ссылкой на U2300000404 — это указ о
    // привлечении инвестиций. БДО задаёт ПП № 1193 (строка выше).
    { title: 'Закон РК «О статусе педагога» — норма 16 часов в школе и 24 в детском саду, повышенный оклад в селе', url: 'https://adilet.zan.kz/rus/docs/Z1900000293' },
    { title: 'Правила исчисления заработной платы педагогов (приказ № 191) — оплата по часам, замена, нагрузка', url: 'https://adilet.zan.kz/rus/docs/V2000020622' },
    { title: 'Реестр должностей в сфере образования (приказ № 123) — звенья и ступени', url: 'https://adilet.zan.kz/rus/docs/V1600013181' },
    { title: 'Типовые штаты организаций образования (приказ № 224) — ставки воспитателя на группу', url: 'https://adilet.zan.kz/rus/docs/V2300033166' },
    TK_RK,
  ],

  // === ЮРИДИЧЕСКИЕ ===
  'court-fee': [
    { title: 'НК РК, глава 78 — госпошлина', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    { title: 'Судебная система РК', url: 'https://sud.gov.kz/' },
  ],
  'penalty': [NK_RK, GK_RK],
  'notary': [
    { title: 'Нотариальная палата РК', url: 'https://notariat.kz/' },
    { title: 'Закон о нотариате', url: 'https://adilet.zan.kz/rus/docs/Z970000155_' },
  ],
  'inheritance': [
    { title: 'ГК РК, ст. 1040–1083 — очереди, доли, обязательная доля, сроки', url: 'https://adilet.zan.kz/rus/docs/K990000409_' },
    { title: 'Нормативное постановление Верховного суда от 20.05.2026 № 4 — споры о наследовании', url: 'https://adilet.zan.kz/rus/docs/P260000004S' },
    { title: 'Правила совершения нотариальных действий, п. 140 — свидетельство на каждый объект', url: 'https://adilet.zan.kz/rus/docs/V1200007447' },
    { title: 'Приказ министра юстиции № 533 — тарифы частных нотариусов', url: 'https://adilet.zan.kz/rus/docs/V2500036957' },
    { title: 'НК РК, ст. 370 и 667 — наследство не доход, пошлины государственного нотариуса', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
  ],
  'divorce': [
    FAMILY_CODE,
    COURT_FEE,
    { title: 'Приказ № 175/НҚ — размер оплаты услуг регистрации актов гражданского состояния', url: 'https://adilet.zan.kz/rus/docs/V2300032755' },
  ],
  'property-division': [FAMILY_CODE, GK_RK],
  'statute-limitations': [GK_RK],
  'bankruptcy': [
    { title: 'Закон «О восстановлении платёжеспособности и банкротстве граждан РК» № 178-VII', url: 'https://adilet.zan.kz/rus/docs/Z2200000178' },
    COURT_FEE,
  ],
  'moral-damage': [
    { title: 'ГК РК, ст. 951–952 (моральный вред и его размер)', url: 'https://adilet.zan.kz/rus/docs/K990000409_' },
    { title: 'НП ВС РК от 27.11.2015 № 7 о возмещении морального вреда', url: 'https://adilet.zan.kz/rus/docs/P150000007S' },
    { title: 'НП ВС РК от 20.05.2026 № 3 о защите чести, достоинства и деловой репутации', url: 'https://adilet.zan.kz/rus/docs/P260000003S' },
    { title: 'НК РК, ст. 665 и 668 (госпошлина в судах), ст. 400 и 436 (ИПН)', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    { title: 'ГПК РК, ст. 113 (расходы на представителя), ст. 239 (индексация)', url: 'https://adilet.zan.kz/rus/docs/K1500000377' },
    { title: 'Закон о Фонде компенсации потерпевшим, ст. 6–8', url: 'https://adilet.zan.kz/rus/docs/Z1800000131' },
    { title: 'Закон об исполнительном производстве, ст. 11 (сроки исполнительного листа)', url: 'https://adilet.zan.kz/rus/docs/Z100000261_' },
  ],

  // === СТРОИТЕЛЬСТВО ===
  // Нормы — PDF фонда НТД у КазСтандарта (new-shop.ksm.kz/egfntd); домен egfntd.kz мёртв.
  // СНиП РК 5.03-37-2005 отменён с 01.01.2018 → СН/СП РК 5.03-07/107-2013 (приказ № 156-НҚ);
  // СНиП РК 5.02-02-2010 — с 11.12.2019; СН РК 2.04-21-2004* — с 01.03.2023 (№ 233-НҚ). Сверено 07.10.2026.
  'concrete-volume': [
    { title: 'СП РК 5.03-107-2013 Несущие и ограждающие конструкции, п. 4.2 «Бетонные работы»', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/SP_RK_5.03-107-2013.pdf' },
    { title: 'СП РК 5.01-102-2013* Основания зданий и сооружений: глубина промерзания и заложения', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/SP_RK_5.01-102-2013.pdf' },
    { title: 'ТНКСН РК 8.07-06-2019 Устройство фундаментов: нормы расхода бетона', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/7_8_07_06_2019.pdf' },
    { title: 'СНиП 82-02-95 (Россия) Нормы расхода цемента для бетона, табл. 21–23', url: 'https://meganorm.ru/Data2/1/4294854/4294854612.pdf' },
  ],
  'brick': [
    { title: 'СП РК 5.03-107-2013 Несущие и ограждающие конструкции, п. 4.7 «Каменные конструкции»', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/SP_RK_5.03-107-2013.pdf' },
    { title: 'ТНКСН РК 8.07-06-2019 Кладка стен и перегородок: расход кирпича, блоков, раствора', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/2_8_07_06_2019.pdf' },
    { title: 'ГОСТ 530-2012 Кирпич и камень керамические: размеры и форматы', url: 'https://meganorm.ru/Data2/1/4293782/4293782555.htm' },
  ],
  'wallpaper': [
    { title: 'СП РК 2.04-108-2014 Изоляционные и отделочные покрытия: подготовка стен и обойные работы', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/SP_RK_2.04-108-2014.pdf' },
    { title: 'ГОСТ 6810-2002 Обои: размеры рулонов и знаки на этикетке', url: 'https://meganorm.ru/Data1/40/40624/index.htm' },
    { title: '12.kz: цены на обои, клей и грунтовку', url: 'https://12.kz/catalog/oboi/rulonnye-oboi/' },
  ],
  'flooring': [
    { title: 'СП РК 2.04-108-2014 Изоляционные и отделочные покрытия: основание, линолеум, приёмка полов', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/SP_RK_2.04-108-2014.pdf' },
    { title: 'ГОСТ 32304-2013 Ламинированные напольные покрытия: классы нагрузки', url: 'https://meganorm.ru/mega_doc/norm/gost_gosudarstvennyj-standart/3/gost_32304-2013_mezhgosudarstvennyy_standart_laminirovannye.html' },
    { title: '12.kz: цены на ламинат, линолеум, плитку и подложку', url: 'https://12.kz/catalog/pokrytiya-dlya-pola/napolnye-pokrytiya/laminat/' },
  ],
  'insulation': [
    { title: 'СН РК 2.04-07-2022 Тепловая защита зданий, табл. 4: требуемое сопротивление теплопередаче', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/2_04_07_2022.pdf' },
    { title: 'СП РК 2.04-107-2022 Тепловая защита зданий: теплопроводность материалов, примеры расчёта', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/2_04_107_2022.pdf' },
    { title: 'СП РК 2.04-01-2017* Строительная климатология, табл. 3.1*: отопительный период по городам', url: 'https://new-shop.ksm.kz/media/egfntd/ntdgo/%D0%A1%D0%9F_%D0%A0%D0%9A_2.04-01-2017.pdf' },
    { title: 'SADI.KZ: цены на утеплитель в Алматы', url: 'https://sadi.kz/ceny/uteplitel/almaty' },
    { title: 'SADI.KZ: расценки на фасадные работы в Алматы', url: 'https://sadi.kz/rascenki/fasadnye-raboty/almaty' },
  ],

  // === КОММУНАЛЬНЫЕ ===
  'electricity': [
    { title: 'АО «Алатау Жарық Компаниясы» — «Энергосбыт»: тарифы для населения', url: 'https://www.esalmaty.kz/ru/home-tariffs' },
    { title: 'АО «Астана-РЭК»: тарифы для физических лиц', url: 'https://astrec.kz/abonentam/tarify-dlia-fizicheskih-lits' },
    { title: '«Оңтүстік Жарық Транзит» (Шымкент): тарифы', url: 'https://energopotok.kz/' },
    { title: '«Қарағанды Жарық»: тарифы для населения', url: 'https://k-zharyk.kz/ru/node/329' },
    { title: 'Правила дифференциации тарифов на электроэнергию (приказ № 57-ОД)', url: 'https://adilet.zan.kz/rus/docs/V090005602_' },
    { title: 'Комитет по регулированию естественных монополий МНЭ РК', url: 'https://www.gov.kz/memleket/entities/krem?lang=ru' },
  ],
  'water': [
    { title: 'ГКП «Алматы Су» — тарифы с 01.01.2027', url: 'https://almatysu.kz/novosti-news.html' },
    { title: 'Приказ ДКРЕМ по г. Астане № 105-ОД от 25.11.2025 — тарифы «Астана су арнасы» на 2026–2030 годы', url: 'https://www.gov.kz/org/krem/documents/details/928890?lang=ru' },
    { title: 'ТОО «Водные ресурсы – Маркетинг» — тарифы', url: 'https://www.wrm.kz/rus/tariff.html' },
    { title: 'Комитет по регулированию естественных монополий МНЭ РК', url: 'https://www.gov.kz/memleket/entities/krem?lang=ru' },
  ],
  'heating': [
    { title: 'Комитет по регулированию естественных монополий МНЭ РК', url: 'https://www.gov.kz/memleket/entities/krem?lang=ru' },
  ],
  'gas': [
    { title: 'АО «QazaqGaz Aimaq»: цены на газ с 01.12.2026', url: 'https://www.aimaq.kz/wp-content/uploads/2026/11/ceny-s-01.12.2026-rus.doc' },
    { title: 'АО «QazaqGaz Aimaq»: цены на газ с 01.01.2027 (Атырау, Тараз, Уральск)', url: 'https://www.aimaq.kz/wp-content/uploads/2026/12/ceny-s-01.01.2027-rus.doc' },
    { title: 'Правила розничной реализации и пользования газом (приказ № 96)', url: 'https://adilet.zan.kz/rus/docs/V1400009936' },
    { title: 'Типовой договор с бытовыми потребителями газа', url: 'https://adilet.zan.kz/rus/docs/V1400009980' },
    { title: 'Комитет по регулированию естественных монополий МНЭ РК', url: 'https://www.gov.kz/memleket/entities/krem?lang=ru' },
  ],

  // === КОНВЕРТЕРЫ ===
  'currency-converter': [
    { title: 'НБРК — официальные курсы на дату', url: 'https://nationalbank.kz/ru/exchangerates/ezhednevnye-oficialnye-rynochnye-kursy-valyut' },
    { title: 'НБРК — средние официальные курсы за период', url: 'https://nationalbank.kz/ru/news/oficialnye-kursy' },
    { title: 'Правила установления официального курса, № 242', url: 'https://adilet.zan.kz/rus/docs/V1200007977' },
  ],
  'time-converter': [TK_RK],
  'number-to-words': [],
  'time-to-words': [],
  'age': [],
  'pet-age': [
    { title: 'Zoetis Diagnostics — таблица возраста собак и кошек', url: 'https://www.zoetisdiagnostics.com/us/assets/Resources/PDF/Pet-Age-Poster.pdf' },
    { title: 'AAHA — этапы жизни собаки, руководство 2019 года', url: 'https://www.aaha.org/resources/life-stage-canine-2019/' },
    { title: 'AAHA/AAFP — этапы жизни кошки, руководство 2021 года', url: 'https://www.aaha.org/resources/2021-aaha-aafp-feline-life-stage-guidelines/' },
    { title: 'Scientific Reports, 2024 — сроки жизни пород собак', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10834484/' },
    { title: 'Scientific Reports, 2022 — сколько ещё живут собаки каждого возраста', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9050668/' },
    { title: 'Journal of Feline Medicine and Surgery, 2024 — сроки жизни кошек', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11156239/' },
    { title: 'Закон об ответственном обращении с животными, ст. 11 — учёт и чип', url: 'https://adilet.zan.kz/rus/docs/Z2100000097' },
  ],
  'roman-numerals': [
    { title: 'Типовые учебные программы РК (приказ № 399): римские числа до 12, 2 класс', url: 'https://adilet.zan.kz/rus/docs/V2200029767' },
    { title: 'Грамота.ру — когда нужны наращения после цифр', url: 'https://gramota.ru/biblioteka/spravochniki/pismovnik/kogda-nuzhny-bukvennye-narashcheniya-posle-tsifr' },
    { title: 'MathWorld — Roman Numerals', url: 'https://mathworld.wolfram.com/RomanNumerals.html' },
    { title: 'Microsoft — функция РИМСКОЕ', url: 'https://support.microsoft.com/ru-ru/excel/functions/roman-function' },
  ],
  'unit-converter': [],
  'timezone': [
    { title: 'Постановление Правительства РК от 23.11.2000 № 1749 «О порядке исчисления времени»', url: 'https://adilet.zan.kz/rus/docs/P000001749_' },
  ],
  'password-generator': [
    { title: 'NIST SP 800-63B-4 — Digital Identity Guidelines: Authentication (2025)', url: 'https://pages.nist.gov/800-63-4/sp800-63b.html' },
  ],
  'qr-code-generator': [],

  // === РЕЛИГИОЗНЫЕ ===
  'zakat': [
    { title: 'Духовное управление мусульман Казахстана', url: 'https://www.muftyat.kz/' },
    { title: 'Фонд «Зекет» ДУМК — расчёт закята', url: 'https://zeket.online/' },
    { title: 'НБРК — учётные цены на аффинированное золото', url: 'https://nationalbank.kz/' },
  ],
  'kurban-sacrifice': [
    { title: 'Духовное управление мусульман Казахстана', url: 'https://www.muftyat.kz/' },
  ],
  'ramadan-sadaqah': [
    { title: 'ДУМК', url: 'https://www.muftyat.kz/' },
  ],
  'islamic-inheritance': [
    { title: 'ДУМК — проповедь о мирасе: порядок раздела наследства', url: 'https://www.muftyat.kz/kk/nasihat/zhuma-minberi/2023-08-18/42631-islamda-mirastyn-orny/' },
    { title: 'Коран, 4:11–12 и 4:176 — доли наследников', url: 'https://quran.com/4/11-12' },
    { title: 'Р. М. Нургалеев, «Наследственное право в исламе» — учебное пособие', url: 'https://kpfu.ru/portal/docs/F_1117610913/1.pdf' },
    { title: 'ГК РК, ст. 1046, 1060, 1061, 1069 — завещание, соглашение, доли по закону', url: 'https://adilet.zan.kz/rus/docs/K990000409_' },
    { title: 'Кодекс РК о браке и семье, ст. 2 — религиозный брак', url: 'https://adilet.zan.kz/rus/docs/K1100000518' },
  ],
  'hajj': [
    { title: 'Министерство хаджа и умры Саудовской Аравии', url: 'https://haj.gov.sa/en/Media-Center/Ministry-News/2026/Ministry-of-Hajj-and-Umrah-Announces-the-Umrah-Season-Calendar-for-1448-AH' },
    { title: 'Духовное управление мусульман Казахстана', url: 'https://www.muftyat.kz/' },
    { title: 'Закон РК «О туристской деятельности» (adilet.zan.kz)', url: 'https://adilet.zan.kz/rus/docs/Z010000211_' },
  ],
  'islamic-mortgage': [
    { title: 'Закон РК «О банках и банковской деятельности» № 258-VIII, глава 7', url: 'https://adilet.zan.kz/rus/docs/Z2600000258' },
    { title: 'Закон о жилищных строительных сбережениях, ст. 5 п. 2-1 (Отбасы банк)', url: 'https://adilet.zan.kz/rus/docs/Z000000110_' },
    { title: 'Zaman Bank: вопросы и ответы о наценке', url: 'https://zamanbank.kz/ru/islamic-finance/otvety-na-voprosy' },
    { title: 'ДУМК: разъяснение об ипотеке (на казахском)', url: 'https://muftyat.kz/kk/qa/qa-others/2020-08-27/32764-ipotekaga-ui-aluga-bola-ma/' },
  ],

  // === МАТЕМАТИКА ===
  'discount': [],
  'percentage': [],
  'leap-year': [
    { title: 'Григорианский календарь — правила', url: 'https://www.timeanddate.com/calendar/leap-year.html' },
  ],
  'date-calculator': [
    { title: 'Закон РК «О праздниках в Республике Казахстан» (adilet.zan.kz)', url: 'https://adilet.zan.kz/rus/docs/Z010000267_' },
    TK_RK,
  ],

  // === ЗДОРОВЬЕ === (WHO, NIH, CDC и др. уже встроены в код через FAQSection.sources, оставляем как fallback)
  'bmi': [
    { title: 'WHO — Healthy Lifestyle', url: 'https://www.who.int/europe/news-room/fact-sheets/item/a-healthy-lifestyle---who-recommendations' },
    { title: 'CDC — Adult BMI Calculator', url: 'https://www.cdc.gov/bmi/adult-calculator/index.html' },
    { title: 'NHLBI — Managing Overweight/Obesity', url: 'https://www.nhlbi.nih.gov/health-topics/managing-overweight-obesity-in-adults' },
  ],
  'calories': [
    { title: 'PubMed — Mifflin-St Jeor (1990)', url: 'https://pubmed.ncbi.nlm.nih.gov/2305711/' },
    { title: 'USDA Dietary Guidelines 2025–2030', url: 'https://www.dietaryguidelines.gov/' },
    { title: 'WHO — Healthy Diet', url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet' },
  ],
  'pregnancy': [
    { title: 'ACOG — Methods for Estimating Due Date', url: 'https://www.acog.org/clinical/clinical-guidance/committee-opinion/articles/2017/05/methods-for-estimating-the-due-date' },
    { title: 'WHO — Antenatal Care Guidelines', url: 'https://www.who.int/publications/i/item/9789241549912' },
    { title: 'NICHD — Pregnancy', url: 'https://www.nichd.nih.gov/health/topics/pregnancy' },
    { title: 'Правила организации скрининга (приказ МЗ РК)', url: 'https://adilet.zan.kz/rus/docs/V1000006490' },
  ],
  'body-fat': [
    { title: 'U.S. Navy Body Composition (DTIC ADA143890)', url: 'https://apps.dtic.mil/sti/citations/ADA143890' },
    { title: 'Body fat equations vs DXA (Int J Obes, 2025)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11999870/' },
    { title: 'ACE — Body Fat Percentage Averages', url: 'https://www.acefitness.org/about-ace/press-room/in-the-news/8602/body-fat-percentage-charting-averages-in-men-and-women-very-well-health/' },
  ],
  'sleep': [
    { title: 'National Sleep Foundation — Sleep Time Duration Recommendations (2015)', url: 'https://pubmed.ncbi.nlm.nih.gov/29073412/' },
    { title: 'AASM — How Much Sleep Children Need', url: 'https://sleepeducation.org/how-much-sleep-children-need/' },
    { title: 'NHLBI (NIH) — Sleep Phases and Stages', url: 'https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep' },
    { title: 'NHLBI (NIH) — Insomnia', url: 'https://www.nhlbi.nih.gov/health/insomnia' },
    { title: 'Sleep Duration From Infancy to Adolescence (Pediatrics, 2003)', url: 'https://pubmed.ncbi.nlm.nih.gov/12563055/' },
  ],
  'water-intake': [
    { title: 'Минздрав РК — нормы физиологических потребностей, раздел 5.4 «Вода» (на казахском)', url: 'https://adilet.zan.kz/kaz/docs/D23RRA00069' },
    { title: 'НЦОЗ РК — правильное потребление воды', url: 'https://hls.kz/ru/archives/46965' },
    { title: 'EFSA — Scientific Opinion on Water', url: 'https://www.efsa.europa.eu/en/efsajournal/pub/1459' },
    { title: 'Variation in human water turnover (Science, 2022)', url: 'https://pubmed.ncbi.nlm.nih.gov/36423296/' },
  ],

  // === ОБРАЗОВАНИЕ ===
  'quarter-grade': [
    { title: 'Типовые правила текущего контроля успеваемости (приказ МОН № 125)', url: 'https://adilet.zan.kz/rus/docs/V080005191_' },
    { title: 'Изменения с 1 сентября 2026 года (приказ МП № 257-НҚ от 16.09.2026)', url: 'https://adilet.zan.kz/rus/docs/V2600039896' },
  ],
  'ent-score': [
    { title: 'Национальный центр тестирования', url: 'https://www.testcenter.kz/' },
    { title: 'МНВО РК', url: 'https://www.gov.kz/memleket/entities/sci' },
    { title: 'Типовые правила приёма на обучение (приказ МОН № 600)', url: 'https://adilet.zan.kz/rus/docs/V1800017650' },
    { title: 'Правила проведения ЕНТ (приказ МОН № 204)', url: 'https://adilet.zan.kz/rus/docs/V1700015173' },
    { title: 'Правила присуждения образовательного гранта (приказ МНВО № 443)', url: 'https://adilet.zan.kz/rus/docs/V2300033345' },
  ],
  'gpa': [
    { title: 'Правила организации учебного процесса по кредитной технологии (приказ МОН № 152)', url: 'https://adilet.zan.kz/rus/docs/V1100006976' },
  ],

  // === СЕЛЬСКОЕ ХОЗЯЙСТВО ===
  'farm-land-tax': [
    { title: 'НК РК, ст. 571–587 — земельный налог, ст. 597–603 — земля граждан, ст. 728–733 — спецрежим КФХ', url: 'https://adilet.zan.kz/rus/docs/K2500000214' },
    { title: 'Решение маслихата Астаны № 477/60-VIII — ставки земельного налога с 2027 года', url: 'https://adilet.zan.kz/rus/docs/G26AAZ4776M' },
    { title: 'Решение маслихата Алматы № 360 — ставки земельного налога с 2027 года', url: 'https://adilet.zan.kz/rus/docs/G26R000360M' },
    { title: 'Приказ № 301, приложение 7 — сведения о качественном состоянии земельного участка', url: 'https://adilet.zan.kz/rus/docs/V2000021366' },
  ],

  // === НЕДВИЖИМОСТЬ ===
  'fair-rental-price': [
    { title: 'Krisha.kz — рынок недвижимости', url: 'https://krisha.kz/' },
  ],
  'apartment-valuation': [
    { title: 'Крыша — цены на квартиры за 2026 год', url: 'https://krisha.kz/content/articles/2026/na-skolko-podorozhali-kvartiry-za-2026-god' },
    { title: 'Нацбанк РК — детерминанты цен на рынке недвижимости (№ 2026-04)', url: 'https://nationalbank.kz/file/download/122080' },
    { title: 'Закон РК «Об оценочной деятельности»', url: 'https://adilet.zan.kz/rus/docs/Z1800000133' },
  ],
  'cost-of-living': [STAT, { title: 'Krisha.kz — рынок недвижимости', url: 'https://krisha.kz/' }],
};

/**
 * Получить источники для калькулятора по его ID.
 * Возвращает пустой массив если калькулятор не зарегистрирован — UI блок не отобразится.
 */

// KK titles for source labels (RU key -> KK). Registered proper nouns (Отбасы банк, Алматы Су,
// Астана Су Арнасы, Оператор РОП) intentionally omitted -> fall back to their RU/original name.
const SOURCE_TITLE_KK: Record<string, string> = {
  'Закон о банках № 258-VIII, ст. 53 и 58': '№ 258-VIII Банктер туралы заң, 53 және 58-баптар',
  'Требования к условиям банковской деятельности (АРРФР, № 91): графики и формулы платежей': 'Банк қызметі шарттарына талаптар (ҚНРДА, № 91): кестелер мен төлем формулалары',
  'Предельная ГЭСВ (АРРФР № 84 и Нацбанк № 51)': 'ЖТСМ шегі (ҚНРДА № 84 және Ұлттық Банк № 51)',
  'Закон о банках № 258-VIII, ст. 53 и 57': '№ 258-VIII Банктер туралы заң, 53 және 57-баптар',
  'Закон о микрофинансовой деятельности, ст. 4, 7 и 9': 'Микроқаржылық қызмет туралы заң, 4, 7 және 9-баптар',
  'Гражданский кодекс РК (Особенная часть), ст. 722': 'ҚР Азаматтық кодексі (Ерекше бөлім), 722-бап',
  'Закон об ОГПО ВТС, ст. 13, 19 и 20': 'КҚИ АҚЖМС туралы заң, 13, 19 және 20-баптар',
  'Правила бонус-малус: классы и коэффициенты': 'Бонус-малус қағидалары: сыныптар мен коэффициенттер',
  'Поправочные коэффициенты регионов на 2026 год (АРРФР, № 72)': 'Өңірлердің 2026 жылғы түзету коэффициенттері (ҚНРДА, № 72)',
  'СН РК 2.04-07-2022 Тепловая защита зданий, табл. 8 и 10: потери тепла и классы домов': 'ҚР ҚН 2.04-07-2022 Ғимараттарды жылумен қорғау, 8 және 10-кестелер: жылу шығыны мен үй сыныптары',
  'СП РК 2.04-01-2017* Строительная климатология, табл. 3.1* и 3.3*: сезон и температура по месяцам': 'ҚР ЕЖ 2.04-01-2017* Құрылыс климатологиясы, 3.1* және 3.3*-кестелер: маусым мен айлық температура',
  'ДКРЕМ: тарифы на электроэнергию для населения на 1 декабря 2026 года': 'ТМРК: 2026 жылғы 1 желтоқсандағы халыққа арналған электр тарифтері',
  'Правила охраны атмосферного воздуха Алматы, п. 52': 'Алматының атмосфералық ауасын қорғау қағидалары, 52-тармақ',
  'ДУМК — проповедь о мирасе: порядок раздела наследства': 'ҚМДБ — мирас туралы уағыз: мұраны бөлу реті',
  'Коран, 4:11–12 и 4:176 — доли наследников': 'Құран, 4:11–12 және 4:176 — мұрагерлердің үлестері',
  'Р. М. Нургалеев, «Наследственное право в исламе» — учебное пособие': 'Р. М. Нургалеев, «Наследственное право в исламе» — оқу құралы',
  'ГК РК, ст. 1046, 1060, 1061, 1069 — завещание, соглашение, доли по закону': 'ҚР АК, 1046, 1060, 1061, 1069-баптар — өсиет, келісім, заң бойынша үлестер',
  'Кодекс РК о браке и семье, ст. 2 — религиозный брак': 'Неке және отбасы туралы кодекс, 2-бап — діни неке',
  'ГК РК, ст. 1040–1083 — очереди, доли, обязательная доля, сроки': 'ҚР АК, 1040–1083-баптар — кезектер, үлестер, міндетті үлес, мерзімдер',
  'Нормативное постановление Верховного суда от 20.05.2026 № 4 — споры о наследовании': 'Жоғарғы Соттың 20.05.2026 № 4 нормативтік қаулысы — мұрагерлік даулар',
  'Правила совершения нотариальных действий, п. 140 — свидетельство на каждый объект': 'Нотариаттық әрекеттер жасау қағидалары, 140-тармақ — әр объектіге куәлік',
  'Приказ министра юстиции № 533 — тарифы частных нотариусов': 'Әділет министрінің № 533 бұйрығы — жеке нотариустардың тарифтері',
  'НК РК, ст. 370 и 667 — наследство не доход, пошлины государственного нотариуса': 'ҚР СК, 370 және 667-баптар — мұра табыс емес, мемлекеттік нотариустың баждары',
  'Закон РК «О финансовом лизинге», ст. 20, 23, 24, 24-5 — условия для физлиц, риски, возврат и изъятие': '«Қаржы лизингі туралы» ҚР Заңы, 20, 23, 24, 24-5-баптар — жеке тұлғаға шарттар, тәуекел, қайтару және алып қою',
  'Приказ министра промышленности и строительства № 476 — предельная ГЭСВ по лизингу для физлиц': 'Өнеркәсіп және құрылыс министрінің № 476 бұйрығы — жеке тұлғаға лизингтің ЖТСМ шегі',
  'НК РК, ст. 213 и 478 — лизинг от трёх лет без НДС на вознаграждение': 'ҚР СК, 213 және 478-баптар — үш жылдан басталатын лизинг сыйақысына ҚҚС жоқ',
  'Закон РК «Об оценочной деятельности», ст. 6 и 9 — когда нужна оценка и что такое отчёт': '«Бағалау қызметі туралы» ҚР Заңы, 6 және 9-баптар — бағалау қашан керек және есеп деген не',
  'Стандарты оценки, приказ № 519 — определение рыночной стоимости': 'Бағалау стандарттары, № 519 бұйрық — нарықтық құнның анықтамасы',
  'Постановление Нацбанка № 14, п. 9 — ремонт дороже 80% рыночной стоимости машины': 'Ұлттық Банктің № 14 қаулысы, 9-тармақ — жөндеу көліктің нарықтық құнының 80%-ынан қымбат',
  'НК РК, ст. 384 — доход от продажи транспорта': 'ҚР СК, 384-бап — көлік сатудан түскен табыс',
  'НК РК, ст. 571–587 — земельный налог, ст. 597–603 — земля граждан, ст. 728–733 — спецрежим КФХ': 'ҚР СК, 571–587-баптар — жер салығы, 597–603-баптар — азаматтардың жері, 728–733-баптар — шаруа қожалығының арнаулы режимі',
  'Решение маслихата Астаны № 477/60-VIII — ставки земельного налога с 2027 года': 'Астана мәслихатының № 477/60-VIII шешімі — 2027 жылдан бастап жер салығының мөлшерлемелері',
  'Решение маслихата Алматы № 360 — ставки земельного налога с 2027 года': 'Алматы мәслихатының № 360 шешімі — 2027 жылдан бастап жер салығының мөлшерлемелері',
  'Приказ № 301, приложение 7 — сведения о качественном состоянии земельного участка': '№ 301 бұйрық, 7-қосымша — жер учаскесінің сапалық жай-күйі туралы мәліметтер',
  'Единые правила исчисления средней заработной платы (приказ № 908)': 'Орташа жалақыны есептеудің бірыңғай қағидалары (№ 908 бұйрық)',
  'ТК РК, ст. 133 — пособие по временной нетрудоспособности': 'ҚР ЕК, 133-бап — уақытша еңбекке жарамсыздық жәрдемақысы',
  'Правила назначения и выплаты пособия по временной нетрудоспособности (приказ № 907)': 'Уақытша еңбекке жарамсыздық жәрдемақысын тағайындау және төлеу қағидалары (№ 907 бұйрық)',
  'ТК РК, ст. 114 — исчисление средней заработной платы': 'ҚР ЕК, 114-бап — орташа жалақыны есептеу',
  'Социальный кодекс РК, ст. 78, 85, 118, 245 — средний доход для социальных выплат': 'ҚР Әлеуметтік кодексі, 78, 85, 118, 245-баптар — әлеуметтік төлемдерге алынатын орташа табыс',
  'Правила исчисления выплаты по случаю потери работы (приказ № 237)': 'Жұмысынан айырылу жағдайы бойынша төлемді есептеу қағидалары (№ 237 бұйрық)',
  'СП РК 5.01-102-2013* Основания зданий и сооружений: глубина промерзания и заложения': 'ҚР ЕЖ 5.01-102-2013* Ғимараттар мен имараттардың негіздері: топырақтың қату және іргетас салу тереңдігі',
  'ТНКСН РК 8.07-06-2019 Устройство фундаментов: нормы расхода бетона': 'ТНКСН РК 8.07-06-2019 Іргетас салу: бетон шығынының нормалары',
  'СНиП 82-02-95 (Россия) Нормы расхода цемента для бетона, табл. 21–23': 'ҚНжЕ 82-02-95 (Ресей) Бетонға цемент шығынының нормалары, 21–23-кестелер',
  'Налоговый кодекс РК: выигрыш — ст. 21, 363, 379, 436, 439, 440, нерезиденты — ст. 682': 'ҚР Салық кодексі: ұтыс — 21, 363, 379, 436, 439, 440-баптар, бейрезиденттер — 682-бап',
  'Закон РК «Об игорном бизнесе»': 'ҚР «Ойын бизнесі туралы» Заңы',
  'Закон РК «О лотереях и лотерейной деятельности»': 'ҚР «Лотереялар және лотерея қызметі туралы» Заңы',
  'Налоговый кодекс РК: акциз — ст. 535–553, транспорт — ст. 565, недвижимость — ст. 600–604': 'ҚР Салық кодексі: акциз — 535–553-баптар, көлік — 565-бап, жылжымайтын мүлік — 600–604-баптар',
  'Минфин РК: отдельного налога на роскошь нет (22.06.2026)': 'ҚР Қаржы министрлігі: бөлек сән-салтанат салығы жоқ (22.06.2026, орыс тілінде)',
  "Постановление Правительства РК от 23.11.2000 № 1749 «О порядке исчисления времени»": "ҚР Үкіметінің 23.11.2000 № 1749 «Қазақстан Республикасы аумағында уақыт есептеу тәртібі туралы» қаулысы",
  "Налоговый кодекс РК (adilet.zan.kz)": "ҚР Салық кодексі (adilet.zan.kz)",
  "Трудовой кодекс РК (adilet.zan.kz)": "ҚР Еңбек кодексі (adilet.zan.kz)",
  "НК РК, ст. 366 пп. 2 — необлагаемые суточные (6 МРП по РК, 8 МРП за рубежом)": "ҚР СК, 366-бап 2) тармақша — салық салынбайтын тәуліктік (ҚР бойынша 6 АЕК, шетелде 8 АЕК)",
  "ПП РК от 11.05.2018 № 256 — возмещение командировочных расходов за счёт бюджета": "ҚР ҮҚ 11.05.2018 № 256 — бюджет есебінен іссапар шығындарын өтеу",
  "Гражданский кодекс РК": "ҚР Азаматтық кодексі",
  "ГК РК (Особенная часть), глава 45 — комплексная предпринимательская лицензия (франчайзинг)": "ҚР Азаматтық кодексі (Ерекше бөлім), 45-тарау — кешенді кәсіпкерлік лицензия (франчайзинг)",
  "ГКП «Алматы Су» — тарифы": "«Алматы Су» МКК — тарифтер",
  "ГКП «Астана су арнасы» — тарифы": "«Астана су арнасы» МКК — тарифтер",
  "ТОО «Водные ресурсы – Маркетинг» — тарифы": "«Водные ресурсы – Маркетинг» ЖШС — тарифтер",
  "Комитет по регулированию естественных монополий МНЭ РК": "ҚР ҰЭМ Табиғи монополияларды реттеу комитеті",
  "ГК РК (Особенная часть), раздел 6 — наследственное право": "ҚР Азаматтық кодексі (Ерекше бөлім), 6-бөлім — мұрагерлік құқық",
  "Кодекс о браке и семье РК": "ҚР Неке және отбасы туралы кодексі",
  "КГД МФ РК": "ҚР ҚМ МКД",
  "ЕНПФ": "БЖЗҚ",
  "Национальный Банк РК": "ҚР Ұлттық Банкі",
  "Бюро статистики РК": "ҚР Статистика бюросы",
  "ГФСС РК": "ҚР МӘСҚ",
  "МФЦА (AIFC)": "АХҚО (AIFC)",
  "Налоговый кодекс РК, ст. 563–567": "ҚР Салық кодексі, 563–567-баптар",
  "НК РК — налог на имущество, гл. 67": "ҚР СК — мүлік салығы, 67-тарау",
  "Таможенный кодекс ЕАЭС": "ЕАЭО Кеден кодексі",
  "Кодекс РК «О таможенном регулировании»": "ҚР «Кедендік реттеу туралы» кодексі",
  "Методика расчёта утилизационного платежа (приказ № 448)": "Кәдеге жарату төлемін есептеу әдістемесі (№ 448 бұйрық)",
  "Приказ № 54 от 20.03.2026 — новая редакция коэффициентов": "20.03.2026 № 54 бұйрық — коэффициенттердің жаңа редакциясы",
  "Закон об ОГПО ВТС": "Көлік иелерінің жауапкершілігін міндетті сақтандыру туралы заң",
  "Закон о страховой деятельности": "Сақтандыру қызметі туралы заң",
  "ЕЭК — пороги беспошлинного ввоза": "ЕЭК — баж салынбайтын әкелу шектері",
  "НК РК — налог на ТС": "ҚР СК — КҚ салығы",
  "Закон о финансовом лизинге": "Қаржы лизингі туралы заң",
  "КазМунайГаз — цены на топливо": "ҚазМұнайГаз — отын бағалары",
  "КоАП РК": "ҚР Әкімшілік құқық бұзушылық туралы кодексі",
  "АО «Алатау Жарық Компаниясы» — «Энергосбыт»: тарифы для населения": "«Алатау Жарық Компаниясы» АҚ — «Энергосбыт»: халыққа арналған тарифтер",
  "АО «Астана-РЭК»: тарифы для физических лиц": "«Астана-РЭК» АҚ: жеке тұлғаларға арналған тарифтер",
  "ТОО «Энергопоток» (Шымкент): тарифы": "«Энергопоток» ЖШС (Шымкент): тарифтер",
  "BES.media: какие кешбэки предлагают банки Казахстана (24.08.2026)": "BES.media: Қазақстан банктері қандай кэшбэк ұсынады (24.08.2026)",
  "АО «QazaqGaz Aimaq»: цены на газ с 01.12.2026": "«QazaqGaz Aimaq» АҚ: 01.12.2026 бастап газ бағалары",
  "АО «QazaqGaz Aimaq»: цены на газ с 01.01.2027 (Атырау, Тараз, Уральск)": "«QazaqGaz Aimaq» АҚ: 01.01.2027 бастап газ бағалары (Атырау, Тараз, Орал)",
  "Правила розничной реализации и пользования газом (приказ № 96)": "Газды бөлшек саудада өткізу және пайдалану қағидалары (№ 96 бұйрық)",
  "Типовой договор с бытовыми потребителями газа": "Тұрмыстық газ тұтынушылармен жасалатын үлгілік шарт",
  "НК РК ст. 667 п. 3 пп. 7 — госпошлина за номера": "ҚР СК 667-бап 3-т. 7) тт. — нөмірлер үшін мемлекеттік баж",
  "ГОСТ ISO 4000-1-2013 Шины для легковых автомобилей (метрические серии)": "ГОСТ ISO 4000-1-2013 Жеңіл автомобильдерге арналған шиналар (метрлік сериялар)",
  "ГОСТ 4754-97 Шины пневматические для легковых автомобилей": "ГОСТ 4754-97 Жеңіл автомобильдерге арналған пневматикалық шиналар",
  "Закон о банках и банковской деятельности": "Банктер және банк қызметі туралы заң",
  "Казахстанский фонд гарантирования депозитов": "Қазақстандық депозиттерге кепілдік беру қоры",
  "Отбасы банк (Жилстройсбербанк)": "Отбасы банк (Тұрғын үй құрылыс жинақ банкі)",
  "Закон о МФО": "МҚҰ туралы заң",
  "Закон о банках": "Банктер туралы заң",
  "Гражданский кодекс РК — предпринимательство": "ҚР Азаматтық кодексі — кәсіпкерлік",
  "Нормативы НБ РК о коэффициенте долговой нагрузки (пост. № 52)": "ҚР ҰБ-ның қарыз жүктемесі коэффициенті туралы нормативтері (№ 52 қаулы)",
  "КоАП РК, ст. 608 (adilet.zan.kz)": "ҚР ӘҚБтК, 608-бап (adilet.zan.kz)",
  "КФГД (kdif.kz)": "ҚДКҚ (kdif.kz)",
  "МРЦ на сигареты (adilet.zan.kz)": "Темекінің ең төменгі бөлшек сауда бағасы (adilet.zan.kz)",
  "КФУ — программа 7-20-25": "Қазақстандық тұрақтылық қоры — «7-20-25» бағдарламасы",
  "ПП РК № 1193 от 31.12.2015 — система оплаты труда (БДО, коэффициенты, поправочный коэффициент педагогов)": "ҚР ҮҚ 31.12.2015 № 1193 — еңбекақы төлеу жүйесі (БЛЖ, коэффициенттер, педагогтердің түзету коэффициенті)",
  "НП ВС РК от 27.11.2015 № 7 о возмещении морального вреда": "ҚР ЖС 27.11.2015 № 7 нормативтік қаулысы — моральдық зиянды өтеу туралы",
  "НП ВС РК от 20.05.2026 № 3 о защите чести, достоинства и деловой репутации": "ҚР ЖС 20.05.2026 № 3 нормативтік қаулысы — ар-намысты, қадір-қасиетті және іскерлік беделді қорғау туралы",
  "НК РК, ст. 665 и 668 (госпошлина в судах)": "ҚР СК, 665 және 668-баптар (соттардағы мемлекеттік баж)",
  "Постановление о пособиях по рождению": "Бала туылуына байланысты жәрдемақылар туралы қаулы",
  "Закон о пенсионном обеспечении": "Зейнетақымен қамсыздандыру туралы заң",
  "Налоговый кодекс РК, гл. 67 — налог на имущество физлиц (ст. 597–604)": "ҚР Салық кодексі, 67-тарау — жеке тұлғалардың мүлкіне салынатын салық (597–604-баптар)",
  "Социальный кодекс РК (ст. 206 — базовая пенсия, ст. 207 — пенсионный возраст)": "ҚР Әлеуметтік кодексі (206-бап — базалық зейнетақы, 207-бап — зейнеткерлік жас)",
  "Halyk Life — пенсионные аннуитеты": "Halyk Life — зейнетақы аннуитеттері",
  "Закон о государственной адресной соц. помощи": "Мемлекеттік атаулы әлеуметтік көмек туралы заң",
  "Закон РК «О Государственной образовательной накопительной системе»": "«Мемлекеттік білім беру жинақтау жүйесі туралы» ҚР Заңы",
  "Отбасы банк — ГОНС": "Отбасы банк — МБЖЖ",
  "Судебная практика по алиментам": "Алимент бойынша сот тәжірибесі",
  "Указ Президента о БДО педагогов": "Педагогтердің базалық жалақысы туралы Президент Жарлығы",
  "НК РК, глава 78 — госпошлина": "ҚР СК, 78-тарау — мемлекеттік баж",
  "Судебная система РК": "ҚР сот жүйесі",
  "Нотариальная палата РК": "ҚР Нотариаттық палатасы",
  "Закон о нотариате": "Нотариат туралы заң",
  "ГК РК — наследственное право (раздел 6)": "ҚР АК — мұрагерлік құқық (6-бөлім)",
  "НК РК, ст. 665 — госпошлина в судах": "ҚР СК, 665-бап — соттардағы мемлекеттік баж",
  "Социальный кодекс РК": "ҚР Әлеуметтік кодексі",
  "НК РК, ст. 417–424 — декларации о доходах и об активах": "ҚР СК, 417–424-баптар — кірістер мен активтер туралы декларациялар",
  "Правила государственной регистрации транспортных средств (приказ МВД № 862)": "Көлік құралдарын мемлекеттік тіркеу қағидалары (ІІМ № 862 бұйрығы)",
  "Закон о банкротстве физлиц": "Жеке тұлғалардың банкроттығы туралы заң",
  "ГК РК, ст. 951-952": "ҚР АК, 951-952-баптар",
  "СП РК 5.03-107-2013 Несущие и ограждающие конструкции, п. 4.2 «Бетонные работы»": "ҚР ЕЖ 5.03-107-2013 Күш түсетін және қоршау конструкциялары, 4.2-т. «Бетон жұмыстары»",
  "СП РК 5.03-107-2013 Несущие и ограждающие конструкции, п. 4.7 «Каменные конструкции»": "ҚР ЕЖ 5.03-107-2013 Күш түсетін және қоршау конструкциялары, 4.7-т. «Тас конструкциялар»",
  "СН РК 2.04-07-2022 Тепловая защита зданий": "ҚР ҚН 2.04-07-2022 Ғимараттардың жылу қорғанысы",
  "СП РК 2.04-107-2022 Тепловая защита зданий": "ҚР ЕЖ 2.04-107-2022 Ғимараттардың жылу қорғанысы",
  "Комитет по регулированию ЕРР": "ЕРР реттеу комитеті",
  "KASE — Казахстанская фондовая биржа": "KASE — Қазақстан қор биржасы",
  "Духовное управление мусульман Казахстана": "Қазақстан мұсылмандары діни басқармасы",
  "ДУМК": "ҚМДБ",
  "ДУМК — наследство по шариату": "ҚМДБ — шариғат бойынша мұра",
  "Хадж-комитет ДУМК": "ҚМДБ Қажылық комитеті",
  "Министерство хаджа и умры Саудовской Аравии": "Сауд Арабиясының Қажылық және умра министрлігі",
  "Закон РК «О туристской деятельности» (adilet.zan.kz)": "«Туристік қызмет туралы» ҚР Заңы (adilet.zan.kz)",
  "Григорианский календарь — правила": "Григориан күнтізбесі — ережелер",
  "Закон РК «О праздниках в Республике Казахстан» (adilet.zan.kz)": "«Қазақстан Республикасындағы мерекелер туралы» Заң (adilet.zan.kz)",
  "Национальный центр тестирования": "Ұлттық тестілеу орталығы",
  "МНВО РК": "ҚР ҒЖБМ",
  "Земельный кодекс РК": "ҚР Жер кодексі",
  "Krisha.kz — рынок недвижимости": "Krisha.kz — жылжымайтын мүлік нарығы",
  "Krisha.kz — оценка квартир": "Krisha.kz — пәтерлерді бағалау",
  "Правила организации скрининга (приказ МЗ РК)": "Скринингті ұйымдастыру қағидалары (ҚР ДСМ бұйрығы)",
  "Правила организации учебного процесса по кредитной технологии (приказ МОН № 152)": "Кредиттік технология бойынша оқу процесін ұйымдастыру қағидалары (БҒМ № 152 бұйрығы)",
  "Закон РК «О банках и банковской деятельности» № 258-VIII, глава 7": "ҚР «Банктер және банк қызметі туралы» № 258-VIII Заңы, 7-тарау",
  "Фонд «Зекет» ДУМК — расчёт закята": "ҚМДБ «Зекет» қоры — зекетті есептеу",
  "НБРК — учётные цены на аффинированное золото": "ҚРҰБ — тазартылған алтынның есептік бағасы",
  "Типовые правила приёма на обучение (приказ МОН № 600)": "Оқуға қабылдаудың үлгілік қағидалары (БҒМ № 600 бұйрығы)",
  "Правила проведения ЕНТ (приказ МОН № 204)": "ҰБТ өткізу қағидалары (БҒМ № 204 бұйрығы)",
  "Правила присуждения образовательного гранта (ПП РК № 58)": "Білім беру грантын беру қағидалары (ҚР ҮҚ № 58)",
  "Заказ госномера — услуга на gov.kz": "Мемлекеттік нөмірге тапсырыс — gov.kz қызметі",
  "Закон «О восстановлении платёжеспособности и банкротстве граждан РК» № 178-VII": "«ҚР азаматтарының төлем қабілеттілігін қалпына келтіру және банкроттығы туралы» № 178-VII Заң",
  "Закон РК «О республиканском бюджете на 2027–2029 годы»": "«2027–2029 жылдарға арналған республикалық бюджет туралы» ҚР Заңы",
  "Закон РК «О статусе педагога» — нагрузка 16 часов, доплата в сельской местности": "«Педагог мәртебесі туралы» ҚР Заңы — 16 сағат жүктеме, ауылдық жердегі қосымша ақы",
  "Закон РК «Об обязательном гарантировании депозитов», ст. 18": "«Депозиттерге міндетті кепілдік беру туралы» ҚР Заңы, 18-бап",
  "Правила присуждения образовательного гранта (приказ МНВО № 443)": "Білім беру грантын беру қағидалары (ҒЖБМ № 443 бұйрығы)",
  "Правила регистрации ТС (приказ МВД № 862) — выбор, хранение и дубликат номера": "Көлікті тіркеу қағидалары (ІІМ № 862 бұйрығы) — нөмірді таңдау, сақтау және телнұсқасы",
  "Приказ Минтруда № 160 — размер черты бедности": "Еңбекминінің № 160 бұйрығы — кедейлік шегінің мөлшері",
  "Постановление Правительства № 870 — кому с 2027 года не дают пособия из бюджета": "Үкіметтің № 870 қаулысы — 2027 жылдан бюджеттік жәрдемақы кімге берілмейді (орысша)",
  "Приказ Минтруда № 181 — какие доходы учитывают для АСП": "Еңбекминінің № 181 бұйрығы — АӘК үшін қандай табыс ескеріледі",
  "Бюро национальной статистики — прожиточный минимум по регионам": "Ұлттық статистика бюросы — өңірлердегі ең төмен күнкөріс деңгейі",
  "Постановление Правительства № 931 — размер, условия и критерии АСП с 2027 года": "Үкіметтің № 931 қаулысы — 2027 жылдан АӘК мөлшері, шарттары мен өлшемшарттары",
  "Приказ № 175/НҚ — размер оплаты услуг регистрации актов гражданского состояния": "№ 175/НҚ бұйрық — азаматтық хал актілерін тіркеу қызметтерінің ақысы",
  'Закон № 306-VIII — оценка уровня благополучия семьи и согласие на проверку данных': '№ 306-VIII Заң — отбасының саламаттылық деңгейін бағалау және деректерді тексеруге келісім',
  'Приказ № 485 — правила согласия на проверку данных': '№ 485 бұйрық — деректерді тексеруге келісім беру қағидалары',
  'Приказ № 462 — отмена прежней методики № 267': '№ 462 бұйрық — бұрынғы № 267 әдістеменің күшін жою',
  "Социальный кодекс РК, ст. 120–128 — адресная социальная помощь": "ҚР Әлеуметтік кодексі, 120–128-баптар — атаулы әлеуметтік көмек",
  "Социальный кодекс РК, ст. 76–85 — выплаты по беременности и родам, по уходу, пособие на рождение": "ҚР Әлеуметтік кодексі, 76–85-баптар — жүктілік пен босану, күтім төлемдері, бала туу жәрдемақысы",
  "Закон РК «Об оценочной деятельности»": "ҚР «Бағалау қызметі туралы» Заңы",
};

export function getSources(
  calculatorId: string,
  lang?: 'ru' | 'kk'
): CalculatorSource[] {
  const list = CALCULATOR_SOURCES[calculatorId] ?? [];
  const l = lang ?? (i18n.language === 'kk' ? 'kk' : 'ru');
  if (l !== 'kk') return list;
  return list.map((s) => ({ title: SOURCE_TITLE_KK[s.title] ?? s.title, url: s.url }));
}
