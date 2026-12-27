import {
  boilerPower, COAL_FINE, defaultPrice, exampleHouse, flatElectricAverage, heatingCost, INSTALL, installCost, noMeter, peakLoss, seasonHeat,
  type Fuel, type HeatingCost,
} from './houseHeating';

/**
 * Числа для FAQ страницы отопления, посчитанные той же моделью, что и калькулятор: дом 100 м² из примера.
 * Подключены в i18n/config.ts как defaultVariables — FAQ-разметка (structuredData.ts) переменных не передаёт.
 */
const NBSP = String.fromCharCode(160);
const n = (x: number, digits = 0) => {
  const [int, part] = x.toFixed(digits).split('.');
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + (part && +part ? `,${part}` : '');
};
const tens = (x: number) => n(Math.round(x / 10) * 10);
const about = (x: number) => n(Math.round(x / 100) * 100);
const tenThousands = (x: number) => n(Math.round(x / 1e4) * 10);

const cost = (city: string, fuel: Fuel) => heatingCost(exampleHouse({ city }), fuel)!;
const house = exampleHouse();
const gas = cost('astana', 'gas');
const coal = cost('astana', 'coal');
const pump = cost('astana', 'heatpump');
const diesel = cost('astana', 'diesel');
const electric = cost('astana', 'electric');
const unit = (c: HeatingCost) => n(c.cost / seasonHeat(house), 1);
const [boilerFrom, boilerTo] = INSTALL.boiler.gas;

export const houseHeatingVars = {
  hhGasAstana: about(gas.average),
  hhGasAstanaPeak: about(gas.peak),
  hhGasAlmaty: about(cost('almaty', 'gas').average),
  hhGasAlmatyPeak: about(cost('almaty', 'gas').peak),
  hhGasKaraganda: about(cost('karaganda', 'gas').average),
  hhGasAtyrau: about(cost('atyrau', 'gas').average),
  hhGasM3: tens(gas.amount),
  hhGasM3Peak: tens(Math.max(...gas.months.map((m) => m.amount))),
  hhGasM3Almaty: tens(cost('almaty', 'gas').amount),
  hhUnitGas: unit(gas),
  hhUnitCoal: unit(coal),
  hhUnitPump: unit(pump),
  hhUnitDiesel: unit(diesel),
  hhUnitElectric: unit(electric),
  hhCoalT: n(coal.amount, 1),
  hhCoalTAlmaty: n(cost('almaty', 'coal').amount, 1),
  hhCoalTKaraganda: n(cost('karaganda', 'coal').amount, 1),
  hhCoalCost: about(coal.cost),
  hhElectricAstana: about(electric.average),
  hhElectricPeak: about(electric.peak),
  hhElectricFlat: about(flatElectricAverage(house)),
  hhElectricAlmaty: about(cost('almaty', 'electric').average),
  hhElectricOskemen: about(cost('oskemen', 'electric').average),
  hhElectricKwh: about(electric.amount),
  hhPumpAstana: about(pump.average),
  hhPumpSaving: about(electric.cost - pump.cost),
  hhPumpFrom: n(INSTALL.boiler.heatpump[0] / 1e6, 1),
  hhDieselL: tens(diesel.amount),
  hhDieselCost: about(diesel.cost),
  hhDieselPrice: n(defaultPrice('diesel', 'astana')!),
  hhPeakAstana: n(peakLoss(house), 1),
  hhBoilerAstana: boilerPower(house),
  hhBoilerAlmaty: boilerPower(exampleHouse({ city: 'almaty' })),
  hhBoiler200: boilerPower(exampleHouse({ area: 200, floors: 2 })),
  hhInstall70From: tenThousands(installCost(6, 60) + boilerFrom),
  hhInstall70To: tenThousands(installCost(6, 60) + boilerTo),
  hhInstall100From: tenThousands(installCost(8, 80) + boilerFrom),
  hhInstall100To: tenThousands(installCost(8, 80) + boilerTo),
  hhConnection: tenThousands(INSTALL.gasConnection),
  hhNoMeter: n(noMeter('karaganda'), 1),
  hhNoMeterCost: about(noMeter('karaganda') * 100 * defaultPrice('gas', 'karaganda')!),
  hhNoMeterAlmaty: n(noMeter('almaty'), 1),
  hhNoMeterAtyrau: n(noMeter('atyrau'), 1),
  hhFine: n(COAL_FINE),
};
