import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import LocalizedLink from '../LocalizedLink';
import { getNextSteps } from '../../data/nextSteps';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * «Что посчитать дальше» — 2–3 ручные связки сразу под результатом (data/nextSteps.ts).
 * На /embed/ не показываем: виджет стоит на чужих сайтах. Клик — событие GA4 next_step_click.
 */
export function NextSteps({ calculatorId }: { calculatorId: string }) {
  const { t, i18n } = useTranslation(['calculators']);
  const { pathname } = useLocation();
  const steps = getNextSteps(calculatorId);
  if (steps.length === 0 || pathname.includes('/embed/')) return null;

  const lang = i18n.language === 'kk' ? 'kk' : 'ru';
  const heading = lang === 'kk' ? 'Тағы не есептеуге болады' : 'Что посчитать дальше';

  const track = (to: string, position: number) => {
    try {
      window.gtag?.('event', 'next_step_click', { from_calculator: calculatorId, to_calculator: to, position });
    } catch {
      /* аналитика не должна мешать переходу */
    }
  };

  return (
    <nav aria-label={heading} className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">{heading}</h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.id}>
            <LocalizedLink
              to={`/calculator/${s.id}/`}
              onClick={() => track(s.id, i + 1)}
              className="group flex w-full h-full items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 min-h-[44px] hover:border-blue-300 hover:bg-blue-50 transition-colors"
            >
              <span className="min-w-0">
                <span className="block font-medium text-gray-900 group-hover:text-blue-700 leading-snug">
                  {t(`${s.id}.title`)}
                </span>
                <span className="block text-sm text-gray-600 mt-0.5 leading-snug">{s[lang]}</span>
              </span>
              <ArrowRight className="w-4 h-4 flex-shrink-0 text-blue-600 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
            </LocalizedLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
