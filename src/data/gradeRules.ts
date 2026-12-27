/**
 * Школьные оценки в Казахстане — общие правила для калькулятора (QuarterGradeCalculator) и разбора
 * (data/guides/quarter-grade.ts). Модуль без импортов.
 *
 * Типовые правила текущего контроля успеваемости, приказ МОН РК от 18.03.2008 № 125 (V080005191_), редакция приказов
 * № 257-НҚ от 16.09.2026 (V2600039896) и № 263-НҚ от 17.09.2026, действует с 01.09.2026. Прочитан 28.12.2026
 * на old.adilet.zan.kz:
 *   п. 28 — 5–11 (12) классы: ФО 25%, СОР 25%, СОЧ 50%; предмет 1 час в неделю — полугодие по ФО и СОР (доли не названы,
 *     берём поровну: в четверти у ФО и СОР они одинаковые);
 *   п. 2-14 — 2–4 классы: Q = F/2 + P/2, F = сумма баллов ÷ (10 × уроки), P = сумма баллов ÷ (работы × максимум);
 *     формулы в приказе — картинки (/files/1654/85/0.jpg, 1.jpg, 2.jpg);
 *   п. 2-9 — максимум промежуточной работы 12, 14 и 16 баллов; п. 9 — максимум СОР от 7 до 20 баллов;
 *   приложение 1 — шкала; п. 30 и 2-19 — годовая: среднее четвертных с округлением; п. 78 — экзамен 30%, четвертные 70%.
 *
 * Приказ молчит о двух вещах: как складывать несколько СОР и как округлять проценты. Берём сумму баллов ÷ сумму
 * максимумов (так в формуле для 2–4 классов, в Руководстве по критериальному оцениванию 2017 года, разд. 6.1, и в
 * Правилах оценивания НИШ от 28.08.2025), итог округляем до целого процента (там же).
 *
 * Обновлять: министерство обещало пересмотреть оценивание в 5–9 классах в 2027 году, в 10–11 — в 2028-м.
 */
export type Mark = 2 | 3 | 4 | 5;
export interface Work {
  score: number;
  max: number;
}

/** С какого процента ставят оценку */
export const MARK_FROM: Record<Mark, number> = { 5: 85, 4: 65, 3: 40, 2: 0 };
export const MARKS: Mark[] = [5, 4, 3, 2];
/** Доли в четвертной оценке, % */
export const WEIGHTS = { fo: 25, sor: 25, soch: 50 };
export const FO_MAX = 10;
export const SOR_RANGE = { min: 7, max: 20 };
/** Максимум баллов за промежуточную работу во 2, 3 и 4 классах */
export const PRIMARY_MAX: Record<2 | 3 | 4, number> = { 2: 12, 3: 14, 4: 16 };
/** Доля экзамена в итоговой оценке 9 и 11 классов, % */
export const EXAM_SHARE = 30;

/** Хвосты вида 84.49999999 не должны менять оценку */
const clean = (value: number) => Math.round(value * 1e9) / 1e9;
/** Половина — вверх */
export const roundHalfUp = (value: number) => Math.floor(clean(value) + 0.5);

/** Процент по нескольким работам: сумма баллов ÷ сумма максимумов */
export const percentOf = (works: Work[]) =>
  clean((works.reduce((sum, w) => sum + w.score, 0) / works.reduce((sum, w) => sum + w.max, 0)) * 100);

export const markOf = (percent: number): Mark => MARKS.find((mark) => percent >= MARK_FROM[mark]) ?? 2;

export const quarterPercent = (fo: number, sor: number, soch: number) =>
  clean((fo * WEIGHTS.fo + sor * WEIGHTS.sor + soch * WEIGHTS.soch) / 100);
export const halves = (a: number, b: number) => clean((a + b) / 2);

/** Сколько процентов нужно на СОЧ для оценки, без округления итога; может выйти меньше 0 или больше 100 */
export const sochPercentFor = (mark: Mark, fo: number, sor: number) =>
  clean(((MARK_FROM[mark] - (fo * WEIGHTS.fo + sor * WEIGHTS.sor) / 100) * 100) / WEIGHTS.soch);
/** Наименьший целый балл за СОЧ, с которым выходит оценка; null — уже не выйдет.
 *  rounding: итог округляют до целого процента (84,5 → 85), как считает калькулятор */
export const sochPointsFor = (mark: Mark, fo: number, sor: number, max: number, rounding = true) => {
  const spare = rounding ? 50 / WEIGHTS.soch : 0;
  const points = Math.max(0, Math.ceil(clean(((sochPercentFor(mark, fo, sor) - spare) * max) / 100)));
  return points > max ? null : points;
};
/** Наименьший целый балл работы, с которого её процент (округлённый до целого) дотягивает до оценки */
export const pointsFor = (mark: Mark, max: number) => Math.ceil(clean(((MARK_FROM[mark] - 0.5) * max) / 100));

export const average = (values: number[]) => clean(values.reduce((sum, v) => sum + v, 0) / values.length);
/** Итоговая в 9 и 11 классах, до округления */
export const withExam = (year: number, exam: number) => clean((exam * EXAM_SHARE + year * (100 - EXAM_SHARE)) / 100);
