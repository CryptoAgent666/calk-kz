import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Check, Delete } from 'lucide-react';
import { evaluate, formatExpr, formatNumber, pressKey, toExpr } from '../../utils/calcEngine';

interface HistoryItem { expr: string; value: number }

interface CalculatorPadProps {
  /** Главная: без строки научных клавиш и истории, ввод с клавиатуры — только при фокусе. */
  compact?: boolean;
}

type KeyDef = { key: string; label: string; aria?: string; kind?: 'op' | 'eq' | 'fn' };

/**
 * Обычный калькулятор (online-calculator и виджет на главной). Начальное состояние — «0»:
 * пререндер и первый клиентский рендер совпадают, история только в памяти вкладки.
 */
export default function CalculatorPad({ compact = false }: CalculatorPadProps) {
  const { t } = useTranslation('calculators');
  const [expr, setExpr] = useState('');
  // После «=» цифра начинает новое выражение, оператор продолжает от результата
  const [fresh, setFresh] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const preview = useMemo(() => evaluate(expr), [expr]);

  const press = useCallback((key: string) => {
    setCopied(false);
    if (key === 'C') { setExpr(''); setFresh(false); return; }
    if (key === '=') {
      const r = evaluate(expr);
      if (!r || !r.ok) return;
      const out = toExpr(r.value);
      if (out !== expr) setHistory((h) => [{ expr, value: r.value }, ...h].slice(0, 10));
      setExpr(out === '0' ? '' : out);
      setFresh(true);
      return;
    }
    setExpr((cur) => {
      const base = fresh && (/^\d$/.test(key) || key === '.' || key === '(' || key === '√') ? '' : cur;
      return pressKey(base, key);
    });
    setFresh(false);
  }, [expr, fresh]);

  // Клавиатура: на странице калькулятора — всегда (кроме полей ввода), на главной — при фокусе
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (compact && !rootRef.current?.contains(document.activeElement)) return;
      const map: Record<string, string> = {
        Enter: '=', '=': '=', Backspace: 'back', Escape: 'C', Delete: 'C',
        ',': '.', '.': '.', x: '*', X: '*', '*': '*', '/': '/', '+': '+', '-': '-',
        '%': '%', '(': '(', ')': ')',
      };
      const k = /^\d$/.test(e.key) ? e.key : map[e.key];
      if (!k) return;
      e.preventDefault();
      press(k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press, compact]);

  const shown = expr ? formatExpr(expr) : '0';
  const resultText = preview === null
    ? ''
    : preview.ok
      ? formatNumber(preview.value)
      : t(preview.error === 'div0' ? 'online-calculator.errorDiv0' : 'online-calculator.errorInvalid');

  const copy = () => {
    if (!preview || !preview.ok || typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(formatNumber(preview.value).replace(/\s/g, '')).then(() => setCopied(true));
  };

  const sci: KeyDef[] = [
    { key: '(', label: '(', kind: 'fn' },
    { key: ')', label: ')', kind: 'fn' },
    { key: '√', label: '√', aria: t('online-calculator.keySqrt'), kind: 'fn' },
    { key: '²', label: 'x²', aria: t('online-calculator.keySquare'), kind: 'fn' },
  ];
  const keys: KeyDef[] = [
    { key: 'C', label: 'C', aria: t('online-calculator.keyClear'), kind: 'fn' },
    { key: 'back', label: '⌫', aria: t('online-calculator.keyBack'), kind: 'fn' },
    { key: '%', label: '%', aria: t('online-calculator.keyPercent'), kind: 'fn' },
    { key: '/', label: '÷', aria: t('online-calculator.keyDivide'), kind: 'op' },
    { key: '7', label: '7' }, { key: '8', label: '8' }, { key: '9', label: '9' },
    { key: '*', label: '×', aria: t('online-calculator.keyMultiply'), kind: 'op' },
    { key: '4', label: '4' }, { key: '5', label: '5' }, { key: '6', label: '6' },
    { key: '-', label: '−', aria: t('online-calculator.keyMinus'), kind: 'op' },
    { key: '1', label: '1' }, { key: '2', label: '2' }, { key: '3', label: '3' },
    { key: '+', label: '+', aria: t('online-calculator.keyPlus'), kind: 'op' },
    { key: '±', label: '±', aria: t('online-calculator.keySign'), kind: 'fn' },
    { key: '0', label: '0' },
    { key: '.', label: ',', aria: t('online-calculator.keyDecimal') },
    { key: '=', label: '=', aria: t('online-calculator.keyEquals'), kind: 'eq' },
  ];

  const btn = (k: KeyDef) => (
    <button
      key={k.key}
      type="button"
      onClick={() => press(k.key)}
      aria-label={k.aria || k.label}
      className={`${compact ? 'h-11' : 'h-14'} rounded-lg text-lg font-medium select-none transition-colors active:scale-[0.97] ${
        k.kind === 'eq'
          ? 'bg-blue-600 text-white hover:bg-blue-700'
          : k.kind === 'op'
            ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
            : k.kind === 'fn'
              ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              : 'bg-white border border-gray-200 text-gray-900 hover:bg-gray-50'
      }`}
    >
      {k.key === 'back' ? <Delete className="w-5 h-5 mx-auto" aria-hidden="true" /> : k.label}
    </button>
  );

  return (
    <div ref={rootRef} tabIndex={compact ? 0 : -1} className="outline-none">
      <div className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 mb-3 text-right">
        <div className="text-gray-500 text-base min-h-[1.5rem] break-all" aria-label={t('online-calculator.exprLabel')}>
          {shown}
        </div>
        <div className="flex items-center justify-end gap-2">
          {!compact && preview?.ok && (
            <button
              type="button"
              onClick={copy}
              className="p-1.5 text-gray-400 hover:text-gray-600"
              aria-label={t('online-calculator.copy')}
              title={t('online-calculator.copy')}
            >
              {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
            </button>
          )}
          <output
            aria-live="polite"
            className={`${compact ? 'text-2xl' : 'text-3xl'} font-bold text-gray-900 min-h-[2.25rem] break-all ${preview && !preview.ok ? 'text-red-600 text-lg' : ''}`}
          >
            {resultText || (expr ? '' : '0')}
          </output>
        </div>
      </div>
      {!compact && <div className="grid grid-cols-4 gap-2 mb-2">{sci.map(btn)}</div>}
      <div className="grid grid-cols-4 gap-2">{keys.map(btn)}</div>

      {!compact && history.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">{t('online-calculator.historyTitle')}</h3>
          <ul className="space-y-1">
            {history.map((h, idx) => (
              <li key={`${idx}-${h.expr}`}>
                <button
                  type="button"
                  onClick={() => { setExpr(toExpr(h.value)); setFresh(true); }}
                  className="w-full flex justify-between gap-3 text-sm py-1 border-b border-gray-100 hover:bg-gray-50 text-left"
                >
                  <span className="text-gray-500 break-all">{formatExpr(h.expr)} =</span>
                  <span className="font-medium text-gray-900 whitespace-nowrap">{formatNumber(h.value)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
