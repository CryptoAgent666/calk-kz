/**
 * Ad intents — ссылки и чипы Google в тексте страницы («Сгенерировано Gemini»). На телефоне их окно
 * закрывает поля и ответ калькулятора, поэтому с 27.12.2026 идёт проба: на шести страницах форма и
 * ответ закрыты от вставок, тексты и таблицы — нет.
 *
 * Страницы пробы: customs-clearance, teacher-salary, sick-leave, vehicle-tax, gpa, roman-numerals.
 * sick-leave с 02.01.2027 в итог не входит: страницу переделали посреди пробы, класс на ней оставлен.
 * Для сравнения без изменений: gas, pension, alimony, unemployment. insurance-premium из сравнения исключена:
 * её тоже переделали 02.01.2027.
 * Отменить пробу — поставить здесь пустую строку.
 *
 * Класс из справки AdSense: support.google.com/adsense/answer/13844047. На объявления Auto ads
 * (In-page, Anchor, Vignette) он не действует — проверено на живом сайте.
 */
export const NO_AD_INTENTS = 'google-anno-skip';

/**
 * Блок страницы с этим местом: самый внешний предок, в котором ещё нет заголовка h1.
 * Форма и ответ калькулятора — один такой блок, разбор и вопросы — отдельные.
 */
function pageBlock(el: Element): Element {
  let block = el;
  while (block.parentElement && !block.parentElement.querySelector('h1')) block = block.parentElement;
  return block;
}

/**
 * Нажатия на вставки — события GA4 ad_intent_form (блок с полями и ответом) и ad_intent_text (остальное).
 * Место — в имени события: параметры в GA4 без регистрации не видны. Страница — в pagePath.
 */
export function trackAdIntents(): void {
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target.closest('a.google-anno, .google-anno-sc') : null;
    if (!target) return;
    const inForm = pageBlock(target).querySelector('input, select, textarea') !== null;
    try {
      window.gtag?.('event', inForm ? 'ad_intent_form' : 'ad_intent_text');
    } catch {
      /* аналитика не должна мешать странице */
    }
  }, true);
}
