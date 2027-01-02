import { useLayoutEffect, useRef, useState } from 'react';
import { GAP, cleanSum, showSum } from '../../utils/moneyText';

interface MoneyInputProps {
  id: string;
  /** Число строкой с точкой, без пробелов: «1160000.5». */
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  /** Поле в половину экрана: меньше отступы и шрифт, чтобы «3 600 000» помещалось при ширине 320. */
  compact?: boolean;
}

/** Поле для суммы в тенге: разбивает число на тысячи прямо во время набора и не сбивает курсор. */
export function MoneyInput({ id, value, onChange, invalid = false, placeholder, ariaLabel, className = '', compact = false }: MoneyInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  // Сколько цифр и запятых должно остаться слева от курсора; null — курсор в конце.
  const caret = useRef<{ left: number | null } | null>(null);
  const [, redraw] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    const wanted = caret.current;
    caret.current = null;
    if (!el || !wanted || document.activeElement !== el) return;
    let position = el.value.length;
    if (wanted.left !== null) {
      position = 0;
      for (let seen = 0; position < el.value.length && seen < wanted.left; position += 1) {
        if (el.value[position] !== GAP) seen += 1;
      }
    }
    el.setSelectionRange(position, position);
  });

  return (
    <div className={`relative ${className}`}>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={showSum(value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid ? true : undefined}
        onChange={(e) => {
          const el = e.target;
          const at = el.selectionStart ?? el.value.length;
          caret.current = { left: at >= el.value.length ? null : el.value.slice(0, at).replace(/[^\d.,]/g, '').length };
          redraw((n) => n + 1); // лишний символ не меняет value, но курсор всё равно надо вернуть на место
          onChange(cleanSum(el.value));
        }}
        className={`w-full rounded-lg border ${compact ? 'h-[54px] pl-3 pr-7 text-base' : 'py-3 pl-4 pr-10 text-lg'} font-semibold text-gray-900 placeholder:text-base placeholder:font-normal focus:border-transparent focus:outline-none focus:ring-2 ${
          invalid ? 'border-red-300 bg-red-50 focus:ring-red-500' : 'border-gray-300 focus:ring-green-500'
        }`}
      />
      <span className={`pointer-events-none absolute inset-y-0 right-0 flex items-center text-gray-500 ${compact ? 'pr-2.5' : 'pr-4'}`} aria-hidden="true">₸</span>
    </div>
  );
}
