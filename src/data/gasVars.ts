import { GAS_CITIES, gasCity, gasGrowth, gasPrice, type CityGas } from './gasTariffs';

/**
 * Цены на газ для текстов (FAQ, быстрый ответ, описание страницы): всё считается из data/gasTariffs.ts.
 * Подключены в i18n/config.ts как defaultVariables — FAQ-разметка (structuredData.ts) переменных не передаёт.
 */
const NBSP = String.fromCharCode(160);
const n = (x: number, digits = 0) => {
  const [int, part] = x.toFixed(digits).split('.');
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + (part && +part ? `,${part}` : '');
};
const whole = (x: number) => n(Math.round(x));
const city = (id: string) => gasCity(id)!;
const price = (id: string, aid = false) => gasPrice(city(id), aid).toFixed(2).replace('.', ',');
const growth = (id: string) => n(gasGrowth(city(id)) * 100, 1);

/** Сначала дешёвые */
const byPrice = [...GAS_CITIES].sort((a, b) => a.net - b.net);
const cheapest = byPrice[0];
const dearest = byPrice[byPrice.length - 1];
const steepest = GAS_CITIES.reduce((top: CityGas, c) => (gasGrowth(c) > gasGrowth(top) ? c : top));

const ALMATY = city('almaty');
const PRICE = gasPrice(ALMATY);
const VOLUME = 30;
// Пример надбавки с 01.10.2027: условная норма 100 м³, израсходовано 130
const NORM = 100;
const USED = 130;
const OVER_RATE = Math.round(PRICE * 1.2 * 100) / 100;

export const gasVars = {
  gsCount: GAS_CITIES.length,
  gsAlmaty: price('almaty'),
  gsAstana: price('astana'),
  gsShymkent: price('shymkent'),
  gsKaraganda: price('karaganda'),
  gsTaraz: price('taraz'),
  gsTaldykorgan: price('taldykorgan'),
  gsKostanay: price('kostanay'),
  gsKyzylorda: price('kyzylorda'),
  gsUralsk: price('uralsk'),
  gsAktau: price('aktau'),
  gsAktobe: price('aktobe'),
  gsAtyrau: price('atyrau'),
  gsMin: price(cheapest.id),
  gsMinCityRu: cheapest.name.ru,
  gsMinCityKk: cheapest.name.kk,
  gsMax: price(dearest.id),
  gsMaxCityRu: dearest.name.ru,
  gsMaxCityKk: dearest.name.kk,
  gsBill: whole(PRICE * VOLUME),
  gsStoveM3: n(ALMATY.norms.stove, 1),
  gsStove: whole(ALMATY.norms.stove * PRICE),
  gsHeaterM3: n(ALMATY.norms.heater, 1),
  gsHeater: whole(ALMATY.norms.heater * PRICE),
  gsNoHotM3: n(ALMATY.norms.noHotWater, 1),
  gsNoHot: whole(ALMATY.norms.noHotWater * PRICE),
  gsHeatM3: n(ALMATY.norms.heating, 1),
  gsHeat: whole(ALMATY.norms.heating * PRICE),
  gsAidAlmaty: price('almaty', true),
  gsAidAstana: price('astana', true),
  gsAidShymkent: price('shymkent', true),
  gsJanuaryAlmaty: gasPrice({ ...ALMATY, net: ALMATY.january }).toFixed(2).replace('.', ','),
  gsUpAlmaty: growth('almaty'),
  gsUpShymkent: growth('shymkent'),
  gsUpAstana: growth('astana'),
  gsUpKaraganda: growth('karaganda'),
  gsUpKostanay: growth('kostanay'),
  gsUpMax: n(gasGrowth(steepest) * 100, 1),
  gsUpMaxCityRu: steepest.name.ru,
  gsUpMaxCityKk: steepest.name.kk,
  gsOverRate: OVER_RATE.toFixed(2).replace('.', ','),
  gsOverBill: whole(NORM * PRICE + (USED - NORM) * OVER_RATE),
  gsPlainBill: whole(USED * PRICE),
};
