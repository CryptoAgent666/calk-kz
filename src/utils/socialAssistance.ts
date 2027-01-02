import { MRP } from '../data/budgetConstants';

/**
 * Адресная социальная помощь (АСП). Прочитано 02.01.2027.
 *
 * — право: среднедушевой доход за квартал перед обращением не выше черты бедности региона (Социальный кодекс, ст. 120 п. 1);
 * — размер: (черта − доход на человека) на каждого члена семьи (ст. 126 п. 1; постановление № 931, п. 3);
 * — доплата 1,5 МРП на каждого ребёнка от 1 года до 6 лет включительно (ст. 126 п. 2);
 * — с 01.01.2027 в помощи откажут, если траты со счетов, новые займы или вклад больше пределов (№ 931, п. 11 пп. 6–8).
 */
export const CHILD_BONUS_MRP = 1.5;
export const CHILD_BONUS = CHILD_BONUS_MRP * MRP;
/** Расчётный период — квартал */
export const QUARTER_MONTHS = 3;
/** пп. 7: займы за квартал выше 2 ПМ на человека в месяц */
export const LOAN_PM = 2;
/** пп. 8: вклад больше 200 МРП на семью */
export const DEPOSIT_MRP = 200;
export const DEPOSIT_LIMIT = DEPOSIT_MRP * MRP;

export const BANK_CHECKS = ['deposit', 'loans', 'spending'] as const;
export type BankCheck = (typeof BANK_CHECKS)[number];

export interface AspInput {
  /** Черта бедности на человека в месяц */
  line: number;
  /** Прожиточный минимум за квартал перед обращением — для предела новых займов */
  pm: number;
  members: number;
  /** Дети от 1 до 6 лет включительно */
  children: number;
  /** Доход всей семьи за квартал */
  quarterIncome: number;
  /** Вклады на семью, займы и траты за квартал */
  bank?: Partial<Record<BankCheck, number>>;
}

export function socialAssistance({ line, pm, members, children, quarterIncome, bank = {} }: AspInput) {
  const monthIncome = quarterIncome / QUARTER_MONTHS;
  const perCapita = monthIncome / members;
  const incomeLimit = line * members;
  const eligible = quarterIncome <= incomeLimit * QUARTER_MONTHS;
  const base = eligible ? incomeLimit - monthIncome : 0;
  const bonus = eligible ? children * CHILD_BONUS : 0;
  const limits: Record<BankCheck, number> = {
    deposit: DEPOSIT_LIMIT,
    loans: LOAN_PM * pm * members * QUARTER_MONTHS,
    spending: incomeLimit * QUARTER_MONTHS,
  };
  return {
    monthIncome, perCapita, incomeLimit, eligible, base, bonus, limits,
    shortfall: base / members,
    total: base + bonus,
    exceeded: BANK_CHECKS.filter((key) => (bank[key] ?? 0) > limits[key]),
  };
}
