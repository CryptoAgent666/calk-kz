import { PM } from './budgetConstants';
import { BRIEFING_PM, INCOME_PM } from '../utils/familyLevel';

/**
 * Суммы для текстов об уровнях благополучия семьи (FAQ, быстрый ответ, описание страницы): прожиточный минимум × 1…7.
 * Подключены в i18n/config.ts как defaultVariables — FAQ-разметка (structuredData.ts) переменных не передаёт.
 */
const NBSP = String.fromCharCode(160);
const n = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);

export const familyLevelVars = {
  fwPm: n(PM),
  fwA: n(INCOME_PM.a * PM),
  fwB: n(INCOME_PM.b * PM),
  fwC: n(INCOME_PM.c * PM),
  fwD: n(INCOME_PM.d * PM),
  fwOldPm: n(BRIEFING_PM),
  fwOldA: n(INCOME_PM.a * BRIEFING_PM),
  fwOldB: n(INCOME_PM.b * BRIEFING_PM),
  /** Семья из четырёх человек: доход в месяц, с которого начинаются признаки B и A */
  fwB4: n(4 * INCOME_PM.b * PM),
  fwA4: n(4 * INCOME_PM.a * PM),
};
