/**
 * Общие инструменты без казахстанской специфики: на сайте и в приложении остаются,
 * но закрыты от индекса (`noindex, follow`) и не попадают в sitemap.
 *
 * Решение 10.12.2026 по итогам разбора трафика: вместе 56 кликов из Google за 90 дней
 * (больше всех qr-code-generator — 25), конкурируют с мировыми сайтами и размывают
 * тематику сайта. Казахстанские страницы с малым трафиком (bankruptcy, kdif-guarantee,
 * property-division, statute-limitations) не закрываем.
 *
 * Формат строки `  'id',` читает scripts/generate-sitemap.mjs — по одному id в строке.
 */
export const NOINDEX_CALCULATORS = new Set<string>([
  'password-generator',
  'qr-code-generator',
  'unit-converter',
  'tire-size',
  'tip-split',
  'time-to-words',
  'bad-habits-cost',
  'break-even',
  'cash-flow-gap',
  'franchise-payback',
  'business-roi',
  'vehicle-tco',
  'cashback',
]);
