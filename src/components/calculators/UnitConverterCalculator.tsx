import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Scale, ArrowRightLeft } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { NUMBER_LOCALE } from '../../utils/localeFormat';

type Category = 'length' | 'weight' | 'volume' | 'temperature' | 'area' | 'speed';

type UnitMap = Record<string, number>;

// Все множители относительно базовой единицы категории. Точные по определениям:
// международный ярд 0,9144 м и фунт 0,45359237 кг (1959), галлон США = 231 куб. дюйм.
const UNITS: Record<Category, { units: UnitMap; base: string }> = {
  length: {
    base: 'meter',
    units: { millimeter: 0.001, centimeter: 0.01, meter: 1, kilometer: 1000, inch: 0.0254, foot: 0.3048, yard: 0.9144, mile: 1609.344 }
  },
  weight: {
    base: 'kilogram',
    units: { milligram: 0.000001, gram: 0.001, kilogram: 1, ton: 1000, pound: 0.45359237, ounce: 0.028349523125, troyounce: 0.0311034768 }
  },
  volume: {
    base: 'liter',
    units: { milliliter: 0.001, liter: 1, cubicmeter: 1000, gallon: 3.785411784, cup: 0.2365882365, fluidounce: 0.0295735295625 }
  },
  temperature: {
    base: 'celsius',
    units: { celsius: 1, fahrenheit: 1, kelvin: 1 } // специальная обработка
  },
  area: {
    base: 'squaremeter',
    units: { squaremeter: 1, squarekilometer: 1000000, hectare: 10000, acre: 4046.8564224, squarefoot: 0.09290304 }
  },
  speed: {
    base: 'kmh',
    units: { kmh: 1, mph: 1.609344, ms: 3.6, knot: 1.852 }
  }
};

function convertTemp(value: number, from: string, to: string): number {
  // to celsius first
  let celsius = value;
  if (from === 'fahrenheit') celsius = (value - 32) * 5 / 9;
  else if (from === 'kelvin') celsius = value - 273.15;

  // celsius to target
  if (to === 'celsius') return celsius;
  if (to === 'fahrenheit') return celsius * 9 / 5 + 32;
  if (to === 'kelvin') return celsius + 273.15;
  return celsius;
}

export default function UnitConverterCalculator() {
  const { t } = useTranslation('calculators');
  const [category, setCategory] = useState<Category>('length');
  const [fromUnit, setFromUnit] = useState<string>('meter');
  const [toUnit, setToUnit] = useState<string>('centimeter');
  const [value, setValue] = useState<string>('1');

  // Сброс единиц при смене категории — в обработчике, не в эффекте: эффект на
  // маунте менял meter→centimeter на millimeter→centimeter уже после рендера,
  // пререндер снимал «0,1», а первый клиентский рендер давал «100» (#425 + #423).
  const selectCategory = (next: Category) => {
    if (next === category) return;
    const keys = Object.keys(UNITS[next].units);
    setCategory(next);
    setFromUnit(keys[0]);
    setToUnit(keys[1] || keys[0]);
  };

  const result = useMemo(() => {
    const n = parseFloat(value.replace(',', '.'));
    if (isNaN(n)) return '';
    if (category === 'temperature') {
      // Ниже абсолютного нуля температуры не бывает
      if (convertTemp(n, fromUnit, 'kelvin') < 0) return 'belowZero';
      return convertTemp(n, fromUnit, toUnit);
    }
    const fromMult = UNITS[category].units[fromUnit] || 1;
    const toMult = UNITS[category].units[toUnit] || 1;
    return (n * fromMult) / toMult;
  }, [value, fromUnit, toUnit, category]);

  const swap = () => {
    const f = fromUnit;
    setFromUnit(toUnit);
    setToUnit(f);
  };

  const categories: { id: Category; icon: string }[] = [
    { id: 'length', icon: '📏' }, { id: 'weight', icon: '⚖️' },
    { id: 'volume', icon: '🪣' }, { id: 'temperature', icon: '🌡️' },
    { id: 'area', icon: '📐' }, { id: 'speed', icon: '🚀' },
  ];

  // 0 → «0» (а не «0.0000e+0»), мелкие — значащими цифрами с запятой, огромные — «1,5 × 10^18»
  const formatResult = (r: number) => {
    if (r === 0) return '0';
    if (Math.abs(r) >= 1e15) {
      const [m, e] = r.toExponential(4).split('e');
      return `${Number(m).toLocaleString(NUMBER_LOCALE)} × 10^${Number(e)}`;
    }
    // Меньше 1 — значащими цифрами: 1 фут = 0,0003048 км (было 0,000305)
    if (Math.abs(r) < 1) return r.toLocaleString(NUMBER_LOCALE, { maximumSignificantDigits: 6 });
    return r.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: 6 });
  };
  const inputNumber = parseFloat(value.replace(',', '.'));

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-teal-500 to-cyan-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <Scale className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('unit-converter.title')}</h1>
          <p className="text-gray-600">{t('unit-converter.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="unit-converter" />

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">{t('unit-converter.category')}</label>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
            {categories.map(c => (
              <button key={c.id} onClick={() => selectCategory(c.id)}
                className={`p-3 rounded-lg border text-sm ${category === c.id ? 'bg-teal-700 text-white border-teal-600' : 'bg-white text-gray-700 border-gray-300'}`}>
                <div className="text-2xl mb-1">{c.icon}</div>
                <div className="text-xs">{t(`unit-converter.categories.${c.id}`)}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-11 gap-3 items-end">
          <div className="md:col-span-5">
            <label htmlFor="unit-converter-f1" className="block text-sm font-medium text-gray-700 mb-2">{t('unit-converter.from')}</label>
            <input id="unit-converter-f1" type="number" value={value} onChange={e => setValue(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-2" />
            <select aria-label={t('unit-converter.from')} value={fromUnit} onChange={e => setFromUnit(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg">
              {Object.keys(UNITS[category].units).map(u => (
                <option key={u} value={u}>{t(`unit-converter.units.${u}`)}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-1 flex justify-center">
            <button onClick={swap} className="p-3 bg-teal-100 rounded-full hover:bg-teal-200">
              <ArrowRightLeft className="w-5 h-5 text-teal-700" />
            </button>
          </div>
          <div className="md:col-span-5">
            <label htmlFor="unit-converter-f2" className="block text-sm font-medium text-gray-700 mb-2">{t('unit-converter.to')}</label>
            <div className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-teal-50 mb-2 min-h-[42px] flex items-center font-semibold">
              {typeof result === 'number' ? formatResult(result) : result === 'belowZero' ? '—' : ''}
            </div>
            <select id="unit-converter-f2" value={toUnit} onChange={e => setToUnit(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg">
              {Object.keys(UNITS[category].units).map(u => (
                <option key={u} value={u}>{t(`unit-converter.units.${u}`)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-gradient-to-r from-teal-50 to-cyan-50 rounded-lg p-6 border border-teal-200 text-center">
          <div className="text-sm text-gray-600 mb-1">{t('unit-converter.result')}</div>
          {result === 'belowZero' ? (
            <div className="text-lg font-semibold text-red-600">{t('unit-converter.belowAbsoluteZero')}</div>
          ) : (
            <div className="text-3xl font-bold text-teal-700">
              {isNaN(inputNumber) ? value : formatResult(inputNumber)} {t(`unit-converter.units.${fromUnit}`)} = <br className="md:hidden" />
              {typeof result === 'number' ? formatResult(result) : ''} {t(`unit-converter.units.${toUnit}`)}
            </div>
          )}
        </div>
      </div>

      <ExpertBlock />
      <FAQSection items={[
        { question: t('unit-converter.faq.q1'), answer: t('unit-converter.faq.a1') },
        { question: t('unit-converter.faq.q2'), answer: t('unit-converter.faq.a2') },
        { question: t('unit-converter.faq.q3'), answer: t('unit-converter.faq.a3') },
        { question: t('unit-converter.faq.q4'), answer: t('unit-converter.faq.a4') },
        { question: t('unit-converter.faq.q5'), answer: t('unit-converter.faq.a5') },
      ]} 
          sources={getSources('unit-converter')}
        />
      <EmbedWidget calculatorId="unit-converter" calculatorTitle={t('unit-converter.title')} />
      <LastUpdated calculatorId="unit-converter" />
    </div>
  );
}
