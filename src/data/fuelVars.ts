import { unitWord } from '../utils/pluralize';
import { FUEL_CITIES, FUEL_DATE_TEXT, FUEL_MAIN, type FuelRange } from './fuelPrices';
import { FUEL_ROUTES, LPG_RATIO } from './fuelRoutes';

/**
 * Цены топлива и посчитанные по ним суммы для текстов (FAQ, подписи, примеры, быстрый ответ).
 * Подключены в i18n/config.ts как defaultVariables: в calculators.json пишем {{fuel92}}, а не число,
 * и после scripts/update-fuel-prices.mjs все тексты и FAQ-разметка обновляются сами.
 */
const NBSP = String.fromCharCode(160);
const n = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
const range = ([min, , max]: FuelRange) => (min === max ? `${min}` : `${min}–${max}`);

const p92 = FUEL_MAIN.ai92[1];
const p95 = FUEL_MAIN.ai95[1];
const gas = FUEL_MAIN.lpg[1];
const km = FUEL_ROUTES[0].km; // Алматы — Астана
const trip = (cons: number, price: number) => ((km * cons) / 100) * price;

// Газ против бензина: 20 000 км в год, 9 л на 100 км
const petrolYear = 1800 * p92;
const gasYear = 1800 * LPG_RATIO * gas;
const saveYear = petrolYear - gasYear;

export const fuelVars = {
  fuel92: p92,
  fuel95: p95,
  fuel98: FUEL_MAIN.ai98[1],
  fuelDt: FUEL_MAIN.dt[1],
  fuelGas: gas,
  fuelRange92: range(FUEL_MAIN.ai92),
  fuelRange95: range(FUEL_MAIN.ai95),
  fuelRange98: range(FUEL_MAIN.ai98),
  fuelRangeDt: range(FUEL_MAIN.dt),
  fuelRangeGas: range(FUEL_MAIN.lpg),
  fuelDateRu: FUEL_DATE_TEXT.ru,
  fuelDateKk: FUEL_DATE_TEXT.kk,
  fuelCities: FUEL_CITIES.length,
  fuelRouteKm: n(km),
  fuelRouteLitres: String((km * 8) / 100).replace('.', ','),
  fuel100km: n(8 * p92),
  fuelTrip8: n(trip(8, p92)),
  fuelTrip8x2: n(trip(8, p92) * 2),
  fuelTrip11: n(trip(11, p92)),
  fuelTrip13: n(trip(13, p95)),
  fuelCityMonth: n(150 * p92),
  fuelCityYear: n(1800 * p92),
  fuelCityGas: n(150 * LPG_RATIO * gas),
  fuelPetrolYear: n(petrolYear),
  fuelGasYear: n(gasYear),
  fuelSaveYear: n(saveYear),
  fuelSaveShare: Math.round((saveYear / petrolYear) * 100),
  fuelPaybackMin: Math.ceil(100000 / (saveYear / 12)),
  fuelPaybackMax: Math.ceil(400000 / (saveYear / 12)),
  // «за 6–22 месяца»: слово согласуется со вторым числом; в казахском тексте не используется
  fuelPaybackWord: unitWord('ru', Math.ceil(400000 / (saveYear / 12)), 'month', ''),
};
