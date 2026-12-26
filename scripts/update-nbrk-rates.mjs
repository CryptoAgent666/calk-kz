#!/usr/bin/env node
// Запасные курсы НБРК в src/data/nbrkCurrencies.ts (между метками rates:begin/end) — на сегодня.
// Они стоят в готовом HTML, пока браузер не загрузил курс дня, и видны, если НБРК недоступен.
// Запускать перед сборкой, когда дата в файле старше недели-двух: node scripts/update-nbrk-rates.mjs
import fs from 'node:fs';

const FILE = new URL('../src/data/nbrkCurrencies.ts', import.meta.url);
const res = await fetch(`https://calk.kz/api/nbrk-rates.php?cb=${Date.now()}`, { signal: AbortSignal.timeout(20_000) });
if (!res.ok) throw new Error(`прокси курсов ответил ${res.status}`);
const { date, rates, nominals = {}, changes = {} } = await res.json();
const src = fs.readFileSync(FILE, 'utf8');
const codes = [...src.matchAll(/^ {2}\{ code: '([A-Z]{3})'/gm)].map((m) => m[1]).filter((c) => c !== 'KZT');
const missing = codes.filter((c) => !(rates[c] > 0));
const extra = Object.keys(rates).filter((c) => !codes.includes(c));
if (missing.length) throw new Error(`нет курса: ${missing.join(', ')}`);
if (extra.length) console.warn(`⚠ в ответе НБРК новые валюты, добавьте в CURRENCIES: ${extra.join(', ')}`);
const old = /FALLBACK_RATES_DATE = '([\d-]+)'/.exec(src)[1];
if (date < old) throw new Error(`курс на ${date} старше файла (${old})`);
const round = (x) => Number(x.toFixed(2));
const block = [
  '// rates:begin',
  `export const FALLBACK_RATES_DATE = '${date}';`,
  'export const FALLBACK_RATES: Record<string, RateRow> = {',
  ...codes.map((c) => `  ${c}: [${round(rates[c] * (nominals[c] ?? 1))}, ${nominals[c] ?? 1}, ${round(changes[c] ?? 0)}],`),
  '};',
  '// rates:end',
].join('\n');
const next = src.replace(/\/\/ rates:begin[\s\S]*?\/\/ rates:end/, () => block);
fs.writeFileSync(FILE, next);
console.log(`${old} → ${date}: ${codes.length} валют, USD ${round(rates.USD)}, EUR ${round(rates.EUR)}, RUB ${round(rates.RUB)}`);
