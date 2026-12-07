import { useEffect, useState } from 'react';

/**
 * Сколько пикселей снизу экрана занимает якорная реклама AdSense
 * (Auto ads → Anchor, «Bottom only», включена 04.12.2026) — вместе с язычком
 * «свернуть/развернуть», который торчит над слоем. 0 — якоря нет.
 *
 * Якорь — fixed-слой Google с z-index выше любого нашего: всё, что прижато
 * к низу экрана (плашка приложения, низ бокового меню), оказывается под ним
 * (390 px: свёрнутый якорь 119 px, раскрытый dynamic — 330–427 px).
 * Высота меняется на ходу (раскрыть/свернуть, смена креатива), а сворачивание
 * сдвигает слой вниз, не меняя его размера, — ResizeObserver этого не видит,
 * поэтому опрос раз в 0,5 с и только пока `active` (элемент на экране).
 */
const ANCHOR_GRIPPY_PX = 28;

export function measureBottomAdAnchor(): number {
  if (typeof window === 'undefined') return 0;
  const vh = window.innerHeight;
  let cover = 0;
  document.querySelectorAll<HTMLElement>('ins.adsbygoogle').forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    // Нижний якорь: начинается ниже верха экрана и заканчивается в нижней
    // половине (верхний якорь и полноэкранная виньетка сюда не попадают).
    if (r.height <= 0 || r.top <= 0 || r.top >= vh || r.bottom < vh / 2) return;
    cover = Math.max(cover, vh - r.top);
  });
  return cover > 0 ? Math.ceil(cover) + ANCHOR_GRIPPY_PX : 0;
}

export function useBottomAdAnchorOffset(active: boolean): number {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (!active) return;
    const measure = () => {
      const next = measureBottomAdAnchor();
      setOffset((prev) => (Math.abs(prev - next) > 2 ? next : prev));
    };
    measure();
    const timer = window.setInterval(measure, 500);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
    };
  }, [active]);

  return active ? offset : 0;
}
