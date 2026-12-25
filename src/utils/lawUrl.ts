/**
 * Ссылка на закон в «Әділет» на языке страницы: на казахских страницах /rus/ → /kaz/.
 * В данных источник хранится один раз, русским адресом; язык подставляется при выводе
 * (FAQSection, «Изменения 2027»). Разборы собирают адрес сами — PageGuide.lawUrl.
 */

// Казахского текста в «Әділет» нет (проверено 25.12.2026 на old.adilet: /kaz/ → 404).
const RU_ONLY = new Set(['H17EV000107']);

export function localizeLawUrl(url: string, lang: string): string {
  if (lang !== 'kk') return url;
  return url.replace(
    /^(https:\/\/(?:old\.|www\.)?adilet\.zan\.kz)\/rus\/docs\/([A-Z0-9_]+)/,
    (full, host: string, doc: string) => (RU_ONLY.has(doc) ? full : `${host}/kaz/docs/${doc}`)
  );
}
