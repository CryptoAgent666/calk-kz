import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Home } from 'lucide-react';
import LocalizedLink from './LocalizedLink';

interface BreadcrumbItem {
  label: string;
  path?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export default function Breadcrumbs({ items }: BreadcrumbsProps) {
  const { t } = useTranslation('common');

  return (
    <nav aria-label="Breadcrumb" className="mb-3">
      <ol className="flex items-center gap-x-2 text-sm sm:flex-wrap">
        <li className="flex items-center">
          <LocalizedLink
            to="/"
            className="flex min-h-[44px] items-center text-gray-500 hover:text-blue-600 transition-colors"
            aria-label={t('navigation.homePage')}
          >
            <Home className="w-4 h-4" />
          </LocalizedLink>
        </li>

        {items.map((item, index) => (
          // Текущая страница на телефоне не нужна: сразу под крошками стоит её заголовок,
          // а вторая строка отодвигала калькулятор вниз.
          <li key={index} className={`min-w-0 items-center gap-x-2 ${index === items.length - 1 ? 'hidden sm:flex' : 'flex'}`}>
            <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
            {item.path && index < items.length - 1 ? (
              <LocalizedLink
                to={item.path}
                className="flex min-h-[44px] min-w-0 items-center text-gray-500 hover:text-blue-600 transition-colors"
              >
                <span className="truncate">{item.label}</span>
              </LocalizedLink>
            ) : (
              <span className="text-gray-900 font-medium" aria-current="page">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
