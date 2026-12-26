import { useState, useMemo } from 'react';
import { ArrowLeftRight, Calculator, Info } from 'lucide-react';
import SharePrintButtons from '../SharePrintButtons';
import { useTranslation } from 'react-i18next';
import { RangeSlider } from '../ui/RangeSlider';
import { ExportButtons } from '../ui/ExportButtons';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { MRP, MZP, MRP_BY_YEAR, MZP_BY_YEAR, BUDGET_YEAR } from '../../data/budgetConstants';
import { PageGuide } from '../ui/PageGuide';
import { mrpConverterGuide } from '../../data/guides/mrp-converter';
import { NextSteps } from '../ui/NextSteps';
import LocalizedLink from '../LocalizedLink';
import { MRP_AMOUNTS, mrpSlug } from '../../data/mrpAmounts';

/**
 * МРП/МЗП-конвертер: N МРП (МЗП) → тенге и обратно. SEO-страница под запросы
 * «10 МРП в тенге», «сколько 30 МРП» и т.п. Значения — закон о бюджете текущего
 * года (data/budgetConstants); история — оттуда же, последние 5 лет (с 2023 при 2027).
 */
const HISTORY: { year: number; mrp: number; mzp: number }[] = [0, 1, 2, 3, 4]
  .map((back) => BUDGET_YEAR - back)
  .filter((year) => MRP_BY_YEAR[year] != null && MZP_BY_YEAR[year] != null)
  .map((year) => ({ year, mrp: MRP_BY_YEAR[year], mzp: MZP_BY_YEAR[year] }));
// Справочная таблица: прошлый и текущий год рядом (люди ищут «200 мрп в тенге» и сравнивают).
const CURRENT_YEAR = BUDGET_YEAR;
const TABLE_YEARS = [BUDGET_YEAR - 1, BUDGET_YEAR].filter((y) => MRP_BY_YEAR[y] != null && MZP_BY_YEAR[y] != null);
const YEAR_RATES: Record<number, { mrp: number; mzp: number }> = Object.fromEntries(
  TABLE_YEARS.map((y) => [y, { mrp: MRP_BY_YEAR[y], mzp: MZP_BY_YEAR[y] }])
);
// Частые значения — по запросам «N мрп в тенге» в Search Console (03.12.2026: 200, 20, 100,
// 1000, 50, 10, 1, 2000, 1600…): штрафы, пошлины, вычеты, лимиты. МЗП — кратности для пособий.
const COMMON_MRP = [0.5, 1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 80, 100, 160, 200, 300, 360, 500, 1000, 1600, 2000, 5000, 8500, 20000];
const COMMON_MZP = [1, 2, 3, 4, 5, 7, 10, 15, 20, 25];
// Суммы, у которых есть своя страница «N МРП в тенге» (/mrp/<slug>/) — в таблице ссылкой.
const MRP_PAGES = new Set(MRP_AMOUNTS.map((a) => a.n));

type Unit = 'mrp' | 'mzp';
type Direction = 'toKzt' | 'fromKzt';

export default function MrpConverterCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [amount, setAmount] = useState<string>('10');
  const [unit, setUnit] = useState<Unit>('mrp');
  const [direction, setDirection] = useState<Direction>('toKzt');

  const rate = unit === 'mrp' ? MRP : MZP;
  const yearLabel = `${BUDGET_YEAR} ${i18n.language === 'kk' ? 'жыл' : 'год'}`;

  // Синхронный расчёт (не useState+useEffect): пререндер сохраняет страницу с
  // числами, и первый клиентский рендер обязан выдать те же числа — иначе
  // гидратация падает (#418/#425). См. эталонный рефакторинг BMICalculator.
  const result = useMemo(
    () => {
      const a = parseFloat(amount) || 0;
      return direction === 'toKzt' ? a * rate : a / rate;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [amount, unit, direction, rate]
  );

  const fmt = (n: number) => n.toLocaleString('ru-KZ', { maximumFractionDigits: 2 });
  // Перевод тенге в МРП/МЗП даёт доли единицы — показываем до 4 знаков, иначе 10 ₸ = «0 МРП».
  const fmtUnits = (n: number) => n.toLocaleString('ru-KZ', { maximumFractionDigits: 4 });
  const commonValues = unit === 'mrp' ? COMMON_MRP : COMMON_MZP;

  // При смене направления пересчитываем введённое значение, чтобы пара оставалась равной
  // (10 МРП → 46 930 ₸ в 2027), а не превращалась в «10 ₸ = 0,0023 МРП».
  const switchDirection = (d: Direction) => {
    if (d === direction) return;
    const a = parseFloat(amount) || 0;
    setAmount(String(d === 'fromKzt' ? Math.round(a * rate) : Math.round((a / rate) * 100) / 100));
    setDirection(d);
  };
  const unitName = t(`mrp-converter.unit_${unit}`);

  const generateExportData = () => {
    const a = parseFloat(amount) || 0;
    if (a <= 0) return '';
    return direction === 'toKzt'
      ? `${fmt(a)} ${unitName} = ${fmt(result)}\u00A0₸ (${yearLabel})`
      : `${fmt(a)}\u00A0₸ = ${fmtUnits(result)} ${unitName} (${yearLabel})`;
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <ArrowLeftRight className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('mrp-converter.heading')}</h1>
            <p className="text-gray-600">{t('mrp-converter.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="mrp-converter" />
      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('mrp-converter.parameters')}</h2>
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-2">
              {(['mrp', 'mzp'] as Unit[]).map((u) => (
                <button
                  key={u}
                  onClick={() => setUnit(u)}
                  className={`px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                    unit === u ? 'border-cyan-500 bg-cyan-50 text-cyan-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {t(`mrp-converter.unit_${u}`)} — {fmt(u === 'mrp' ? MRP : MZP)}&nbsp;₸
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['toKzt', 'fromKzt'] as Direction[]).map((d) => (
                <button
                  key={d}
                  onClick={() => switchDirection(d)}
                  className={`px-4 py-2.5 rounded-lg border text-xs font-medium transition-colors ${
                    direction === d ? 'border-cyan-500 bg-cyan-50 text-cyan-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {t(`mrp-converter.dir_${d}`, { unit: unitName })}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="mrp-converter-f1" className="block text-sm font-medium text-gray-700 mb-2">
                {direction === 'toKzt' ? t('mrp-converter.amountUnits', { unit: unitName }) : t('mrp-converter.amountKzt')}
              </label>
              <RangeSlider ariaLabel={direction === 'toKzt' ? t('mrp-converter.amountUnits', { unit: unitName }) : t('mrp-converter.amountKzt')}
                value={parseFloat(amount) || 0}
                onChange={(v) => setAmount(String(v))}
                min={1}
                max={direction === 'toKzt' ? 1000 : 5000000}
                step={direction === 'toKzt' ? 1 : 1000}
                formatValue={(v) => fmt(v)}
                color="#06b6d4"
              />
              <input id="mrp-converter-f1"
                type="number" value={amount} onChange={(e) => setAmount(e.target.value)}
                className="w-full mt-3 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-colors"
              />
            </div>

            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <p className="text-blue-800 text-sm">{t('mrp-converter.lawNote')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">{t('mrp-converter.results')}</h2>
          <div className="flex justify-between items-center py-4 bg-gradient-to-r from-cyan-50 to-blue-50 rounded-lg px-4 mb-6">
            <span className="text-lg font-semibold text-gray-900">
              {fmt(parseFloat(amount) || 0)} {direction === 'toKzt' ? unitName : '₸'}
            </span>
            <div className="flex items-center space-x-2">
              <Calculator className="w-5 h-5 text-cyan-600" />
              <span className="text-2xl font-bold text-cyan-700">
                {direction === 'toKzt' ? `${fmt(result)}\u00A0₸` : `${fmtUnits(result)} ${unitName}`}
              </span>
            </div>
          </div>

          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            {t('mrp-converter.tableTitle', { unit: unitName, years: TABLE_YEARS.join(i18n.language === 'kk' ? ' және ' : ' и ') })}
          </h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="py-1.5 pr-2 font-medium">{unitName}</th>
                {TABLE_YEARS.map((y) => (
                  <th key={y} className="py-1.5 pl-2 font-medium text-right">
                    {y > CURRENT_YEAR ? t('mrp-converter.colFrom', { year: y }) : y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {commonValues.map((n) => (
                <tr key={n} className="border-b border-gray-100">
                  <td className="py-1 pr-2 text-gray-600">
                    {unit === 'mrp' && MRP_PAGES.has(n) ? (
                      <LocalizedLink to={`/mrp/${mrpSlug(n)}/`} className="text-cyan-700 hover:text-cyan-900 underline decoration-cyan-200 underline-offset-2">
                        {fmt(n)} {unitName}
                      </LocalizedLink>
                    ) : (
                      <>{fmt(n)} {unitName}</>
                    )}
                  </td>
                  {TABLE_YEARS.map((y) => (
                    <td key={y} className={`py-1 pl-2 text-right ${y === CURRENT_YEAR ? 'font-medium text-gray-900' : 'text-gray-700'}`}>
                      {fmt(n * YEAR_RATES[y][unit])}&nbsp;₸
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <h3 className="text-sm font-semibold text-gray-700 mt-6 mb-3">{t('mrp-converter.historyTitle')}</h3>
          <div className="space-y-1.5">
            {HISTORY.map((h) => (
              <div key={h.year} className="flex justify-between border-b border-gray-100 py-1 text-sm">
                <span className="text-gray-600">{h.year}</span>
                <span className="text-gray-900">{t('mrp-converter.unit_mrp')} {fmt(h.mrp)}&nbsp;₸ · {t('mrp-converter.unit_mzp')} {fmt(h.mzp)}&nbsp;₸</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {result > 0 && (
        <div className="mt-8">
          <SharePrintButtons
            title={t('mrp-converter.exportTitle')}
            description={t('mrp-converter.exportDescription')}
            results={generateExportData()}
            disabled={!generateExportData()}
          />
        </div>
      )}
      {result > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: t('mrp-converter.export.title'),
              subtitle: generateExportData(),
              sections: [{
                title: t('mrp-converter.export.results'),
                data: [
                  { label: `${fmt(parseFloat(amount) || 0)} ${direction === 'toKzt' ? unitName : '₸'}`, value: `${fmt(result)} ${direction === 'toKzt' ? '₸' : unitName}` },
                  { label: t('mrp-converter.unit_mrp'), value: `${fmt(MRP)}\u00A0₸` },
                  { label: t('mrp-converter.unit_mzp'), value: `${fmt(MZP)}\u00A0₸` },
                ],
              }],
              footer: t('mrp-converter.export.footer'),
            }}
            filename="mrp-converter"
          />
        </div>
      )}

      <NextSteps calculatorId="mrp-converter" />

      <PageGuide guide={mrpConverterGuide} />
      <CalculatorExamples calculatorId="mrp-converter" />
      <MethodologySection calculatorId="mrp-converter" />
      <FAQSection
        items={[1, 2, 3, 4, 5].map((n) => ({ question: t(`mrp-converter.faq.q${n}`), answer: t(`mrp-converter.faq.a${n}`) }))}
        sources={[
          { title: i18n.language === 'kk' ? '2027–2029 жылдарға арналған бюджет туралы заң № 14-I (АЕК/ЕТЖ)' : 'Закон о бюджете на 2027–2029 годы № 14-I (МРП/МЗП)', url: 'https://adilet.zan.kz/rus/docs/Z2600000014' },
          { title: i18n.language === 'kk' ? '2026–2028 жылдарға арналған бюджет туралы заң (2026 жылғы мәндер)' : 'Закон о бюджете на 2026–2028 годы (значения 2026)', url: 'https://adilet.zan.kz/rus/docs/Z2500000239' },
        ]}
      />
      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <EmbedWidget calculatorId="mrp-converter" calculatorTitle={t('mrp-converter.heading')} />
      <LastUpdated calculatorId="mrp-converter" />
    </div>
  );
}
