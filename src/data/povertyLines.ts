import type { UiLang } from '../utils/localeFormat';

/**
 * Черта бедности для АСП по регионам на январь–март 2027 года. Прочитано 02.01.2027.
 *
 * Приказ Минтруда № 160, п. 1 пп. 2: 35% медианного дохода за квартал перед обращением, но не ниже 70%
 * регионального прожиточного минимума за тот же квартал. Медианный доход по регионам поквартально не печатают,
 * поэтому здесь нижняя граница — 70% ПМ. Официальную цифру объявляет акимат, бывает выше: Павлодарская область
 * на IV квартал 2026 года объявила 48 504 ₸ при минимуме 48 278 ₸.
 *
 * pm — средний ПМ на человека за IV квартал 2026 года, pmBefore — за III квартал (по нему считали АСП в
 * октябре–декабре). Бюро национальной статистики, «Величина прожиточного минимума», POVERTY_SOURCE.
 *
 * Смена квартала (следующая публикация — 31.03.2027): pm переносим в pmBefore, вписываем новый pm. Названия
 * месяцев и кварталов стоят в текстах: grep «январ», «октябр», «қаңтар», «қазан», «IV квартал» по
 * social-assistance в calculators.json, guides/social-assistance.ts и QuickAnswer.tsx.
 */
export interface PovertyRegion {
  id: string;
  ru: string;
  kk: string;
  pm: number;
  pmBefore: number;
}

export const POVERTY_SOURCE = 'https://stat.gov.kz/ru/industries/economy/prices/spreadsheets/?year=&name=18621&period=&type=';

/** Средний по стране ПМ: своей черты бедности у страны нет, это только ориентир. */
export const KZ_AVERAGE: PovertyRegion = { id: 'kz', ru: 'Казахстан в среднем', kk: 'Қазақстан бойынша орташа', pm: 69319, pmBefore: 72791 };

const CITIES: PovertyRegion[] = [
  { id: 'astana', ru: 'Астана', kk: 'Астана қаласы', pm: 71235, pmBefore: 75486 },
  { id: 'almaty', ru: 'Алматы', kk: 'Алматы қаласы', pm: 77415, pmBefore: 80928 },
  { id: 'shymkent', ru: 'Шымкент', kk: 'Шымкент қаласы', pm: 67392, pmBefore: 70675 },
];

/** По казахскому алфавиту */
const OBLASTS: PovertyRegion[] = [
  { id: 'abay', ru: 'Абай', kk: 'Абай облысы', pm: 68422, pmBefore: 73473 },
  { id: 'akmola', ru: 'Акмолинская', kk: 'Ақмола облысы', pm: 64735, pmBefore: 69183 },
  { id: 'aktobe', ru: 'Актюбинская', kk: 'Ақтөбе облысы', pm: 63736, pmBefore: 67629 },
  { id: 'almaty-obl', ru: 'Алматинская', kk: 'Алматы облысы', pm: 71948, pmBefore: 74341 },
  { id: 'atyrau', ru: 'Атырауская', kk: 'Атырау облысы', pm: 63282, pmBefore: 66689 },
  { id: 'west', ru: 'Западно-Казахстанская', kk: 'Батыс Қазақстан облысы', pm: 60493, pmBefore: 63796 },
  { id: 'zhambyl', ru: 'Жамбылская', kk: 'Жамбыл облысы', pm: 68371, pmBefore: 71026 },
  { id: 'zhetisu', ru: 'Жетісу', kk: 'Жетісу облысы', pm: 66521, pmBefore: 69009 },
  { id: 'karaganda', ru: 'Карагандинская', kk: 'Қарағанды облысы', pm: 65816, pmBefore: 69656 },
  { id: 'kostanay', ru: 'Костанайская', kk: 'Қостанай облысы', pm: 68114, pmBefore: 71626 },
  { id: 'kyzylorda', ru: 'Кызылординская', kk: 'Қызылорда облысы', pm: 66440, pmBefore: 68223 },
  { id: 'mangystau', ru: 'Мангистауская', kk: 'Маңғыстау облысы', pm: 73559, pmBefore: 78678 },
  { id: 'pavlodar', ru: 'Павлодарская', kk: 'Павлодар облысы', pm: 64551, pmBefore: 68968 },
  { id: 'north', ru: 'Северо-Казахстанская', kk: 'Солтүстік Қазақстан облысы', pm: 66130, pmBefore: 70809 },
  { id: 'turkistan', ru: 'Туркестанская', kk: 'Түркістан облысы', pm: 65773, pmBefore: 66886 },
  { id: 'ulytau', ru: 'Ұлытау', kk: 'Ұлытау облысы', pm: 67557, pmBefore: 71614 },
  { id: 'east', ru: 'Восточно-Казахстанская', kk: 'Шығыс Қазақстан облысы', pm: 72345, pmBefore: 76283 },
];

export const POVERTY_REGIONS: PovertyRegion[] = [...CITIES, ...OBLASTS];

const OBLASTS_RU = [...OBLASTS].sort((a, b) => (a.ru < b.ru ? -1 : 1));

/** Сначала города, затем области по алфавиту языка страницы */
export const regionsFor = (lang: UiLang) => [...CITIES, ...(lang === 'kk' ? OBLASTS : OBLASTS_RU)];

export const regionById = (id: string) => POVERTY_REGIONS.find((r) => r.id === id) ?? KZ_AVERAGE;

/** 70% ПМ, до целых тенге — так же округляют акиматы (Алматы: 52 642,1 → 52 642). Умножаем до деления, чтобы не терять половинки. */
export const povertyFloor = (pm: number) => Math.round((pm * 7) / 10);

const byLine = [...POVERTY_REGIONS].sort((a, b) => a.pm - b.pm);
export const LOWEST_REGION = byLine[0];
export const HIGHEST_REGION = byLine[byLine.length - 1];
