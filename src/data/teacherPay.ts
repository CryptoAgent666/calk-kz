import { AVG_WORKING_DAYS_PER_MONTH } from '../utils/workingTime';

/**
 * Зарплата педагогов государственных школ и детских садов — учителя, воспитателя, социального педагога, ассистента:
 * ПП РК № 1193 от 31.12.2015, Закон «О статусе педагога», Правила исчисления зарплаты педагогов (приказ МОН РК № 191
 * от 11.05.2020). Считают отсюда и TeacherSalaryCalculator.tsx, и разбор guides/teacher-salary.ts. Сверено 28.12.2026.
 *
 * ⚠️ Rollover: МРП и МЗП нужны только для удержаний. В ветке rollover-2027 они берутся из budgetConstants.
 * БДО 17 697 ₸ не меняли с 2016 года (ПП № 643 от 2026 года оставило его прежним).
 */
export const PAY_YEAR = 2026;
export const MRP = 4_325;
const MZP = 85_000;

export const BDO = 17_697;
/** П. 3 пп. 2 ПП № 1193: педагоги всех организаций образования, кроме вузов, с 01.01.2023 */
export const TEACHER_FACTOR = 2.0;
/**
 * Там же: педагогам дошкольного воспитания и обучения с 01.09.2023 — ещё 1,3 поверх 2,0. Проверено на примере
 * Минпросвещения от 11.10.2023 (gos24.kz/official-clarification/901): воспитатель, В3-3, модератор, стаж 8 лет,
 * город — 266 687 ₸ = 17 697 × 4,14 × 2,0 × 1,3 × (1 + 30% + 10%).
 */
export const PRESCHOOL_FACTOR = 1.3;

export type Position = 'teacher' | 'educator' | 'social' | 'assistant';
export const POSITIONS: Position[] = ['teacher', 'educator', 'social', 'assistant'];

/** Закон «О статусе педагога», ст. 8 п. 3 пп. 1 — школа */
export const NORM_HOURS = 16;
/** Там же, пп. 3 — детский сад, предшкольные группы и классы */
export const PRESCHOOL_NORM_HOURS = 24;
/** Учебная нагрузка за ставку; 0 — нормы нет, платят по доле ставки */
export const NORM: Record<Position, number> = { teacher: NORM_HOURS, educator: PRESCHOOL_NORM_HOURS, social: 0, assistant: 0 };
/**
 * Среднемесячное число рабочих часов: у учителя 16 ч × 247 рабочих дней ÷ 5 ÷ 12 = 65,87, у воспитателя 98,8.
 * На него делят зарплату за ставку, когда считают час замены (Правила № 191, п. 9).
 */
export const monthHours = (norm: number) => (norm / 5) * AVG_WORKING_DAYS_PER_MONTH;
export const MONTH_HOURS = monthHours(NORM_HOURS);

/** Ставок воспитателя на группу при пятидневке: часы пребывания детей → ставки (типовые штаты, приказ № 224, гл. 1) */
export const GROUP_UNITS = [{ stay: 9, units: 2 }, { stay: 10.5, units: 2.25 }, { stay: 12, units: 2.5 }];

export type Education = 'higher' | 'college';
export type Category = 'none' | 'moderator' | 'expert' | 'researcher' | 'master' | 'oldSecond' | 'oldFirst' | 'oldHighest';
export type SchoolLevel = 'primary' | 'secondary';
export type Grid = 'B2' | 'B3' | 'B4';
export type Tier = 1 | 2 | 3 | 4;

/**
 * Категория задаёт и ступень сетки, и доплату. Реестр должностей (приказ МОН № 123) называет ступени по прежним
 * категориям: высшая — 1, первая — 2, вторая — 3, без категории — 4. Нынешние приравнены к ним (ответ министра
 * образования от 20.08.2020: вторая = модератор, первая = эксперт; исследователь и мастер = высшая).
 * Доплата — прил. 4 к ПП № 1193, строки 7 (учителя) и 8 (остальные педагоги); прежним категориям она не положена.
 */
export const CATEGORIES: Record<Category, { tier: Tier; rate: number }> = {
  none: { tier: 4, rate: 0 },
  moderator: { tier: 3, rate: 0.3 },
  expert: { tier: 2, rate: 0.35 },
  researcher: { tier: 1, rate: 0.4 },
  master: { tier: 1, rate: 0.5 },
  oldSecond: { tier: 3, rate: 0 },
  oldFirst: { tier: 2, rate: 0 },
  oldHighest: { tier: 1, rate: 0 },
};
export const CURRENT_CATEGORIES: Category[] = ['none', 'moderator', 'expert', 'researcher', 'master'];
export const OLD_CATEGORIES: Category[] = ['oldSecond', 'oldFirst', 'oldHighest'];

/** Нижние границы 11 стажевых полос: 0–1, 1–2, 2–3, 3–5, 5–7, 7–10, 10–13, 13–16, 16–20, 20–25, 25+ */
export const BANDS = [0, 1, 2, 3, 5, 7, 10, 13, 16, 20, 25];

/** Прил. 2 к ПП № 1193, сфера «Образование»: коэффициенты к БДО по ступеням и стажу */
export const COEFFICIENTS: Record<Grid, Record<Tier, number[]>> = {
  B2: {
    1: [4.67, 4.74, 4.81, 4.88, 4.95, 5.01, 5.08, 5.16, 5.24, 5.32, 5.41],
    2: [4.39, 4.5, 4.57, 4.65, 4.72, 4.79, 4.86, 4.95, 5.03, 5.12, 5.2],
    3: [4.36, 4.44, 4.51, 4.59, 4.66, 4.74, 4.81, 4.9, 4.99, 5.08, 5.16],
    4: [4.1, 4.14, 4.19, 4.23, 4.27, 4.33, 4.38, 4.49, 4.59, 4.67, 4.73],
  },
  B3: {
    1: [4.13, 4.18, 4.24, 4.29, 4.36, 4.42, 4.49, 4.55, 4.62, 4.69, 4.75],
    2: [3.85, 3.91, 3.97, 4.03, 4.09, 4.16, 4.23, 4.3, 4.37, 4.44, 4.51],
    3: [3.82, 3.88, 3.94, 4, 4.07, 4.14, 4.21, 4.28, 4.36, 4.43, 4.5],
    4: [3.52, 3.58, 3.64, 3.71, 3.78, 3.85, 3.94, 4, 4.06, 4.12, 4.19],
  },
  B4: {
    1: [3.95, 3.99, 4.05, 4.11, 4.16, 4.22, 4.28, 4.34, 4.4, 4.45, 4.52],
    2: [3.73, 3.79, 3.85, 3.92, 3.97, 4.04, 4.1, 4.17, 4.25, 4.32, 4.39],
    3: [3.67, 3.73, 3.79, 3.85, 3.91, 3.97, 4.03, 4.09, 4.16, 4.22, 4.29],
    4: [3.32, 3.36, 3.41, 3.45, 3.49, 3.53, 3.57, 3.61, 3.65, 3.69, 3.73],
  },
};
/** Кириллические имена звеньев для подписей */
export const GRID_LABEL: Record<Grid, string> = { B2: 'В2', B3: 'В3', B4: 'В4' };

/**
 * Реестр должностей (приказ МОН № 123): учитель с высшим образованием — В2, воспитатель и социальный педагог — В3,
 * после колледжа — В4. Социального педагога в В4 реестр не называет, поэтому у него всегда В3. Ассистент: ответ
 * Минпросвещения отраслевому профсоюзу от 14.11.2025.
 */
export const gridOf = (position: Position, education: Education): Grid =>
  position === 'social' ? 'B3' : education === 'college' ? 'B4' : position === 'teacher' ? 'B2' : 'B3';

/** Доплаты в процентах от БДО: прил. 4, строка 1 пп. 2 и строка 2 пп. 2–4 */
export const CLASS_TEACHER: Record<SchoolLevel, number> = { primary: 0.5, secondary: 0.6 };
export const NOTEBOOK = 0.4;
export const CABINET = 0.2;
export const SPECIAL_NEEDS = 0.4;
/** Повышение самого оклада на селе — не меньше 25% решением маслихата (Закон, ст. 12 п. 5) */
export const RURAL = 0.25;
/** Прил. 4, строка 2 пп. 11: учителям за обновлённое содержание образования */
export const UPDATED_CONTENT = 0.3;
/** Прил. 18, строка 15: работникам государственных учреждений и казённых предприятий */
export const SPECIAL_CONDITIONS = 0.1;

export interface PayInput {
  position: Position;
  education: Education;
  category: Category;
  years: number;
  /** Доля ставки: часы ÷ норма у учителя и воспитателя, 0,5–1,5 у социального педагога и ассистента */
  load: number;
  rural?: boolean;
  /** 30% оклада, только учителям */
  updatedContent?: boolean;
  /** 10% оклада */
  specialConditions?: boolean;
  level?: SchoolLevel;
  classTeacher?: boolean;
  notebook?: boolean;
  cabinet?: boolean;
  /** 40% БДО за детей с особыми образовательными потребностями — у всех, кроме учителя */
  specialNeeds?: boolean;
}

export const bandIndex = (years: number): number => {
  for (let i = BANDS.length - 1; i > 0; i--) if (years >= BANDS[i]) return i;
  return 0;
};

/** П. 37 Правил № 191: доплаты — по фактической нагрузке, кроме тетрадей у основного учителя 1–4 классов */
export const bdoShare = (rate: number, load: number) => Math.round(rate * BDO * load);
export const notebookSum = (level: SchoolLevel, load: number) => bdoShare(NOTEBOOK, level === 'primary' ? 1 : load);

/** ОПВ 10%, ВОСМС 2%, ИПН 10% после вычета 30 МРП */
export function deductions(gross: number) {
  const opv = Math.round(Math.min(gross, 50 * MZP) * 0.1);
  const vosms = Math.round(Math.min(gross, 20 * MZP) * 0.02);
  const taxable = Math.max(0, gross - opv - vosms - 30 * MRP);
  const ipn = Math.round(taxable * 0.1);
  return { opv, vosms, taxable, ipn, net: gross - opv - vosms - ipn };
}

export function teacherPay(p: PayInput) {
  const grid = gridOf(p.position, p.education);
  const { tier, rate } = CATEGORIES[p.category];
  const level = p.level ?? 'secondary';
  const coeff = COEFFICIENTS[grid][tier][bandIndex(p.years)];
  const cityOklad = Math.round(BDO * coeff * TEACHER_FACTOR * (p.position === 'educator' ? PRESCHOOL_FACTOR : 1));
  // На селе повышен сам оклад, поэтому все проценты от оклада считаются уже от повышенной суммы
  const baseOklad = p.rural ? Math.round(cityOklad * (1 + RURAL)) : cityOklad;
  const oklad = Math.round(baseOklad * p.load);
  const teacher = p.position === 'teacher';
  const updatedRate = teacher && p.updatedContent ? UPDATED_CONTENT : 0;
  const conditionsRate = p.specialConditions ? SPECIAL_CONDITIONS : 0;

  const category = Math.round(oklad * rate);
  const updated = Math.round(oklad * updatedRate);
  const conditions = Math.round(oklad * conditionsRate);
  const classTeacher = teacher && p.classTeacher ? bdoShare(CLASS_TEACHER[level], p.load) : 0;
  const notebook = teacher && p.notebook ? notebookSum(level, p.load) : 0;
  const cabinet = teacher && p.cabinet ? bdoShare(CABINET, p.load) : 0;
  const specialNeeds = !teacher && p.specialNeeds ? bdoShare(SPECIAL_NEEDS, p.load) : 0;
  const bdoBonuses = classTeacher + notebook + cabinet + specialNeeds;
  const gross = oklad + category + updated + conditions + bdoBonuses;

  // Зарплата за ставку вместе с доплатами в процентах от оклада — основа для цены часа
  const fullRate = baseOklad + [rate, updatedRate, conditionsRate].reduce((sum, share) => sum + Math.round(baseOklad * share), 0);
  const norm = NORM[p.position];
  return {
    grid, tier, coeff, norm, categoryRate: rate,
    cityOklad, baseOklad, oklad,
    category, updated, conditions, classTeacher, notebook, cabinet, specialNeeds, bdoBonuses,
    gross, ...deductions(gross),
    fullRate,
    /** Сколько месячной зарплаты даёт один час недельной нагрузки; 0 — у должности нет нормы часов */
    weeklyHour: norm ? Math.round(fullRate / norm) : 0,
    /** Один урок или час при замене до двух месяцев */
    lesson: norm ? Math.round(fullRate / monthHours(norm)) : 0,
  };
}
