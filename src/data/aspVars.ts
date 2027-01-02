import { HIGHEST_REGION, KZ_AVERAGE, LOWEST_REGION, povertyFloor, regionById } from './povertyLines';
import { CHILD_BONUS, DEPOSIT_LIMIT, socialAssistance } from '../utils/socialAssistance';

/**
 * Суммы АСП для текстов (FAQ, быстрый ответ, описание страницы): всё считается из data/povertyLines.ts.
 * Подключены в i18n/config.ts как defaultVariables — FAQ-разметка (structuredData.ts) переменных не передаёт.
 */
const NBSP = String.fromCharCode(160);
const n = (x: number, digits = 0) => {
  const [int, part] = x.toFixed(digits).split('.');
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + (part && +part ? `,${part}` : '');
};
const line = (id: string) => n(povertyFloor(regionById(id).pm));

/** Пример со страницы: 4 человека, один ребёнок 4 лет, 120 000 ₸ в месяц, средняя по стране черта */
const EXAMPLE = socialAssistance({
  line: povertyFloor(KZ_AVERAGE.pm), pm: KZ_AVERAGE.pm, members: 4, children: 1, quarterIncome: 360_000,
});

export const aspVars = {
  aspLine: n(povertyFloor(KZ_AVERAGE.pm)),
  aspMin: n(povertyFloor(LOWEST_REGION.pm)),
  aspMinRu: LOWEST_REGION.ru,
  aspMinKk: LOWEST_REGION.kk,
  aspMax: n(povertyFloor(HIGHEST_REGION.pm)),
  aspMaxRu: HIGHEST_REGION.ru,
  aspMaxKk: HIGHEST_REGION.kk,
  aspAstana: line('astana'),
  aspAlmaty: line('almaty'),
  aspShymkent: line('shymkent'),
  aspExample: n(Math.round(EXAMPLE.total)),
  aspBonus: n(CHILD_BONUS, 1),
  aspDeposit: n(DEPOSIT_LIMIT),
};
