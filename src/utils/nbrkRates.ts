import { Capacitor, CapacitorHttp } from '@capacitor/core';

/**
 * Официальные курсы НБРК через прокси на calk.kz (public/api/nbrk-rates.php):
 * сам RSS nationalbank.kz не отдаёт CORS-заголовков.
 *
 * Адрес абсолютный: в приложении webview живёт на hostname calk.kz, и fetch()
 * на свой же домен перехватывается локальным сервером бандла. Поэтому в нативе —
 * CapacitorHttp (мимо перехвата и CORS, как манифест OTA в liveUpdates.ts).
 */
const ENDPOINT = 'https://calk.kz/api/nbrk-rates.php';

export interface NbrkRates {
  /** Дата курса, YYYY-MM-DD */
  date: string;
  /** Тенге за 1 единицу валюты */
  rates: Record<string, number>;
  /** За сколько единиц НБРК публикует курс, если не за одну: UZS — 100, VND — 1000 */
  nominals: Record<string, number>;
  /** Изменение к предыдущему рабочему дню, тенге за номинал */
  changes: Record<string, number>;
}

/** Курс на дату: 'not-set' — НБРК ещё не установил курс на этот день. */
export type NbrkRatesOnDate = NbrkRates | 'not-set' | null;

function parse(data: unknown): NbrkRates | null {
  const d = (typeof data === 'string' ? JSON.parse(data) : data) as Partial<NbrkRates> | null;
  if (!d || typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) || !d.rates) return null;
  const numbers = (map: Record<string, unknown> | undefined, ok: (n: number) => boolean) =>
    Object.fromEntries(Object.entries(map ?? {}).filter((e): e is [string, number] => typeof e[1] === 'number' && ok(e[1])));
  return {
    date: d.date,
    rates: numbers(d.rates, (n) => n > 0),
    nominals: numbers(d.nominals, (n) => n > 1),
    changes: numbers(d.changes, Number.isFinite),
  };
}

async function request(url: string): Promise<{ status: number; data: unknown }> {
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({ url, responseType: 'json', connectTimeout: 8_000, readTimeout: 8_000 });
    return { status: res.status, data: res.data };
  }
  const res = await fetch(url);
  return { status: res.status, data: res.ok ? await res.json() : null };
}

/** null — если прокси или НБРК недоступны; вызывающий оставляет свои курсы по умолчанию. */
export async function fetchNbrkRates(): Promise<NbrkRates | null> {
  try {
    const { status, data } = await request(ENDPOINT);
    return status >= 200 && status < 300 ? parse(data) : null;
  } catch {
    return null;
  }
}

/** Официальный курс на дату YYYY-MM-DD (архив — с 2000 года, вперёд — до ближайшего рабочего дня). */
export async function fetchNbrkRatesOn(date: string): Promise<NbrkRatesOnDate> {
  try {
    const { status, data } = await request(`${ENDPOINT}?date=${date}`);
    // 404 — рабочий день впереди, но торгов ещё не было; 400 — дата дальше двух недель вперёд.
    if (status === 404 || status === 400) return 'not-set';
    const r = status >= 200 && status < 300 ? parse(data) : null;
    // Дата в ответе обязана совпасть: иначе показали бы чужой курс под выбранным днём.
    return r && r.date === date ? r : null;
  } catch {
    return null;
  }
}
