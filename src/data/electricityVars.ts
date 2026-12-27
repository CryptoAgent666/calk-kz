import { billByTiers, cityTariff, ELECTRICITY_TARIFFS, flatBreakEven, LEVEL_CITIES } from './electricityTariffs';

/**
 * Тарифы на свет для текстов (FAQ, быстрый ответ, описание страницы): всё считается из data/electricityTariffs.ts.
 * Подключены в i18n/config.ts как defaultVariables — FAQ-разметка (structuredData.ts) переменных не передаёт.
 */
const NBSP = String.fromCharCode(160);
const n = (x: number, digits = 0) => {
  const [int, part] = x.toFixed(digits).split('.');
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + (part ? `,${part}` : '');
};
const price = (id: string, level = 0) => n(cityTariff(id).electricStove[level].rate, 2);
const limit = (id: string, stove: 'electricStove' | 'gasStove' = 'electricStove') => cityTariff(id)[stove][0].max;
const breakEven = (id: string) => Math.round(flatBreakEven(cityTariff(id).electricStove, cityTariff(id).flat));

const byPrice = [...LEVEL_CITIES].sort((a, b) => a.electricStove[0].rate - b.electricStove[0].rate);
const cheapest = byPrice[0];
const dearest = byPrice[byPrice.length - 1];
const limits = LEVEL_CITIES.map((c) => c.electricStove[0].max);
const loneFrom = (id: string) => cityTariff(id).lone!.electricStove[0].max;

export const electricityVars = {
  elCount: ELECTRICITY_TARIFFS.length - 1,
  elAstana1: price('astana'),
  elAstana2: price('astana', 1),
  elAstana3: price('astana', 2),
  elAstanaFlat: n(cityTariff('astana').flat, 2),
  elAlmaty1: price('almaty'),
  elAlmatyFlat: n(cityTariff('almaty').flat, 2),
  elShymkent1: price('shymkent'),
  elKaraganda1: price('karaganda'),
  elAktobe1: price('aktobe'),
  elMin: n(cheapest.electricStove[0].rate, 2),
  elMinCityRu: cheapest.name.ru,
  elMinCityKk: cheapest.name.kk,
  elMax: n(dearest.electricStove[0].rate, 2),
  elMaxCityRu: dearest.name.ru,
  elMaxCityKk: dearest.name.kk,
  elAstanaLimit: limit('astana'),
  elAstanaLimitGas: limit('astana', 'gasStove'),
  elAlmatyLimit: limit('almaty'),
  elAlmatyLimitGas: limit('almaty', 'gasStove'),
  elShymkentLimit: limit('shymkent'),
  elShymkentLimitGas: limit('shymkent', 'gasStove'),
  elLimitMin: Math.min(...limits),
  elLimitMax: Math.max(...limits),
  elAstanaOver: breakEven('astana'),
  elAlmatyOver: breakEven('almaty'),
  elExample: n(billByTiers(cityTariff('astana').electricStove, 340, 3)),
  elKaragandaLimit: limit('karaganda'),
  elKaragandaLone: loneFrom('karaganda'),
  elAktobeLimit: limit('aktobe'),
  elAktobeLone: loneFrom('aktobe'),
  elAstanaSince: cityTariff('astana').since!,
  elKaragandaSince: cityTariff('karaganda').since!,
};
