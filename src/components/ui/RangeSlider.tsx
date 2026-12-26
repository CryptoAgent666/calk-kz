import React, { useCallback, useMemo } from 'react';
import { decimalComma } from '../../utils/localeFormat';

interface RangeSliderProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  label?: string;
  /** Доступное имя, если подпись выведена снаружи компонента */
  ariaLabel?: string;
  formatValue?: (value: number) => string;
  showMinMax?: boolean;
  showValue?: boolean;
  color?: string;
  disabled?: boolean;
}

/**
 * #RRGGBB + прозрачность → строка ровно в той форме, в которой браузер
 * сериализует цвет в DOM (rgba(r, g, b, a)). Алфа-хекс (`#3b82f620`) при
 * пререндере превращался браузером в rgba(...), а клиент писал hex — React
 * ругался «Prop `style` did not match» на каждом слайдере.
 */
function hexWithAlpha(hex: string, alphaByte: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  const [r, g, b] = [m[1], m[2], m[3]].map(x => parseInt(x, 16));
  // Chrome печатает алфу с точностью до трёх значащих цифр (32/255 → 0.125)
  const a = Math.round((alphaByte / 255) * 1000) / 1000;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/** #RRGGBB → rgb(r, g, b) — форма, в которой браузер сериализует цвет в DOM. */
function hexToRgb(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  const [r, g, b] = [m[1], m[2], m[3]].map(x => parseInt(x, 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Тот же оттенок, затемнённый до контраста 4,5 на своей светлой подложке: жёлтые и голубые числа не читались (1,8–2,5). */
function readableText(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  const rgb = [m[1], m[2], m[3]].map(x => parseInt(x, 16));
  const lum = (c: number[]) => {
    const [r, g, b] = c.map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const bg = lum(rgb.map(v => 255 + (v - 255) * (0x20 / 255)));
  let k = 1;
  let out = rgb;
  while (k > 0.3 && (bg + 0.05) / (lum(out) + 0.05) < 4.6) {
    k -= 0.02;
    out = rgb.map(v => Math.round(v * k));
  }
  return `rgb(${out[0]}, ${out[1]}, ${out[2]})`;
}

export function RangeSlider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  ariaLabel,
  formatValue: formatRaw = (v) => v.toString(),
  showMinMax = true,
  showValue = true,
  color = '#0ea5e9',
  disabled = false
}: RangeSliderProps) {
  const formatValue = (v: number) => decimalComma(formatRaw(v));
  const safeValue = useMemo(() => {
    const numericValue = Number.isFinite(value) ? value : min;
    return Math.min(Math.max(numericValue, min), max);
  }, [value, min, max]);

  const percentage = useMemo(() => {
    const range = max - min;
    if (range <= 0) {
      return 0;
    }
    return ((safeValue - min) / range) * 100;
  }, [safeValue, min, max]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(Number(e.target.value));
  }, [onChange]);

  return (
    <div className={`w-full ${disabled ? 'opacity-50' : ''}`}>
      {(label || showValue) && (
        <div className="flex justify-between items-center gap-3 mb-3">
          {label && (
            <label className="text-sm font-medium text-gray-700">{label}</label>
          )}
          {showValue && (
            <span 
              className="flex-shrink-0 whitespace-nowrap text-sm font-semibold px-2 py-1 rounded-md"
              style={{ backgroundColor: hexWithAlpha(color, 0x20), color: readableText(color) }}
            >
              {formatValue(safeValue)}
            </span>
          )}
        </div>
      )}
      
      {/* Дорожка нарисована отдельно, а сам ползунок прозрачный и выше неё: раньше
          попасть надо было в полоску 8 px. Вертикальная прокрутка пальцем по нему работает. */}
      <div className="relative h-2">
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-lg"
          style={{
            background: `linear-gradient(to right, ${color} 0%, ${color} ${percentage}%, #e5e7eb ${percentage}%, #e5e7eb 100%)`
          }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeValue}
          onChange={handleChange}
          disabled={disabled}
          // Подпись <label> выше не связана с полем (useId не годится: снимок
          // пререндера делается createRoot, и id разошлись бы при гидратации)
          aria-label={ariaLabel ?? label}
          aria-valuetext={formatValue(safeValue)}
          className="range-thumb absolute left-0 top-1/2 h-9 w-full -translate-y-1/2 cursor-pointer appearance-none
                     bg-transparent focus:outline-none disabled:cursor-not-allowed"
          style={{ color: hexToRgb(color) }}
        />
      </div>
      
      {showMinMax && (
        <div className="flex justify-between mt-3">
          <span className="text-xs text-gray-500">{formatValue(min)}</span>
          <span className="text-xs text-gray-500">{formatValue(max)}</span>
        </div>
      )}
    </div>
  );
}

// Двойной слайдер для диапазона
interface DualRangeSliderProps {
  minValue: number;
  maxValue: number;
  onMinChange: (value: number) => void;
  onMaxChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  label?: string;
  formatValue?: (value: number) => string;
  color?: string;
}

export function DualRangeSlider({
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  min,
  max,
  step = 1,
  label,
  formatValue: formatRaw = (v) => v.toString(),
  color = '#0ea5e9'
}: DualRangeSliderProps) {
  const formatValue = (v: number) => decimalComma(formatRaw(v));
  const minPercentage = ((minValue - min) / (max - min)) * 100;
  const maxPercentage = ((maxValue - min) / (max - min)) * 100;

  return (
    <div className="w-full">
      {label && (
        <div className="flex justify-between items-center gap-3 mb-3">
          <label className="text-sm font-medium text-gray-700">{label}</label>
          <span 
            className="flex-shrink-0 whitespace-nowrap text-sm font-semibold px-2 py-1 rounded-md"
            style={{ backgroundColor: hexWithAlpha(color, 0x20), color: readableText(color) }}
          >
            {formatValue(minValue)} — {formatValue(maxValue)}
          </span>
        </div>
      )}
      
      <div className="relative h-2">
        {/* Track background */}
        <div className="absolute w-full h-2 bg-gray-200 rounded-lg" />
        
        {/* Selected range */}
        <div 
          className="absolute h-2 rounded-lg"
          style={{
            left: `${minPercentage}%`,
            width: `${maxPercentage - minPercentage}%`,
            backgroundColor: hexToRgb(color)
          }}
        />
        
        {/* Min slider */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={minValue}
          onChange={(e) => {
            const newValue = Number(e.target.value);
            if (newValue <= maxValue) {
              onMinChange(newValue);
            }
          }}
          className="absolute w-full h-2 bg-transparent appearance-none cursor-pointer pointer-events-none
                     [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-4 
                     [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full 
                     [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-md
                     [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:appearance-none
                     [&::-webkit-slider-thumb]:cursor-pointer"
          style={{
            // @ts-ignore
            '--tw-border-opacity': 1,
            borderColor: color
          }}
        />
        
        {/* Max slider */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={maxValue}
          onChange={(e) => {
            const newValue = Number(e.target.value);
            if (newValue >= minValue) {
              onMaxChange(newValue);
            }
          }}
          className="absolute w-full h-2 bg-transparent appearance-none cursor-pointer pointer-events-none
                     [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-4 
                     [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full 
                     [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-md
                     [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:appearance-none
                     [&::-webkit-slider-thumb]:cursor-pointer"
        />
      </div>
      
      <div className="flex justify-between mt-2">
        <span className="text-xs text-gray-500">{formatValue(min)}</span>
        <span className="text-xs text-gray-500">{formatValue(max)}</span>
      </div>
    </div>
  );
}

export default RangeSlider;



