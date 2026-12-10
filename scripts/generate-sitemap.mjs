import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'https://calk.kz';
const TODAY = new Date().toISOString().split('T')[0];
// Дата содержимого страниц «N МРП в тенге» (как LastUpdated у калькуляторов) — менять при правке фактов/МРП.
const MRP_LASTMOD = '2027-01-01'; // rollover-2027: страницы показывают 2027 год текущим

function loadCalculatorCategories() {
  const dataPath = path.join(__dirname, '..', 'src', 'data', 'calculators.ts');
  const source = fs.readFileSync(dataPath, 'utf-8');
  const categories = [];
  let currentCategory = null;

  for (const line of source.split('\n')) {
    const match = line.match(/^\s*id:\s*'([^']+)'/);
    if (!match) continue;

    const indent = line.match(/^(\s*)/)?.[1]?.length ?? 0;
    if (indent === 4) {
      currentCategory = { id: match[1], calculators: [] };
      categories.push(currentCategory);
      continue;
    }

    if (indent === 8 && currentCategory) {
      currentCategory.calculators.push({ id: match[1] });
    }
  }

  return categories;
}

// lastmod калькулятора — дата из LastUpdated.tsx (та же, что видна на странице), а не дата сборки:
// одинаковый «сегодня» у всех 300 адресов поисковик перестаёт учитывать.
function loadLastUpdated() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'ui', 'LastUpdated.tsx'), 'utf-8');
  const map = {};
  for (const m of src.matchAll(/^\s*'([a-z0-9-]+)':\s*'(\d{4}-\d{2}-\d{2})'/gm)) map[m[1]] = m[2];
  return map;
}

// Страницы «N МРП в тенге»: суммы из src/data/mrpAmounts.ts (строки вида `  { n: 200, facts: [`).
function loadMrpSlugs() {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'mrpAmounts.ts'), 'utf-8');
  return [...source.matchAll(/^ {2}\{ n: ([\d.]+), facts: \[/gm)].map((m) => m[1].replace('.', '-'));
}

// Калькуляторы вне индекса (noindex, follow) — в sitemap не включаем. Список: src/data/noindexCalculators.ts.
function loadNoindexCalculators() {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'noindexCalculators.ts'), 'utf-8');
  return new Set([...source.matchAll(/^ {2}'([a-z0-9-]+)',$/gm)].map((m) => m[1]));
}

function urlEntry(loc, { changefreq = 'weekly', priority = '0.5', lastmod = TODAY } = {}) {
  const ruUrl = loc;
  // For __kk pages, the kk URL is the loc itself; for ru pages, derive kk URL
  const isKk = loc.includes('/__kk/');
  const kkUrl = isKk ? loc : loc.replace(BASE_URL, `${BASE_URL}/__kk`);
  const ruUrlClean = isKk ? loc.replace('/__kk', '') : loc;

  return `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
    <xhtml:link rel="alternate" hreflang="ru" href="${ruUrlClean}" />
    <xhtml:link rel="alternate" hreflang="kk" href="${kkUrl}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${ruUrlClean}" />
  </url>`;
}

function generateSitemap() {
  const categories = loadCalculatorCategories();
  const entries = [];

  // Homepage — both languages
  entries.push(urlEntry(`${BASE_URL}/`, { changefreq: 'daily', priority: '1.0' }));
  entries.push(urlEntry(`${BASE_URL}/__kk/`, { changefreq: 'daily', priority: '1.0' }));

  // Categories
  for (const cat of categories) {
    entries.push(urlEntry(`${BASE_URL}/category/${cat.id}/`, { changefreq: 'weekly', priority: '0.9' }));
    entries.push(urlEntry(`${BASE_URL}/__kk/category/${cat.id}/`, { changefreq: 'weekly', priority: '0.9' }));
  }

  // Calculators (deduplicate — some calculators appear in multiple categories)
  const lastUpdated = loadLastUpdated();
  const seenCalcIds = new Set();
  const noindex = loadNoindexCalculators();
  for (const cat of categories) {
    for (const calc of cat.calculators) {
      if (seenCalcIds.has(calc.id)) continue;
      seenCalcIds.add(calc.id);
      if (noindex.has(calc.id)) continue;
      const lastmod = lastUpdated[calc.id] && lastUpdated[calc.id] <= TODAY ? lastUpdated[calc.id] : TODAY;
      entries.push(urlEntry(`${BASE_URL}/calculator/${calc.id}/`, { changefreq: 'monthly', priority: '0.8', lastmod }));
      entries.push(urlEntry(`${BASE_URL}/__kk/calculator/${calc.id}/`, { changefreq: 'monthly', priority: '0.8', lastmod }));
    }
  }

  // «N МРП в тенге»
  for (const slug of loadMrpSlugs()) {
    entries.push(urlEntry(`${BASE_URL}/mrp/${slug}/`, { changefreq: 'monthly', priority: '0.6', lastmod: MRP_LASTMOD }));
    entries.push(urlEntry(`${BASE_URL}/__kk/mrp/${slug}/`, { changefreq: 'monthly', priority: '0.6', lastmod: MRP_LASTMOD }));
  }

  // Legal pages
  const legalPages = ['about', 'contact', 'privacy', 'terms', 'disclaimer'];
  for (const page of legalPages) {
    entries.push(urlEntry(`${BASE_URL}/legal/${page}/`, { changefreq: 'monthly', priority: '0.3' }));
    entries.push(urlEntry(`${BASE_URL}/__kk/legal/${page}/`, { changefreq: 'monthly', priority: '0.3' }));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;

  const outputPath = path.join(__dirname, '..', 'public', 'sitemap.xml');
  fs.writeFileSync(outputPath, xml);

  const urlCount = entries.length;
  console.log(`Sitemap generated: ${urlCount} URLs (${urlCount / 2} ru + ${urlCount / 2} kk)`);
  console.log(`Saved to: ${outputPath}`);
}

generateSitemap();
