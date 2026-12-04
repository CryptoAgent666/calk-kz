import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { X, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isScreenshotMode } from '../../utils/screenshotMode';

/**
 * Ненавязчивое предложение скачать приложение — ТОЛЬКО в мобильном браузере
 * (не в самом приложении, не на десктопе). Определяет платформу по UA и ведёт
 * в нужный стор. Пич: калькуляторы работают офлайн (проверено — весь расчётный
 * JS зашит в бандл), рекламу можно отключить покупкой.
 *
 * Ненавязчивость: показ через 5 c после загрузки, крестик глушит на 14 дней,
 * тап «Скачать» — тоже снооз (не долбить вернувшихся).
 */
const SNOOZE_KEY = 'calk_appinstall_snooze_ts';
const SNOOZE_MS = 14 * 24 * 3600 * 1000;
const SHOW_DELAY_MS = 5000;

const STORE_URL = {
  ios: 'https://apps.apple.com/kz/app/calk-kz/id6770814234',
  android: 'https://play.google.com/store/apps/details?id=calk.kz',
} as const;

type MobilePlatform = keyof typeof STORE_URL;

/**
 * Сколько пикселей снизу занимает якорная реклама AdSense (Auto ads → Anchor,
 * «Bottom only», включена 04.12.2026). Это fixed-слой Google с z-index выше
 * нашего: без подъёма он ложился поверх карточки вместе с кнопкой «Скачать»
 * (390 px: свёрнутый якорь 119 px, раскрытый dynamic — 330–427 px).
 * Высота меняется на ходу (раскрыть/свернуть, смена креатива), а сворачивание
 * сдвигает слой вниз, не меняя его размера, — ResizeObserver этого не видит,
 * поэтому опрос раз в 0,5 с и только пока карточка на экране.
 */
const ANCHOR_GRIPPY_PX = 28; // язычок «свернуть/развернуть» торчит над слоем

function useBottomAdAnchorOffset(active: boolean): number {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (!active) return;
    const measure = () => {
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
      const next = cover > 0 ? Math.ceil(cover) + ANCHOR_GRIPPY_PX : 0;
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

  return offset;
}

function getMobilePlatform(): MobilePlatform | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  // iPadOS 13+ Safari по умолчанию запрашивает «десктопный» сайт и
  // представляется Macintosh — строки «iPad» в UA НЕТ, поэтому проверка выше
  // его не ловит и владельцы iPad предложения не видели вовсе. Отличаем от
  // настоящего Mac по тач-поинтам: у Mac их 0, у iPad — 5.
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return null;
}

export function AppInstallPrompt() {
  const { t } = useTranslation('common');
  const [visible, setVisible] = useState(false);
  const [platform] = useState(getMobilePlatform);
  const adAnchorOffset = useBottomAdAnchorOffset(visible);

  useEffect(() => {
    // Не в приложении, не в режиме скриншотов, только мобильный браузер.
    if (Capacitor.isNativePlatform() || isScreenshotMode() || !platform) return;
    let snoozedAt = 0;
    try { snoozedAt = Number(localStorage.getItem(SNOOZE_KEY) || '0'); } catch { /* ignore */ }
    if (snoozedAt && Date.now() - snoozedAt < SNOOZE_MS) return;
    const timer = setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [platform]);

  if (!visible || !platform) return null;

  const snooze = () => {
    try { localStorage.setItem(SNOOZE_KEY, String(Date.now())); } catch { /* ignore */ }
    setVisible(false);
  };
  const install = () => {
    snooze();
    window.open(STORE_URL[platform], '_blank', 'noopener');
  };

  /*
   * Центрирование через inset-x-0 + mx-auto, а НЕ через left-1/2 и
   * -translate-x-1/2: анимация calk-slide-up объявлена с fill-mode both и
   * держит на элементе собственный transform: translateY(0) после завершения.
   * Он перекрывает любой transform из классов, поэтому -translate-x-1/2 не
   * применялся вовсе — карточка вставала левым краем по центру экрана и
   * вылезала за правую границу на 165 px при ширине 375 px (обрезало иконку,
   * заголовок и кнопку «Скачать»).
   */
  return (
    <div
      className="calk-slide-up fixed inset-x-0 z-[55] mx-auto w-[94%] max-w-md rounded-2xl border border-gray-200 bg-white p-4 shadow-2xl"
      style={{
        // Есть нижний якорь AdSense — встаём над ним (он сам занимает
        // safe-area), нет — обычный отступ от края.
        bottom: adAnchorOffset > 0
          ? `${adAnchorOffset + 8}px`
          : 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        transition: 'bottom 0.2s ease-out',
      }}
      role="region"
      aria-label={t('appInstall.title')}
    >
      <button
        onClick={snooze}
        aria-label={t('appInstall.close')}
        className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-3">
        <img
          src="/icon-192.png"
          alt="Calk.kz"
          width={48}
          height={48}
          className="h-12 w-12 flex-shrink-0 rounded-xl shadow-sm"
          loading="lazy"
          decoding="async"
        />
        {/* pr-10 — просвет под кнопку закрытия: у неё тач-цель 44 px, при pr-4
            заголовок затекал под неё. */}
        <div className="min-w-0 flex-1 pr-10">
          <div className="font-semibold text-gray-900">{t('appInstall.title')}</div>
          <p className="mt-0.5 text-sm leading-snug text-gray-600">{t('appInstall.pitch')}</p>
          <button
            onClick={install}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Download className="h-4 w-4" />
            {t('appInstall.cta')}
          </button>
        </div>
      </div>
    </div>
  );
}
