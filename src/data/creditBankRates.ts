/**
 * Ставки беззалоговых кредитов физлицам — только с сайтов самих банков; проверять раз в полгода.
 * Kaspi: guide.kaspi.kz/client/ru/cash_credit/conditions (указывает только ГЭСВ); Forte: bank.forte.kz/credits;
 * Halyk: halykbank.kz отвечает программам 403, ставки сняты в браузере 26.10.2026.
 */
interface Localized { ru: string; kk: string }

export interface CreditBank {
  id: string;
  name: string;
  /** Номинальная ставка, % годовых: от и до. Нет — банк публикует только ГЭСВ */
  rate?: [number, number];
  /** ГЭСВ, % */
  gesv: [number] | [number, number];
  checked: Localized;
  url?: Localized;
}

const NOW: Localized = { ru: '2 января 2027 года', kk: '2027 жылғы 2 қаңтарда' };

export const CREDIT_BANKS: CreditBank[] = [
  {
    id: 'kaspi',
    name: 'Kaspi Bank',
    gesv: [46],
    checked: NOW,
    url: { ru: 'https://guide.kaspi.kz/client/ru/cash_credit/conditions', kk: 'https://guide.kaspi.kz/client/kz/cash_credit/conditions' },
  },
  { id: 'halyk', name: 'Halyk Bank', rate: [17.5, 33], gesv: [28.7, 45.89], checked: { ru: '26 октября 2026 года', kk: '2026 жылғы 26 қазанда' } },
  { id: 'forte', name: 'ForteBank', rate: [17, 37.9], gesv: [18.7, 46], checked: NOW, url: { ru: 'https://bank.forte.kz/credits', kk: 'https://bank.forte.kz/credits' } },
];

/** Номинальная ставка, которая без комиссий даёт такую ГЭСВ при ежемесячных платежах. */
export const nominalFromGesv = (gesv: number) => ((1 + gesv / 100) ** (1 / 12) - 1) * 1200;
