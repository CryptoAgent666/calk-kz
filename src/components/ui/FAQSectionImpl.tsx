import { glueNumbers } from '../../utils/glueNumbers';
import React, { useState } from 'react';
import { ChevronDown, HelpCircle, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getMethodology } from '../../data/calculatorMethodology';
import { localizeLawUrl } from '../../utils/lawUrl';

interface FAQItem {
  question: string;
  answer: string | React.ReactNode;
}

export interface FAQSectionProps {
  title?: string;
  items: FAQItem[];
  defaultOpen?: number;
  sources?: { title: string; url: string }[];
}

export function FAQSection({
  title,
  items,
  defaultOpen,
  sources
}: FAQSectionProps) {
  const { t, i18n } = useTranslation('common');
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpen ?? null);
  const displayTitle = title || t('faq.title');

  const toggleItem = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <div className="mt-8 print:hidden">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-blue-100 rounded-xl">
            <HelpCircle className="w-6 h-6 text-blue-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">{displayTitle}</h2>
        </div>

        <div className="space-y-3">
          {items.map((item, index) => (
            <div
              key={index}
              className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm"
            >
              <button
                type="button"
                onClick={() => toggleItem(index)}
                aria-expanded={openIndex === index}
                className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-50 transition-colors"
              >
                <span className="font-medium text-gray-800 pr-4">{item.question}</span>
                <ChevronDown
                  className={`w-5 h-5 text-gray-500 flex-shrink-0 transition-transform duration-300 
                    ${openIndex === index ? 'rotate-180' : ''}`}
                />
              </button>

              {/* Высота — по содержимому (0fr → 1fr). Было max-h-96: на телефоне ответы
                  длиннее ~500 знаков обрезались, у 53 страниц (12.2026). */}
              <div
                className={`grid transition-all duration-300 ease-in-out
                  ${openIndex === index ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="px-4 py-3 text-gray-600 leading-relaxed border-t border-gray-100">
                    {typeof item.answer === 'string' ? glueNumbers(item.answer) : item.answer}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {sources && sources.length > 0 && (
          <div className="mt-6 pt-4 border-t border-blue-200">
            <p className="text-sm text-gray-500 mb-2 font-medium">{t('faq.officialSources')}</p>
            <div className="flex flex-wrap gap-2">
              {sources.map((source, index) => (
                <a
                  key={index}
                  href={localizeLawUrl(source.url, i18n.language)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 
                           hover:underline bg-white px-3 py-1 rounded-full border border-blue-200"
                >
                  {source.title}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Компонент для пошагового объяснения методологии
interface MethodologyStep {
  step: number;
  title: string;
  description: string;
  formula?: string;
}

export interface MethodologySectionProps {
  title?: string;
  /** Explicit steps (used by calculators that build steps from i18n directly). */
  steps?: MethodologyStep[];
  /** Calculator id — resolves localized steps from the methodology registry. */
  calculatorId?: string;
}

export function MethodologySection({
  title,
  steps,
  calculatorId
}: MethodologySectionProps) {
  const { t, i18n } = useTranslation('common');
  const [isExpanded, setIsExpanded] = useState(false);
  const displayTitle = title || t('faq.howCalculated');
  const lang = i18n.language === 'kk' ? 'kk' : 'ru';
  const resolvedSteps = steps ?? (calculatorId ? getMethodology(calculatorId, lang) : []);

  if (resolvedSteps.length === 0) return null;

  return (
    <div className="mt-6 print:hidden">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        className="flex min-h-[44px] items-center gap-2 text-left text-blue-600 hover:text-blue-800 font-medium transition-colors"
      >
        <span>{displayTitle}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
      </button>

      <div className={`grid transition-all duration-500 ${isExpanded ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="min-h-0 overflow-hidden">
        <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
          <div className="space-y-4">
            {resolvedSteps.map((step) => (
              <div key={step.step} className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                  {step.step}
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-800">{step.title}</h3>
                  <p className="text-gray-600 text-sm mt-1">{step.description}</p>
                  {step.formula && (
                    <code className="block mt-2 bg-white px-3 py-2 rounded-lg text-sm font-mono text-blue-800 border border-gray-200">
                      {step.formula}
                    </code>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
