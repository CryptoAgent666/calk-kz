import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flame, MapPin } from 'lucide-react';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { localizeLawUrl } from '../../utils/lawUrl';
import { getSources } from '../../data/calculatorSources';
import { gasGuide } from '../../data/guides/gas';
import {
  EQUIPMENT, GAS_CITIES, GAS_LIST, gasCity, gasGrowth, gasPrice, heatingNorm, normVolume, withVat, type CityGas, type Equipment,
} from '../../data/gasTariffs';

type Mode = 'meter' | 'volume' | 'norm';
const MODES: Mode[] = ['meter', 'volume', 'norm'];
const FAQ = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Сначала дешёвые */
const COMPARED = [...GAS_CITIES].sort((a, b) => a.net - b.net);

const number = (value: number, min: number, max = min) =>
  value.toLocaleString(NUMBER_LOCALE, { minimumFractionDigits: min, maximumFractionDigits: max });
const tenge = (value: number) => `${number(Math.round(value), 0)}\u00a0₸`;
const positive = (value: string) => Math.max(0, parseFloat(value.replace(',', '.')) || 0);

const INPUT = 'w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors';
const CHOICE = 'min-h-[44px] rounded-lg border-2 transition-all';
const chosen = (on: boolean) => (on ? 'border-orange-500 bg-orange-50 text-orange-900' : 'border-gray-200 hover:border-gray-300 text-gray-700');

export default function GasBillCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang = toUiLang(i18n.language);
  const [cityId, setCityId] = useState('almaty');
  const [mode, setMode] = useState<Mode>('meter');
  const [previous, setPrevious] = useState('4210');
  const [current, setCurrent] = useState('4240');
  const [volume, setVolume] = useState('30');
  const [people, setPeople] = useState('3');
  const [equipment, setEquipment] = useState<Equipment>('heater');
  const [area, setArea] = useState('');
  const [aid, setAid] = useState(false);

  const city = gasCity(cityId)!;
  const { norms } = city;
  const heads = positive(people);
  const heated = positive(area);
  const readingsWrong = mode === 'meter' && current.trim() !== '' && positive(current) < positive(previous);
  // Скидку дают по ваучеру только тем, у кого стоит счётчик
  const discount = aid && mode !== 'norm';

  const volumeIn = (c: CityGas) => {
    if (mode === 'meter') return Math.max(0, positive(current) - positive(previous));
    return mode === 'volume' ? positive(volume) : normVolume(c.norms, equipment, heads, heated);
  };
  const used = volumeIn(city);
  const price = gasPrice(city, discount);
  const total = used * price;
  const inJanuary = used * withVat(city.january);
  const growth = gasGrowth(city) * 100;

  const m3 = t('gas.m3');
  const cityName = (city.label ?? city.name)[lang];
  const list = city.list ?? GAS_LIST;
  const heatingLine = heated > 0 && `${number(heated, 0, 1)} ${t('gas.m2')} × ${number(heatingNorm(norms, heated), 0, 3)} = ${number(heated * heatingNorm(norms, heated), 0, 1)} ${m3}`;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-orange-500 to-red-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Flame className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('gas.heading')}</h1>
            <p className="text-gray-600">{t('gas.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="gas" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('gas.parameters')}</h2>

          <div className="space-y-6">
            <div>
              <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
                <MapPin className="w-4 h-4 inline mr-1" aria-hidden="true" />
                {t('gas.city')}
              </label>
              <select id="city" value={cityId} onChange={(e) => setCityId(e.target.value)} className={INPUT}>
                {GAS_CITIES.map((c) => (
                  <option key={c.id} value={c.id}>{(c.label ?? c.name)[lang]}</option>
                ))}
              </select>
              <p className="text-xs text-gray-600 mt-1">{t('gas.cityHint')}</p>
            </div>

            <div role="group" aria-labelledby="gas-mode">
              <div id="gas-mode" className="block text-sm font-medium text-gray-700 mb-2">{t('gas.modeLabel')}</div>
              <div className="grid grid-cols-3 gap-2">
                {MODES.map((id) => (
                  <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}
                    className={`${CHOICE} px-2 py-2 text-sm font-medium ${chosen(mode === id)}`}>
                    {t(`gas.mode.${id}`)}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'meter' && (
              <div>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label htmlFor="previous" className="block text-sm font-medium text-gray-700 mb-2">{t('gas.previous')}</label>
                    <input type="number" inputMode="decimal" id="previous" min="0" value={previous}
                      onChange={(e) => setPrevious(e.target.value)} className={INPUT} />
                  </div>
                  <div>
                    <label htmlFor="current" className="block text-sm font-medium text-gray-700 mb-2">{t('gas.current')}</label>
                    <input type="number" inputMode="decimal" id="current" min="0" value={current}
                      onChange={(e) => setCurrent(e.target.value)} className={INPUT}
                      aria-invalid={readingsWrong || undefined} aria-describedby={readingsWrong ? 'readings-error' : undefined} />
                  </div>
                </div>
                {readingsWrong && <p id="readings-error" role="alert" className="mt-2 text-sm text-red-700">{t('gas.readingsWrong')}</p>}
              </div>
            )}

            {mode === 'volume' && (
              <div>
                <label htmlFor="volume" className="block text-sm font-medium text-gray-700 mb-2">{t('gas.volume')}</label>
                <input type="number" inputMode="decimal" id="volume" min="0" value={volume}
                  onChange={(e) => setVolume(e.target.value)} className={INPUT} />
              </div>
            )}

            {mode === 'norm' && (
              <>
                <div>
                  <label htmlFor="people" className="block text-sm font-medium text-gray-700 mb-2">{t('gas.people')}</label>
                  <input type="number" inputMode="numeric" id="people" min="0" step="1" value={people}
                    onChange={(e) => setPeople(e.target.value)} className={INPUT} />
                </div>
                <div role="group" aria-labelledby="gas-equipment">
                  <div id="gas-equipment" className="block text-sm font-medium text-gray-700 mb-2">{t('gas.equipmentLabel')}</div>
                  <div className="grid gap-2">
                    {EQUIPMENT.map((id) => (
                      <button key={id} type="button" aria-pressed={equipment === id} onClick={() => setEquipment(id)}
                        className={`${CHOICE} px-3 py-2 text-left text-sm flex justify-between items-center gap-3 ${chosen(equipment === id)}`}>
                        <span>{t(`gas.equipment.${id}`)}</span>
                        <span className="whitespace-nowrap font-medium">{number(norms[id], 0, 2)} {m3}</span>
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-600 mt-2">{t('gas.equipmentHint')}</p>
                </div>
                <div>
                  <label htmlFor="area" className="block text-sm font-medium text-gray-700 mb-2">{t('gas.area')}</label>
                  <input type="number" inputMode="decimal" id="area" min="0" value={area} placeholder="0"
                    onChange={(e) => setArea(e.target.value)} className={INPUT} aria-describedby="area-hint" />
                  <p id="area-hint" className="text-xs text-gray-600 mt-1">
                    {t('gas.areaHint', { norm: number(heatingNorm(norms, heated), 0, 3) })}{' '}
                    {t(norms.yearRound ? 'gas.areaYearRound' : 'gas.areaSeason')}
                  </p>
                </div>
              </>
            )}

            {mode !== 'norm' && (
              <label className="flex items-start gap-3 min-h-[44px] cursor-pointer">
                <input type="checkbox" id="aid" checked={aid} onChange={(e) => setAid(e.target.checked)}
                  className="mt-0.5 h-5 w-5 flex-shrink-0 rounded border-gray-300" />
                <span className="text-sm text-gray-800">
                  {t('gas.aidLabel')}
                  <span className="block text-xs text-gray-600 mt-0.5">{t('gas.aidHint')}</span>
                </span>
              </label>
            )}

            <div className="bg-blue-50 rounded-lg p-4 text-sm text-blue-900">
              <h3 className="font-medium mb-2">{cityName}</h3>
              <ul className="space-y-1">
                <li>{t('gas.priceRegular')}: <strong className="whitespace-nowrap">{number(gasPrice(city), 2)}&nbsp;₸</strong></li>
                <li>{t('gas.priceAid')}: <strong className="whitespace-nowrap">{number(gasPrice(city, true), 2)}&nbsp;₸</strong></li>
              </ul>
              <p className="mt-2 text-xs text-blue-800">
                {t('gas.priceSince', { date: city.since })}{' '}
                <a href={list.url} target="_blank" rel="noopener noreferrer" className="underline">{t('gas.priceList', { date: list.date })}</a>
              </p>
              {mode === 'norm' && (
                <p className="mt-2 text-xs text-blue-800">
                  {norms.from ? t('gas.normFrom', { region: norms.from[lang] }) : t('gas.normOwn')}{' '}
                  <a href={localizeLawUrl(`https://adilet.zan.kz/rus/docs/${norms.doc}`, lang)} target="_blank" rel="noopener noreferrer" className="underline">
                    {t('gas.normAct')}
                  </a>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6" aria-live="polite">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('gas.bill')}</h2>

          <div className="space-y-6">
            <div className="bg-gradient-to-r from-orange-50 to-red-50 rounded-lg p-5 sm:p-6">
              <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1">
                <span className="text-lg font-semibold text-gray-900">{t('gas.toPay')}</span>
                <span id="gas-total" className="text-2xl font-bold text-orange-800 whitespace-nowrap">{tenge(total)}</span>
              </div>
              <p className="mt-2 text-sm text-gray-700">{number(used, 0, 2)} {m3} × {number(price, 2)}&nbsp;₸</p>
            </div>

            {mode === 'norm' && used > 0 && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-3">{t('gas.normBreakdown')}</h3>
                <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg text-sm">
                  {heads > 0 && (
                    <li className="flex flex-wrap justify-between gap-x-3 p-4">
                      <span className="text-gray-700">{t('gas.normPeople')}</span>
                      <span className="font-medium text-gray-900">{number(heads, 0, 1)} × {number(norms[equipment], 0, 2)} = {number(heads * norms[equipment], 0, 2)} {m3}</span>
                    </li>
                  )}
                  {heatingLine && (
                    <li className="flex flex-wrap justify-between gap-x-3 p-4">
                      <span className="text-gray-700">{t('gas.normHeating')}</span>
                      <span className="font-medium text-gray-900">{heatingLine}</span>
                    </li>
                  )}
                </ul>
                <p className="mt-3 text-sm text-gray-700">{t('gas.normAdvice')}</p>
              </div>
            )}

            {discount && used > 0 && (
              <div className="rounded-lg border p-4 bg-green-50 border-green-200 text-green-900">
                <p className="text-sm">{t('gas.aidSaving', { saving: number(Math.round(used * gasPrice(city)) - Math.round(total), 0), full: number(Math.round(used * gasPrice(city)), 0) })}</p>
              </div>
            )}

            {!discount && used > 0 && (
              <div className="rounded-lg border p-4 bg-gray-50 border-gray-200 text-gray-800">
                <p className="text-sm">
                  {growth > 0.05
                    ? t('gas.grown', { old: number(Math.round(inJanuary), 0), percent: number(growth, 1) })
                    : t('gas.notGrown')}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <NextSteps calculatorId="gas" />

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('gas.comparisonHeading')}</h2>
        <p className="text-sm text-gray-600 mb-4">{t('gas.comparisonIntro')}</p>
        <div className="table-scroll -mx-2 px-2">
          <table id="gas-cities" className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-700">
                <th scope="col" className="text-left py-2 pr-1 sm:pr-3 font-semibold">{t('gas.cityColumn')}</th>
                {['priceColumn', 'aidColumn', 'billColumn'].map((key) => (
                  <th key={key} scope="col" className="text-right py-2 px-1 sm:px-3 last:pr-0 font-semibold">{t(`gas.${key}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARED.map((c) => {
                const own = c.id === cityId;
                const bill = volumeIn(c) * gasPrice(c, discount);
                return (
                  <tr key={c.id} aria-current={own || undefined} className={`border-b border-gray-100 ${own ? 'bg-orange-50' : ''}`}>
                    <th scope="row" className="text-left py-2 pr-1 sm:pr-3 font-medium text-gray-900 hyphens-auto break-words">{c.name[lang]}</th>
                    <td className="py-2 px-1 sm:px-3 text-right text-gray-900 tabular-nums whitespace-nowrap">{number(gasPrice(c), 2)}</td>
                    <td className="py-2 px-1 sm:px-3 text-right text-gray-700 tabular-nums whitespace-nowrap">{number(gasPrice(c, true), 2)}</td>
                    <td className="py-2 pl-1 sm:pl-3 text-right font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                      {bill > 0 ? number(Math.round(bill), 0) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gray-600">{t('gas.comparisonNote')}</p>
      </div>

      <PageGuide guide={gasGuide} />
      <FAQSection
        items={FAQ.map((i) => ({ question: t(`gas.faq.q${i}`), answer: t(`gas.faq.a${i}`) }))}
        sources={getSources('gas')}
      />

      {total > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('gas.exportDoc.title'),
              subtitle: cityName,
              sections: [
                {
                  title: t('common:exportDoc.results'),
                  data: [
                    { label: t('gas.exportDoc.volume'), value: `${number(used, 0, 2)} ${m3}` },
                    { label: t(discount ? 'gas.priceAid' : 'gas.priceRegular'), value: `${number(price, 2)}\u00a0₸` },
                    { label: t('gas.toPay'), value: tenge(total) },
                  ],
                },
              ],
              footer: t('common:buttons.calculatedOn'),
            }}
            filename="gas-bill-calculation"
          />
        </div>
      )}

      <ExpertBlock />
      <EmbedWidget calculatorId="gas" calculatorTitle={t('gas.heading')} />
      <LastUpdated calculatorId="gas" />
    </div>
  );
}
