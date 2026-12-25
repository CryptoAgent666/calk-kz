#!/usr/bin/env node
/**
 * Обновляет src/data/fuelPrices.ts — розничные цены топлива по городам и сетям АЗС (oilclub.kz/prices_azs).
 * Все тексты, подписи и примеры берут цены из этого файла, поэтому после запуска править больше ничего не нужно.
 *
 *   node scripts/update-fuel-prices.mjs              скачать и записать
 *   node scripts/update-fuel-prices.mjs --dry        только показать изменения
 *   node scripts/update-fuel-prices.mjs --html f     разобрать сохранённую страницу
 *
 * Останавливается без записи, если городов меньше 10, нет Астаны или Алматы, цена вне 40–900 ₸
 * или медиана уехала больше чем на 25% (проверить глазами и повторить с --force).
 */
import fs from 'node:fs';

const URL_AZS = 'https://oilclub.kz/prices_azs';
const OUT = new URL('../src/data/fuelPrices.ts', import.meta.url);
const args = process.argv.slice(2);
const FUELS = { 'АИ-92': 'ai92', 'АИ-95': 'ai95', 'АИ-98': 'ai98', 'ДТ': 'dt', 'Газ (LPG)': 'lpg' };
const CITIES = {
  'Астана': ['astana', 'Астана'], 'Алматы': ['almaty', 'Алматы'], 'Шымкент': ['shymkent', 'Шымкент'],
  'Караганда': ['karaganda', 'Қарағанды'], 'Актобе': ['aktobe', 'Ақтөбе'], 'Павлодар': ['pavlodar', 'Павлодар'],
  'Усть-Каменогорск': ['oskemen', 'Өскемен'], 'Атырау': ['atyrau', 'Атырау'], 'Костанай': ['kostanay', 'Қостанай'],
  'Уральск': ['oral', 'Орал'], 'Кызылорда': ['kyzylorda', 'Қызылорда'], 'Актау': ['aktau', 'Ақтау'],
  'Петропавловск': ['petropavl', 'Петропавл'],
};
const RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const KK = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];

const fail = (msg) => { console.error(`✗ ${msg} — файл не изменён`); process.exit(1); };
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const cells = (row) => [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((m) => text(m[1]));
const range = (list) => {
  const s = [...list].sort((a, b) => a - b);
  const mid = s.length / 2;
  return [s[0], Math.round(s.length % 2 ? s[Math.floor(mid)] : (s[mid - 1] + s[mid]) / 2), s[s.length - 1]];
};

const htmlArg = args.indexOf('--html');
const html = htmlArg >= 0 ? fs.readFileSync(args[htmlArg + 1], 'utf8')
  : await fetch(URL_AZS, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30000) })
    .then((r) => (r.ok ? r.text() : fail(`${URL_AZS}: HTTP ${r.status}`)), (e) => fail(e.message));

const raw = {}; // город → топливо → цены всех сетей
const cities = [];
for (const part of html.split('data-retail-city="').slice(1)) {
  const name = part.slice(0, part.indexOf('"'));
  const date = part.match(/<time datetime="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const table = part.match(/<table[\s\S]*?<\/table>/)?.[0];
  if (!CITIES[name]) { console.warn(`· новый город «${name}» пропущен: добавьте его в CITIES`); continue; }
  if (!date || !table) fail(`${name}: нет даты или таблицы`);
  const [head, ...rows] = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => cells(m[1]));
  raw[name] = {};
  for (const row of rows) {
    head.forEach((title, i) => {
      const price = Number(row[i]?.match(/^(\d+(?:[.,]\d+)?) ₸\/л$/)?.[1]?.replace(',', '.'));
      if (!FUELS[title] || !price) return;
      if (price < 40 || price > 900) fail(`${name}, ${title}: ${price} ₸`);
      (raw[name][FUELS[title]] ??= []).push(price);
    });
  }
  const [id, kk] = CITIES[name];
  cities.push({ id, ru: name, kk, date, prices: Object.fromEntries(Object.entries(raw[name]).map(([f, l]) => [f, range(l)])) });
}
if (cities.length < 10) fail(`городов всего ${cities.length}`);
if (!raw['Астана']?.ai92 || !raw['Алматы']?.ai92) fail('нет Астаны или Алматы');
const order = Object.values(CITIES).map(([id]) => id);
cities.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
const main = Object.fromEntries(Object.values(FUELS).map((f) => {
  const list = [...(raw['Астана'][f] ?? []), ...(raw['Алматы'][f] ?? [])];
  return list.length ? [f, range(list)] : fail(`нет цен ${f} в Астане и Алматы`);
}));

const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
for (const [f, [, mid]] of Object.entries(main)) {
  const was = Number(old.match(/FUEL_MAIN[\s\S]*$/)?.[0].match(new RegExp(`${f}: \\[\\d+, (\\d+)`))?.[1]);
  console.log(`${f}: ${was || '—'} → ${mid} ₸/л`);
  if (was && Math.abs(mid / was - 1) > 0.25 && !args.includes('--force')) fail(`${f}: скачок больше 25%`);
}
const mainDate = cities.filter((c) => c.id === 'astana' || c.id === 'almaty').map((c) => c.date).sort()[0];
const [y, m, d] = mainDate.split('-').map(Number);
const days = cities.map((c) => c.date).sort();
const [y1, m1, d1] = days[0].split('-').map(Number);
const [y2, m2, d2] = days[days.length - 1].split('-').map(Number);
const period = y1 === y2 && m1 === m2
  ? { ru: `${d1 === d2 ? d1 : `${d1}–${d2}`} ${RU[m2 - 1]} ${y2} года`, kk: `${y2} жылғы ${d1 === d2 ? d1 : `${d1}–${d2}`} ${KK[m2 - 1]}` }
  : { ru: `${d1} ${RU[m1 - 1]} – ${d2} ${RU[m2 - 1]} ${y2} года`, kk: `${y2} жылғы ${d1} ${KK[m1 - 1]} – ${d2} ${KK[m2 - 1]}` };
const fmt = (p) => `{ ${Object.values(FUELS).filter((f) => p[f]).map((f) => `${f}: [${p[f].join(', ')}]`).join(', ')} }`;
const out = `// СГЕНЕРИРОВАНО scripts/update-fuel-prices.mjs из ${URL_AZS} — руками не править.
// Обновить: node scripts/update-fuel-prices.mjs, затем сборка и выкладка.

export type FuelId = ${Object.values(FUELS).map((f) => `'${f}'`).join(' | ')};
/** [минимум, медиана, максимум] по сетям АЗС, ₸ за литр */
export type FuelRange = [number, number, number];
export interface FuelCity { id: string; ru: string; kk: string; date: string; prices: Partial<Record<FuelId, FuelRange>> }

/** Дата цен в Астане и Алматы */
export const FUEL_DATE = '${mainDate}';
export const FUEL_DATE_TEXT = { ru: '${d} ${RU[m - 1]} ${y} года', kk: '${y} жылғы ${d} ${KK[m - 1]}' };
/** За какие дни собраны цены по всем городам */
export const FUEL_PERIOD_TEXT = { ru: '${period.ru}', kk: '${period.kk}' };

export const FUEL_CITIES: FuelCity[] = [
${cities.map((c) => `  { id: '${c.id}', ru: '${c.ru}', kk: '${c.kk}', date: '${c.date}', prices: ${fmt(c.prices)} },`).join('\n')}
];

/** Все сети Астаны и Алматы вместе — значения по умолчанию */
export const FUEL_MAIN: Record<FuelId, FuelRange> = ${fmt(main)};
`;
if (args.includes('--dry')) console.log(out);
else { fs.writeFileSync(OUT, out); console.log(`✓ ${cities.length} городов, Астана и Алматы на ${mainDate}`); }
