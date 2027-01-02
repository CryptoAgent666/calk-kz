/**
 * Минимальный взнос при частичном досрочном погашении: закон его не устанавливает, банки — сами.
 * Здесь только то, что написано на страницах самих банков; проверять раз в полгода.
 * Halyk (сайт отвечает программам 403) и Home Credit (минимум с 29.12.2026 — пока только в прессе) —
 * в тексте под списком, без сумм.
 */
export const EARLY_BANKS_CHECKED = { ru: '2 января 2027 года', kk: '2027 жылғы 2 қаңтарда' };

interface Localized { ru: string; kk: string }

export interface EarlyBank {
  id: string;
  name: string;
  /** Минимум в ежемесячных платежах или в тенге */
  min: { payments: number } | { tenge: number };
  note: Localized;
  source: { title: Localized; url: Localized };
}

const same = (url: string): Localized => ({ ru: url, kk: url });

export const EARLY_BANKS: EarlyBank[] = [
  {
    id: 'kaspi',
    name: 'Kaspi Bank',
    min: { payments: 1 },
    note: {
      ru: 'В приложении: «Мой Банк» → кредит → «Частичное досрочное погашение». Там же выбирают, что уменьшить: срок или платёж. Ближайший платёж не переносится, вернуть внесённое нельзя.',
      kk: 'Қосымшада: «Жеке Банк» → кредит → «Мерзімінен бұрын жартылай өтеу». Сол жерде нені азайту керегін таңдайсыз: мерзімді ме, төлемді ме. Келесі төлемнің күні өзгермейді, енгізілген ақша қайтарылмайды.',
    },
    source: {
      title: { ru: 'Kaspi Гид', kk: 'Kaspi Гид' },
      url: {
        ru: 'https://guide.kaspi.kz/client/ru/cash_credit/debt/early_payment/q256',
        kk: 'https://guide.kaspi.kz/client/kz/cash_credit/debt/early_payment/q256',
      },
    },
  },
  {
    id: 'freedom',
    name: 'Freedom Bank',
    min: { payments: 2 },
    note: {
      ru: 'Взнос за счёт страховой выплаты принимают без минимума.',
      kk: 'Сақтандыру төлемі есебінен енгізілетін сомаға ең аз шек қойылмаған.',
    },
    source: {
      title: { ru: 'Справка Freedom Bank', kk: 'Freedom Bank анықтамасы' },
      url: same('https://support.bankffin.kz/ru/fiz-litsam/kredity/mozhno-li-pogasit-zaem-dosrochno'),
    },
  },
  {
    id: 'otbasy',
    name: 'Отбасы банк',
    min: { tenge: 50000 },
    note: {
      ru: 'Для взноса из пенсионных накоплений минимума нет. Онлайн банк уменьшает платёж, а чтобы сократить срок, просит прийти в отделение.',
      kk: 'Зейнетақы жинағынан енгізілетін сомаға ең аз шек жоқ. Онлайн өтегенде банк төлемді азайтады, ал мерзімді қысқарту үшін бөлімшеге келуді сұрайды.',
    },
    source: {
      title: { ru: 'Отбасы банк: вопросы и ответы', kk: 'Отбасы банк: сұрақтар мен жауаптар' },
      url: same('https://hcsbk.kz/ru/faq/3873/'),
    },
  },
];
