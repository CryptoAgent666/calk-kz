import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, MapPin, Plane } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { RangeSlider } from '../ui/RangeSlider';
import { getSources } from '../../data/calculatorSources';
import { hajjGuide } from '../../data/guides/hajj';
import {
  KURBAN_SAR, KURBAN_USD, POCKET_USD, PRICES_DATE, TOUR_USD, USD_RATE, VACCINE_KZT, tripTotal,
  type TourClass, type TripType,
} from '../../data/pilgrimagePrices';
import { fetchNbrkRates } from '../../utils/nbrkRates';
import { QuickAnswer } from '../ui/QuickAnswer';

type PackageId = TourClass | 'own';
const CLASSES: TourClass[] = ['economy', 'standard', 'premium'];
const NBSP = String.fromCharCode(160);

const formatKZT = (n: number) => Math.round(n).toLocaleString('ru-KZ') + NBSP + '₸';
const formatUSD = (n: number) => '$' + Math.round(n).toLocaleString('ru-KZ'); // не en-US: «$8,500» среди «1 234 ₸»
const formatDate = (iso: string) => iso.split('-').reverse().join('.');
const toNumber = (v: string) => Math.max(0, parseFloat(v.replace(',', '.')) || 0);

const inputClass = 'w-full px-3 py-2 border border-gray-300 rounded-lg';
const labelClass = 'block text-sm font-medium text-gray-700 mb-2';

export default function HajjCalculator() {
  const { t } = useTranslation('calculators');
  const [tripType, setTripType] = useState<TripType>('umra');
  const [pkg, setPkg] = useState<PackageId>('standard');
  const [ownPrice, setOwnPrice] = useState<string>('');
  const [ownCurrency, setOwnCurrency] = useState<'KZT' | 'USD'>('KZT');
  const [persons, setPersons] = useState<number>(1);
  const [usdRate, setUsdRate] = useState<string>(String(USD_RATE));
  // Дата загруженного курса НБРК; null — пока стоит курс по умолчанию
  const [ratesDate, setRatesDate] = useState<string | null>(null);
  const rateTouched = useRef(false);
  const [addKurban, setAddKurban] = useState<boolean>(true);
  const [vaccine, setVaccine] = useState<string>(String(VACCINE_KZT));
  const [pocket, setPocket] = useState<string>(String(POCKET_USD));
  const [months, setMonths] = useState<string>('12');

  // Курс дня — только после гидратации: в пререндер попадает курс по умолчанию.
  useEffect(() => {
    if ((window as unknown as { __PRERENDER__?: boolean }).__PRERENDER__) return;
    let cancelled = false;
    fetchNbrkRates().then((r) => {
      if (cancelled || !r?.rates.USD || r.date < PRICES_DATE || rateTouched.current) return;
      setUsdRate(String(r.rates.USD));
      setRatesDate(r.date);
    });
    return () => { cancelled = true; };
  }, []);

  const rate = toNumber(usdRate) || USD_RATE;

  const results = useMemo(() => {
    const own = toNumber(ownPrice);
    const tourKzt = pkg === 'own'
      ? (ownCurrency === 'USD' ? own * rate : own)
      : TOUR_USD[tripType][pkg] * rate;
    return {
      tourKzt: Math.round(tourKzt),
      ...tripTotal({
        tourKzt,
        usdRate: rate,
        kurbanUsd: tripType === 'hajj' && addKurban ? KURBAN_USD : 0,
        vaccineKzt: toNumber(vaccine),
        pocketUsd: toNumber(pocket),
        persons,
        months: Math.round(toNumber(months)),
      }),
    };
  }, [tripType, pkg, ownPrice, ownCurrency, persons, rate, addKurban, vaccine, pocket, months]);

  const breakdown = [
    { label: t('hajj.base'), value: results.tourKzt },
    { label: t('hajj.kurbanInMecca'), value: results.kurban },
    { label: t('hajj.vaccine'), value: Math.round(toNumber(vaccine)) },
    { label: t('hajj.souvenirs'), value: results.pocket },
  ].filter((row, i) => i === 0 || row.value > 0);
  const duration = tripType === 'hajj' ? t('hajj.durationHajjValue') : t('hajj.durationUmraValue');
  const when = tripType === 'hajj' ? t('hajj.waitHajjValue') : t('hajj.waitUmraValue');
  const pkgName = pkg === 'own' ? t('hajj.ownPrice') : t(`hajj.packages.${pkg}`);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-emerald-600 to-green-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <MapPin className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('hajj.title')}</h1>
          <p className="text-gray-600">{t('hajj.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="hajj" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold">{t('hajj.parameters')}</h2>

          <div role="group" aria-label={t('hajj.tripType')}>
            <div className={labelClass}>{t('hajj.tripType')}</div>
            <div className="flex gap-2">
              {(['umra', 'hajj'] as TripType[]).map((id) => (
                <button key={id} type="button" aria-pressed={tripType === id} onClick={() => setTripType(id)}
                  className={`flex-1 p-3 rounded-lg border text-left ${tripType === id ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white border-gray-300'}`}>
                  <div className="font-semibold">{id === 'umra' ? '🌙' : '🕋'} {t(`hajj.${id}`)}</div>
                  <div className="text-xs opacity-90 mt-1">{t(`hajj.${id}Hint`)}</div>
                </button>
              ))}
            </div>
          </div>

          <div role="group" aria-label={t('hajj.package')}>
            <div className={labelClass}>{t('hajj.package')}</div>
            <div className="space-y-2">
              {CLASSES.map((p) => (
                <button key={p} type="button" aria-pressed={pkg === p} onClick={() => setPkg(p)}
                  className={`w-full p-3 rounded-lg border text-left ${pkg === p ? 'bg-emerald-50 border-emerald-500' : 'bg-white border-gray-300'}`}>
                  <div className="flex justify-between items-center gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-sm">{t(`hajj.packages.${p}`)}</div>
                      <div className="text-xs text-gray-500">{t(`hajj.packageHints.${tripType}.${p}`)}</div>
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <div className="font-bold text-emerald-700">{formatKZT(TOUR_USD[tripType][p] * rate)}</div>
                      <div className="text-xs text-gray-500">{formatUSD(TOUR_USD[tripType][p])}</div>
                    </div>
                  </div>
                </button>
              ))}
              <button type="button" aria-pressed={pkg === 'own'} onClick={() => setPkg('own')}
                className={`w-full p-3 rounded-lg border text-left ${pkg === 'own' ? 'bg-emerald-50 border-emerald-500' : 'bg-white border-gray-300'}`}>
                <div className="font-medium text-sm">{t('hajj.ownPrice')}</div>
                <div className="text-xs text-gray-500">{t('hajj.ownPriceHint')}</div>
              </button>
              {pkg === 'own' && (
                <div className="flex gap-2">
                  <input id="hajj-own-price" type="number" inputMode="decimal" min="0" value={ownPrice} onChange={(e) => setOwnPrice(e.target.value)}
                    aria-label={t('hajj.ownPriceLabel')} placeholder={t('hajj.ownPriceLabel')} className={`${inputClass} min-w-0`} />
                  <select value={ownCurrency} onChange={(e) => setOwnCurrency(e.target.value as 'KZT' | 'USD')}
                    aria-label={t('hajj.ownCurrency')} className="px-3 py-2 border border-gray-300 rounded-lg bg-white">
                    <option value="KZT">₸</option>
                    <option value="USD">$</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          <RangeSlider label={t('hajj.persons')} value={persons} onChange={setPersons}
            min={1} max={10} step={1} formatValue={(v) => `${v} ${t('hajj.personsUnit')}`} />

          {tripType === 'hajj' && (
            <label className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg cursor-pointer">
              <input type="checkbox" checked={addKurban} onChange={(e) => setAddKurban(e.target.checked)} className="h-4 w-4 flex-shrink-0" />
              <span className="text-sm">{t('hajj.kurbanCheckbox', { sar: KURBAN_SAR })}</span>
            </label>
          )}

          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label htmlFor="hajj-vaccine" className={labelClass}>{t('hajj.vaccine')}, ₸</label>
              <input id="hajj-vaccine" type="number" inputMode="numeric" min="0" value={vaccine} onChange={(e) => setVaccine(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="hajj-pocket" className={labelClass}>{t('hajj.souvenirs')}, $</label>
              <input id="hajj-pocket" type="number" inputMode="numeric" min="0" value={pocket} onChange={(e) => setPocket(e.target.value)} className={inputClass} />
            </div>
          </div>
          <p className="text-xs text-gray-500 !mt-2">{t('hajj.extraHint')}</p>

          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label htmlFor="hajj-rate" className={labelClass}>{t('hajj.usdRate')}</label>
              <input id="hajj-rate" type="number" inputMode="decimal" min="0" step="0.01" value={usdRate}
                onChange={(e) => { rateTouched.current = true; setRatesDate(null); setUsdRate(e.target.value); }} className={inputClass} />
            </div>
            <div>
              <label htmlFor="hajj-months" className={labelClass}>{t('hajj.months')}</label>
              <input id="hajj-months" type="number" inputMode="numeric" min="1" value={months} onChange={(e) => setMonths(e.target.value)} className={inputClass} />
            </div>
          </div>
          <p className="text-xs text-gray-500 !mt-2">
            {ratesDate ? t('hajj.rateLive', { date: formatDate(ratesDate) }) : t('hajj.rateDefault', { date: formatDate(PRICES_DATE) })}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold">{t('hajj.resultsTitle')}</h2>

          <div className="bg-gradient-to-r from-emerald-50 to-green-50 rounded-lg p-6 border-2 border-emerald-300">
            <div className="text-sm text-gray-600">{t('hajj.totalCost')}</div>
            <div className="text-3xl sm:text-4xl font-bold text-emerald-700 whitespace-nowrap">{formatKZT(results.total)}</div>
            <div className="text-sm text-gray-600 mt-1">≈ {formatUSD(results.total / rate)}</div>
          </div>

          {persons > 1 && (
            <div className="bg-gray-50 rounded-lg p-4 text-sm flex justify-between gap-3">
              <span className="font-medium">{t('hajj.perPerson')}</span>
              <span className="font-semibold whitespace-nowrap">{formatKZT(results.perPerson)}</span>
            </div>
          )}

          <div className="text-sm">
            <div className="font-medium text-gray-700 mb-2">{t('hajj.breakdownTitle')}</div>
            <div className="divide-y divide-gray-100 border border-gray-100 rounded-lg">
              {breakdown.map((row) => (
                <div key={row.label} className="p-3 flex justify-between gap-3">
                  <span className="text-gray-700">{row.label}</span>
                  <span className="font-semibold whitespace-nowrap">{formatKZT(row.value)}</span>
                </div>
              ))}
            </div>
          </div>

          {results.monthly > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900 flex justify-between gap-3 items-center">
              <span>{t('hajj.monthlySave')}</span>
              <span className="font-bold whitespace-nowrap">{formatKZT(results.monthly)}</span>
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-900 space-y-2">
            <div className="flex items-start gap-2"><Plane className="w-4 h-4 mt-0.5 flex-shrink-0" /> <span>{t('hajj.duration')}: {duration}</span></div>
            <div className="flex items-start gap-2"><CalendarClock className="w-4 h-4 mt-0.5 flex-shrink-0" /> <span>{when}</span></div>
            <div className="text-xs text-blue-700">{t('hajj.includedNote')}</div>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons
          data={{
            title: t('hajj.title'),
            subtitle: `${t(`hajj.${tripType}`)} • ${pkgName}`,
            sections: [{ title: t('hajj.resultsTitle'), data: [
              { label: t('hajj.totalCost'), value: `${formatKZT(results.total)} (${formatUSD(results.total / rate)})` },
              { label: t('hajj.persons'), value: String(persons) },
              { label: t('hajj.perPerson'), value: formatKZT(results.perPerson) },
              ...breakdown.map((row) => ({ label: row.label, value: formatKZT(row.value) })),
              { label: t('hajj.monthlySave'), value: formatKZT(results.monthly) },
            ]}],
            footer: 'Calk.kz'
          }}
          filename="hajj-umra"
        />
      </div>

      <NextSteps calculatorId="hajj" />
      <PageGuide guide={hajjGuide} />

      <LegalDisclaimer type="religious" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="hajj" />
      <MethodologySection calculatorId="hajj" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ question: t(`hajj.faq.q${i}`), answer: t(`hajj.faq.a${i}`) }))}
        sources={getSources('hajj')}
      />
      <EmbedWidget calculatorId="hajj" calculatorTitle={t('hajj.title')} />
      <LastUpdated calculatorId="hajj" />
    </div>
  );
}
