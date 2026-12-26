import { Suspense } from 'react';
import { useLazyWithoutSuspense } from '../utils/lazyReady';
import { useTranslation } from 'react-i18next';
import { calculatorCategories } from '../data/calculators';
import { useLocalizedNavigate } from '../hooks/useLocalizedNavigate';
import { ArrowLeft } from 'lucide-react';
import RelatedCalculators from './RelatedCalculators';
import Breadcrumbs from './Breadcrumbs';
import NotFoundPage from './NotFoundPage';
import { DataFreshnessBadge } from './ui/DataFreshnessBadge';
import { FavoriteButton } from './ui/FavoriteButton';
import { ReminderButton } from './ui/ReminderButton';

interface CalculatorViewProps {
  calculatorId: string;
  onBackClick: () => void;
  onCalculatorClick: (calculatorId: string) => void;
}

export default function CalculatorView({ calculatorId, onBackClick, onCalculatorClick }: CalculatorViewProps) {
  const { t } = useTranslation(['common', 'categories', 'calculators']);
  const navigate = useLocalizedNavigate();

  const lazyComponent = calculatorCategories
    .flatMap(cat => cat.calculators)
    .find(calc => calc.id === calculatorId)?.component;
  // Хук обязан вызываться до ранних return (правила хуков)
  const skipSuspense = useLazyWithoutSuspense(lazyComponent, calculatorId);

  // Найти калькулятор по ID
  let calculator = null;
  let category = null;
  for (const cat of calculatorCategories) {
    const found = cat.calculators.find(calc => calc.id === calculatorId);
    if (found) {
      calculator = found;
      category = cat;
      break;
    }
  }

  if (!calculator) {
    return <NotFoundPage onNavigateHome={() => navigate('/')} />;
  }

  const CalculatorComponent = calculator.component;
  const categoryPath = `/category/${category!.id}/`;
  // Пришли сразу на калькулятор (поиск, ссылка, уведомление): в истории сайта ещё
  // ничего нет, navigate(-1) увёл бы с сайта или не сделал бы ничего (новая вкладка).
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) onBackClick();
    else navigate(categoryPath);
  };
  const CalculatorSkeleton = () => (
    <div className="min-h-[1100px]">
      <div className="space-y-6 animate-pulse">
        <div className="h-6 w-56 bg-gray-200 rounded" />
        <div className="grid lg:grid-cols-3 gap-6 lg:gap-8">
          <div className="h-64 bg-white rounded-xl border border-gray-100 shadow-sm" />
          <div className="h-64 bg-white rounded-xl border border-gray-100 shadow-sm" />
          <div className="h-64 bg-white rounded-xl border border-gray-100 shadow-sm hidden lg:block" />
        </div>
        <div className="h-72 bg-white rounded-xl border border-gray-100 shadow-sm" />
      </div>
    </div>
  );

  return (
    <div>
      <div>
        {/* Одна строка: «Назад» и поводы вернуться — избранное (сайт и приложение) и
            ежемесячное напоминание (только приложение, появляется после маунта).
            Колокольчик стоит слева от звезды и на телефоне без подписи — строка не
            переносится и звезда не сдвигается, когда он появится. */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goBack}
            className="flex min-h-[44px] items-center space-x-2 pr-2 text-blue-600 hover:text-blue-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('common:calculator.back')}</span>
          </button>
          <div className="flex items-center gap-2">
            <ReminderButton calculatorId={calculator.id} />
            <FavoriteButton calculatorId={calculator.id} />
          </div>
        </div>

        {category && (
          <Breadcrumbs
            items={[
              { label: t(`categories:${category.id}.title`), path: categoryPath },
              { label: t(`calculators:${calculator.id}.title`) }
            ]}
          />
        )}
      </div>

      {/* Бейдж актуальности данных (E-E-A-T) — на всех калькуляторах разом */}
      <DataFreshnessBadge categoryId={category?.id} calculatorId={calculator.id} />

      {/* Без обёртки, если чанк уже прогрет (см. utils/lazyReady): Suspense в
          дереве не гидратируется поверх пререндеренного HTML. */}
      {skipSuspense ? (
        <CalculatorComponent />
      ) : (
        <Suspense fallback={<CalculatorSkeleton />}>
          <CalculatorComponent />
        </Suspense>
      )}

      <RelatedCalculators
        currentCalculatorId={calculatorId}
        onCalculatorClick={onCalculatorClick}
      />
    </div>
  );
}