import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface TopNoteProps {
  /** Классы самой рамки: цвет, отступы, скругление */
  className: string;
  children: React.ReactNode;
}

/**
 * Справка или предупреждение НАД формой. На телефоне показывает две строки и
 * кнопку «Подробнее»: раньше такие рамки занимали 200–500 px, и до первого поля
 * приходилось листать полтора экрана. На широком экране видна целиком; текст
 * всегда остаётся в разметке. Для медицинских предупреждений не использовать —
 * они должны быть видны полностью (App Store 1.4.1).
 */
export function TopNote({ className, children }: TopNoteProps) {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const kk = i18n.language === 'kk';

  return (
    <div className={`${className} max-sm:mb-5 max-sm:p-4`}>
      <div
        className={open
          ? ''
          : 'max-h-16 overflow-hidden [mask-image:linear-gradient(to_bottom,#000_60%,transparent)] sm:max-h-none sm:[mask-image:none] print:max-h-none print:[mask-image:none]'}
      >
        {children}
      </div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="-mb-3 -mt-1 flex min-h-[44px] w-full items-center gap-1 text-sm font-medium text-gray-700 sm:hidden print:hidden"
      >
        <span>{open ? (kk ? 'Жию' : 'Свернуть') : (kk ? 'Толығырақ' : 'Подробнее')}</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
    </div>
  );
}
