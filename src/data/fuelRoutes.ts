/**
 * Общие данные калькулятора расхода топлива и его разбора.
 * Расстояния — по дорогам OpenStreetMap (маршрутизатор OSRM, 25.12.2026), округлены до 10 км.
 */
export interface FuelRoute { id: string; ru: string; kk: string; km: number }

export const FUEL_ROUTES: FuelRoute[] = [
  { id: 'almaty-astana', ru: 'Алматы — Астана', kk: 'Алматы — Астана', km: 1220 },
  { id: 'almaty-shymkent', ru: 'Алматы — Шымкент', kk: 'Алматы — Шымкент', km: 690 },
  { id: 'astana-karaganda', ru: 'Астана — Караганда', kk: 'Астана — Қарағанды', km: 220 },
  { id: 'astana-burabay', ru: 'Астана — Щучинск', kk: 'Астана — Щучинск', km: 240 },
  { id: 'astana-pavlodar', ru: 'Астана — Павлодар', kk: 'Астана — Павлодар', km: 440 },
  { id: 'astana-kostanay', ru: 'Астана — Костанай', kk: 'Астана — Қостанай', km: 710 },
  { id: 'almaty-taraz', ru: 'Алматы — Тараз', kk: 'Алматы — Тараз', km: 500 },
  { id: 'almaty-taldykorgan', ru: 'Алматы — Талдыкорган', kk: 'Алматы — Талдықорған', km: 260 },
  { id: 'almaty-bishkek', ru: 'Алматы — Бишкек', kk: 'Алматы — Бішкек', km: 240 },
  { id: 'shymkent-turkistan', ru: 'Шымкент — Туркестан', kk: 'Шымкент — Түркістан', km: 170 },
  { id: 'atyrau-oral', ru: 'Атырау — Уральск', kk: 'Атырау — Орал', km: 510 },
  { id: 'semey-oskemen', ru: 'Семей — Усть-Каменогорск', kk: 'Семей — Өскемен', km: 220 },
];

/** 1 л бензина = 1,22 л сжиженного газа — постановление Правительства РК от 11.08.2009 № 1210, п. 13.1 (допуск ±0,10) */
export const LPG_RATIO = 1.22;
