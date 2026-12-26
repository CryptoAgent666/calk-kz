/** Поле ввода с потолком: атрибут max у input при наборе ничего не ограничивает, а срок в
 *  миллиарды месяцев вешал страницу на построении графика и давал «NaN undefined NaN» в датах. */
export const clampInput = (value: string, max: number): string => (Number(value) > max ? String(max) : value);
