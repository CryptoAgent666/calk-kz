import { useTranslation } from 'react-i18next';
import { Calculator, Keyboard } from 'lucide-react';
import CalculatorPad from '../ui/CalculatorPad';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import LocalizedLink from '../LocalizedLink';

/**
 * Обычный онлайн-калькулятор. Запросы «калькулятор», «калкулатор», «онлайн калькулятор»
 * (~51 тыс. показов за 90 дней на 03.12.2026) приводили на главную-каталог на 6–7 месте:
 * человек искал сам калькулятор, а получал список. Движок — utils/calcEngine.
 */
const RELATED = ['percentage', 'discount', 'number-to-words', 'mrp-converter', 'vat', 'salary'];

export default function OnlineCalculator() {
  const { t } = useTranslation('calculators');

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <Calculator className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('online-calculator.heading')}</h1>
            <p className="text-gray-600">{t('online-calculator.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="online-calculator" />
      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6">
          <CalculatorPad />
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">{t('online-calculator.howTitle')}</h2>
            <ul className="space-y-2 text-sm text-gray-700">
              {[1, 2, 3, 4].map((n) => (
                <li key={n} className="flex gap-2">
                  <span className="text-blue-600 font-semibold">•</span>
                  <span>{t(`online-calculator.how${n}`)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-start gap-2 mt-4 text-sm text-gray-600 bg-blue-50 rounded-lg p-3">
              <Keyboard className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
              <span>{t('online-calculator.keyboardHint')}</span>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">{t('online-calculator.relatedTitle')}</h2>
            <div className="grid grid-cols-2 gap-2">
              {RELATED.map((id) => (
                <LocalizedLink
                  key={id}
                  to={`/calculator/${id}`}
                  className="text-sm px-3 py-2 rounded-lg border border-gray-200 text-gray-700 hover:border-blue-300 hover:bg-blue-50"
                >
                  {t(`${id}.title`)}
                </LocalizedLink>
              ))}
            </div>
          </div>
        </div>
      </div>

      <FAQSection
        items={[1, 2, 3, 4, 5].map((n) => ({ question: t(`online-calculator.faq.q${n}`), answer: t(`online-calculator.faq.a${n}`) }))}
      />
      <ExpertBlock />
      <EmbedWidget calculatorId="online-calculator" calculatorTitle={t('online-calculator.heading')} />
      <LastUpdated calculatorId="online-calculator" />
    </div>
  );
}
