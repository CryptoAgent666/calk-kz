import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Car, Calculator, Star, Info } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { fancyPlatesGuide } from '../../data/guides/fancy-plates';
import { PLATE_MRP, classifyPlate, isLettersNotIssued, parsePlate, type PlateCategoryId } from '../../data/plates';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { MRP } from '../../data/budgetConstants';

// Госпошлина за выдачу ГРНЗ — НК РК 2026, ст. 667 п. 3 пп. 7 (не «ст. 605» и не постановление
// Правительства: G24C0000516 — приказ МВД о платных дубликатах). Обычный номер — 2,8 МРП за комплект
// на автомобиль; номера повышенного спроса — 10–285 МРП, одна сумма вместо 2,8 МРП.
// Разбор введённого номера и ставки — data/plates.ts.
interface PlateCategory {
  id: PlateCategoryId;
  labelKey: string;
  descKey: string;
  mrp: number;
  example: string;
}

const category = (id: PlateCategoryId, example: string): PlateCategory => ({
  id,
  labelKey: `fancy-plates.cat.${id}`,
  descKey: `fancy-plates.desc.${id}`,
  mrp: PLATE_MRP[id],
  example,
});

const plateCategories: PlateCategory[] = [
  category('premiumLetters', '001 AAA'),
  category('premium', '777 ABC'),
  category('roundLetters', '100 BBB'),
  category('round', '222 XYZ'),
  category('popularLetters', '070 DDD'),
  category('mirrorLetters', '101 AAA'),
  category('triplet', '070 ABC'),
  category('mirror', '121 XYZ'),
  category('custom', '720 TNO'),
  category('standard', '548 BCA'),
];

export default function FancyPlatesCalculator() {
  const { t, i18n } = useTranslation('calculators');
  // «МРП» по-казахски — АЕК (айлық есептік көрсеткіш); паттерн DataFreshnessBadge
  const mrpUnit = i18n.language === 'kk' ? 'АЕК' : 'МРП';

  const [plate, setPlate] = useState('777 ABC');
  const [selectedCategory, setSelectedCategory] = useState<PlateCategoryId>('premium');
  const [quantity, setQuantity] = useState<string>('1');

  const parsed = useMemo(() => parsePlate(plate), [plate]);
  // Пустое поле — это «случайный номер»; если его очистили в другой категории, ждём ввода
  const incomplete = parsed.status !== 'ok' && !(parsed.status === 'empty' && selectedCategory === 'standard');

  const onPlateChange = (value: string) => {
    setPlate(value);
    const next = parsePlate(value);
    if (next.status === 'ok') setSelectedCategory(classifyPlate(next.digits, next.letters));
  };

  // Категория из списка подставляет в поле свой пример; у случайного номера ввод ни при чём
  const pickCategory = (cat: PlateCategory) => {
    setSelectedCategory(cat.id);
    setPlate(cat.id === 'standard' ? '' : cat.example);
  };

  const selected = plateCategories.find((c) => c.id === selectedCategory);

  // Те же цифры, но буквы одинаковые / разные — вторая цена, о которой спрашивают сразу после первой
  const sameLetters = parsed.status === 'ok' && classifyPlate(parsed.digits, 'AAA') === selectedCategory;
  const other = parsed.status === 'ok' ? classifyPlate(parsed.digits, sameLetters ? '' : 'AAA') : null;

  const results = useMemo(() => {
    if (!selected || incomplete) return null;
    const qty = Math.max(1, parseInt(quantity) || 1);
    const pricePerPlate = selected.mrp * MRP;
    const total = pricePerPlate * qty;
    return { pricePerPlate, total, mrp: selected.mrp, qty };
  }, [selected, incomplete, quantity]);

  const lettersNotIssued = parsed.status === 'ok' && isLettersNotIssued(parsed.letters);
  const hint = lettersNotIssued
    ? t('fancy-plates.hint.notIssued', { letters: parsed.letters })
    : parsed.status === 'ok' && parsed.letters.length === 2
      ? t('fancy-plates.hint.company')
      : t(`fancy-plates.hint.${parsed.status}`);

  const formatCurrency = (num: number) => num.toLocaleString('ru-KZ') + '\u00A0₸';

  const generateExportData = () => {
    if (!results || !selected) return null;
    return {
      title: t('fancy-plates.exportTitle'),
      sections: [{
        title: t('fancy-plates.resultsTitle'),
        data: [
          ...(parsed.status === 'ok' ? [{ label: t('fancy-plates.plateNumber'), value: parsed.text }] : []),
          { label: t('fancy-plates.category'), value: t(selected.labelKey) },
          { label: t('fancy-plates.feeInMRP'), value: `${results.mrp.toLocaleString(NUMBER_LOCALE)} ${mrpUnit}` },
          { label: t('fancy-plates.feeInTenge'), value: formatCurrency(results.pricePerPlate) },
          { label: t('fancy-plates.quantity'), value: String(results.qty) },
          { label: t('fancy-plates.total'), value: formatCurrency(results.total) },
        ],
      }],
      footer: 'calk.kz',
    };
  };

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-amber-500 to-yellow-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Star className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('fancy-plates.heading')}</h1>
            <p className="text-gray-600">{t('fancy-plates.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="fancy-plates" />

      {/* Two-column */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Left: selection */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            <Car className="w-5 h-5 inline mr-2" />
            <label htmlFor="plate-number">{t('fancy-plates.enterPlate')}</label>
          </h2>

          <input
            id="plate-number"
            type="text"
            value={plate}
            onChange={(e) => onPlateChange(e.target.value)}
            placeholder="777 ABC"
            maxLength={14}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-describedby="plate-hint"
            aria-invalid={incomplete && parsed.status !== 'empty'}
            className="w-full px-4 py-3 border-2 border-gray-900 rounded-lg bg-white text-gray-900 text-center text-3xl font-mono font-bold uppercase tracking-wider placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <p id="plate-hint" className={`mt-2 text-sm ${(incomplete && parsed.status !== 'empty') || lettersNotIssued ? 'text-red-700' : 'text-gray-600'}`}>
            {hint}
          </p>

          {/* На телефоне карточка расчёта — под списком категорий, поэтому цена сразу под полем */}
          {results && (
            <div aria-live="polite" className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
              <span className="text-2xl font-bold text-amber-800 whitespace-nowrap">{formatCurrency(results.pricePerPlate)}</span>
              <span className="text-sm text-amber-800 whitespace-nowrap">{results.mrp.toLocaleString(NUMBER_LOCALE)} {mrpUnit}</span>
            </div>
          )}

          <h3 className="mt-6 text-sm font-medium text-gray-700 mb-3">{t('fancy-plates.selectCategory')}</h3>

          <div className="space-y-2">
            {plateCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => pickCategory(cat)}
                aria-pressed={selectedCategory === cat.id}
                className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all ${
                  selectedCategory === cat.id
                    ? 'border-amber-500 bg-amber-50'
                    : 'border-gray-100 hover:border-gray-200'
                }`}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{t(cat.labelKey)}</div>
                    <div className="text-xs text-gray-500">{t(cat.descKey)}</div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-3">
                    <div className="text-sm font-bold text-amber-700">{cat.mrp.toLocaleString(NUMBER_LOCALE)} {mrpUnit}</div>
                    <div className="text-xs text-gray-500 font-mono">{cat.example}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Quantity */}
          <div className="mt-4">
            <label htmlFor="plate-quantity" className="block text-sm font-medium text-gray-700 mb-2">{t('fancy-plates.quantity')}</label>
            <input
              id="plate-quantity"
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              min="1"
              max="10"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Right: results */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">
            <Calculator className="w-5 h-5 inline mr-2" />
            {t('fancy-plates.resultsTitle')}
          </h2>

          {results && selected ? (
            <div className="space-y-6">
              {/* Selected */}
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-sm text-gray-600 mb-1">{t('fancy-plates.category')}</div>
                <div className="font-semibold text-gray-900">{t(selected.labelKey)}</div>
                <div className="text-xs text-gray-500 mt-1">{t(selected.descKey)}</div>
                <div className="mt-2 inline-block bg-gray-200 px-3 py-1 rounded font-mono text-lg">{parsed.status === 'ok' ? parsed.text : selected.example}</div>
              </div>

              {/* Fee in MRP */}
              <div className="bg-amber-50 rounded-lg p-4 flex justify-between items-center">
                <div>
                  <div className="text-sm text-amber-600">{t('fancy-plates.feeInMRP')}</div>
                  <div className="text-xs text-amber-600">{`1 ${mrpUnit} = `}{formatCurrency(MRP)}</div>
                </div>
                <span className="text-2xl font-bold text-amber-700">{results.mrp.toLocaleString(NUMBER_LOCALE)} {mrpUnit}</span>
              </div>

              {/* Price per plate */}
              <div className="bg-gray-50 rounded-lg p-4 flex justify-between items-center">
                <span className="text-sm text-gray-600">{t('fancy-plates.feeInTenge')}</span>
                <span className="text-xl font-bold text-gray-900">{formatCurrency(results.pricePerPlate)}</span>
              </div>

              {/* Total */}
              <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg p-6 border border-amber-200">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-lg font-semibold text-amber-900">{t('fancy-plates.total')}</span>
                    {results.qty > 1 && (
                      <div className="text-xs text-amber-600">× {results.qty}</div>
                    )}
                  </div>
                  <span className="text-2xl font-bold text-amber-700">{formatCurrency(results.total)}</span>
                </div>
              </div>

              {/* Та же комбинация цифр с другими буквами */}
              {other && parsed.status === 'ok' && (
                <div className="bg-gray-50 rounded-lg p-4 flex justify-between items-center gap-3">
                  <span className="text-sm text-gray-600">
                    {t(sameLetters ? 'fancy-plates.withOtherLetters' : 'fancy-plates.withSameLetters', { digits: parsed.digits })}
                  </span>
                  <span className="font-semibold text-gray-900 whitespace-nowrap">{formatCurrency(PLATE_MRP[other] * MRP)}</span>
                </div>
              )}

              {/* Info */}
              <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
                <Info className="w-4 h-4 inline mr-1" />
                {t('fancy-plates.infoNote')}
              </div>
            </div>
          ) : (
            <p className="text-gray-600">{hint}</p>
          )}
        </div>
      </div>

      <NextSteps calculatorId="fancy-plates" />

      {/* Full table */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('fancy-plates.referenceTable')}</h3>
        <div className="table-scroll -mx-4 px-2 sm:mx-0 sm:px-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-1.5 sm:px-2 text-gray-600">{t('fancy-plates.category')}</th>
                <th className="text-left py-3 px-1.5 sm:px-2 text-gray-600">{t('fancy-plates.example')}</th>
                <th className="text-right py-3 px-1.5 sm:px-2 text-gray-600">{mrpUnit}</th>
                <th className="text-right py-3 px-1.5 sm:px-2 text-gray-600">{t('fancy-plates.amountTenge')}</th>
              </tr>
            </thead>
            <tbody>
              {plateCategories.map((cat) => (
                <tr
                  key={cat.id}
                  className={`border-b border-gray-50 cursor-pointer hover:bg-gray-50 ${selectedCategory === cat.id ? 'bg-amber-50' : ''}`}
                  onClick={() => pickCategory(cat)}
                >
                  <td className="py-2 px-1.5 sm:px-2">{t(cat.labelKey)}</td>
                  <td className="py-2 px-1.5 sm:px-2 font-mono text-gray-500">{cat.example}</td>
                  <td className="py-2 px-1.5 sm:px-2 text-right font-medium">{cat.mrp.toLocaleString(NUMBER_LOCALE)}</td>
                  <td className="py-2 px-1.5 sm:px-2 text-right">{formatCurrency(cat.mrp * MRP)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PageGuide guide={fancyPlatesGuide} />

      {/* Export */}
      <div className="mt-8">
        <ExportButtons data={generateExportData()} filename="fancy-plates" />
      </div>

      {/* FAQ */}
      <FAQSection
        items={[
          { question: t('fancy-plates.faq.q1'), answer: t('fancy-plates.faq.a1') },
          { question: t('fancy-plates.faq.q2'), answer: t('fancy-plates.faq.a2') },
          { question: t('fancy-plates.faq.q3'), answer: t('fancy-plates.faq.a3') },
          { question: t('fancy-plates.faq.q4'), answer: t('fancy-plates.faq.a4') },
          { question: t('fancy-plates.faq.q5'), answer: t('fancy-plates.faq.a5') },
          { question: t('fancy-plates.faq.q6'), answer: t('fancy-plates.faq.a6') },
          { question: t('fancy-plates.faq.q7'), answer: t('fancy-plates.faq.a7') },
        ]}
      
          sources={getSources('fancy-plates')}
        />

      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <EmbedWidget calculatorId="fancy-plates" calculatorTitle={t('fancy-plates.heading')} />
      <LastUpdated calculatorId="fancy-plates" />
    </div>
  );
}
