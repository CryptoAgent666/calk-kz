/**
 * «Пример на цифрах» и «Нормативная база» для главных страниц (блок PageGuide).
 *
 * Гайд — чистая функция (lang, fmt) → контент: без Date/random/Intl с kk-KZ, чтобы
 * пререндер и первый клиентский рендер совпадали (правила гидратации). Числа гайд
 * считает сам из своих констант (МРП, МЗП, ставки) — при переходе года меняются
 * только константы в начале файла гайда.
 *
 * Файлы гайдов не импортируют ничего, кроме типов: их можно прогнать в node
 * (node --experimental-strip-types) для сверки с калькулятором.
 */

export type GuideLang = 'ru' | 'kk';

export interface GuideFormat {
  /** «108 125 ₸» — целые тенге, неразрывный пробел между разрядами */
  money: (n: number) => string;
  /** «19 433,20» — число с заданным количеством знаков после запятой (по умолчанию 0) */
  num: (n: number, digits?: number) => string;
}

export interface GuideStep {
  /** Что считаем: «Средний дневной заработок» */
  title: string;
  /** Как считаем, с числами: «4 800 000 ÷ 247 рабочих дней» */
  calc: string;
  /** Итог шага: «19 433,20 ₸» */
  value: string;
  /** Короткая ссылка на норму: «ТК РК, ст. 133 п. 4-1» */
  law?: string;
}

export interface GuideLaw {
  /** Название акта: «Трудовой кодекс РК» */
  act: string;
  /** Статья/пункт: «ст. 133 п. 4-1» */
  article: string;
  /** Что норма устанавливает, одним предложением */
  what: string;
  /** Номер документа в ИПС «Әділет» (K1500000414) — ссылка строится на язык страницы */
  doc?: string;
  /** Явная ссылка, если документа нет в «Әділет» */
  url?: string;
}

export interface GuideTable {
  /** Заголовок H2, лучше вопросом */
  heading: string;
  intro?: string;
  columns: string[];
  rows: string[][];
  note?: string;
  /** Текстовая таблица: ячейки переносятся и выравниваются влево (по умолчанию — числа справа без переноса) */
  text?: boolean;
}

export interface PageGuideContent {
  /** Заголовок H2 разбора, вопросом: «Как рассчитать больничный: пример на цифрах 2026 года» */
  heading: string;
  /** Условие примера */
  intro: string;
  steps: GuideStep[];
  result: { label: string; value: string };
  /** Пояснение после итога (что изменится при других условиях) */
  note?: string;
  tables?: GuideTable[];
  /** Заголовок H2 нормативной базы; по умолчанию — общий */
  lawHeading?: string;
  laws: GuideLaw[];
}

export type PageGuide = (lang: GuideLang, f: GuideFormat) => PageGuideContent;
