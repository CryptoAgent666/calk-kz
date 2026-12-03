#!/usr/bin/env node
// IndexNow после деплоя: отправляет в Яндекс (и общий api.indexnow.org — Bing, Naver, Seznam…)
// только те адреса из sitemap, у которых изменился текст страницы с прошлой успешной отправки.
//
// Сравнивается не HTML целиком (в каждой сборке меняются имена ассетов и версия бандла),
// а видимый текст пререндера + title + description + canonical. Состояние — .deploy/indexnow-hashes.json
// (вне git); обновляется только если Яндекс принял отправку, иначе следующий деплой повторит.
//
// Запуск: node scripts/indexnow-changed.mjs [--dry-run] [--all]
//   --dry-run — только показать, что изменилось; --all — отправить весь sitemap.
// Ключ: public/<KEY>.txt (отдаётся https://calk.kz/<KEY>.txt).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KEY = 'b315441a143949e98310379494d22332';
const HOST = 'calk.kz';
const ORIGIN = `https://${HOST}`;
const DIST = 'dist';
const STATE_DIR = '.deploy';
const STATE = join(STATE_DIR, 'indexnow-hashes.json');
const ENDPOINTS = ['https://yandex.com/indexnow', 'https://api.indexnow.org/indexnow'];
const BATCH = 10000;

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const all = args.has('--all');

const sitemapPath = join(DIST, 'sitemap.xml');
if (!existsSync(sitemapPath)) {
  console.error(`IndexNow: нет ${sitemapPath} — сначала сборка`);
  process.exit(1);
}
const urls = [...readFileSync(sitemapPath, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

const fileFor = (url) => {
  const path = new URL(url).pathname.replace(/^\/+|\/+$/g, '');
  return join(DIST, path, 'index.html');
};

const textHash = (html) => {
  const pick = (re) => (html.match(re) || [])[1] || '';
  const head = [
    pick(/<title[^>]*>([\s\S]*?)<\/title>/i),
    pick(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i),
    pick(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i),
  ].join('\n');
  const rootStart = html.indexOf('<div id="root"');
  const body = (rootStart >= 0 ? html.slice(rootStart) : html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // ссылки тоже содержимое: смена href без смены текста — изменение страницы
    .replace(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/gi, ' [$1] ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return createHash('sha256').update(head + '\n' + body).digest('hex').slice(0, 24);
};

const prev = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
const next = {};
const changed = [];
let missing = 0;
for (const url of urls) {
  const f = fileFor(url);
  if (!existsSync(f)) { missing++; continue; }
  const h = textHash(readFileSync(f, 'utf8'));
  next[url] = h;
  if (all || prev[url] !== h) changed.push(url);
}

console.log(`IndexNow: в sitemap ${urls.length}, изменилось ${changed.length}${Object.keys(prev).length ? '' : ' (первая отправка — состояния ещё нет)'}${missing ? `, без файла ${missing}` : ''}`);
if (changed.length && changed.length <= 40) changed.forEach((u) => console.log('  ' + u.replace(ORIGIN, '')));

if (dryRun) process.exit(0);
if (changed.length === 0) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(STATE, JSON.stringify(next, null, 0));
  process.exit(0);
}

let yandexOk = true;
for (let i = 0; i < changed.length; i += BATCH) {
  const urlList = changed.slice(i, i + BATCH);
  const body = JSON.stringify({ host: HOST, key: KEY, keyLocation: `${ORIGIN}/${KEY}.txt`, urlList });
  for (const ep of ENDPOINTS) {
    let status = 0;
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body,
        signal: AbortSignal.timeout(30000),
      });
      status = res.status;
    } catch (e) {
      status = 0;
    }
    const ok = status === 200 || status === 202;
    console.log(`  → ${new URL(ep).host}: ${ok ? 'принято' : 'ОШИБКА'} (HTTP ${status || 'нет ответа'}, ${urlList.length} адр.)`);
    if (ep.includes('yandex') && !ok) yandexOk = false;
  }
}

if (yandexOk) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(STATE, JSON.stringify(next, null, 0));
} else {
  console.log('IndexNow: Яндекс не принял — состояние не обновлено, следующий деплой отправит снова');
  process.exitCode = 2;
}
