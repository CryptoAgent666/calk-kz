import { StrictMode } from 'react';
import { Capacitor } from '@capacitor/core';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.tsx';
import './index.css';
import './i18n';
import { calculatorCategories } from './data/calculators';
import { stripLocalePrefix } from './utils/localizedRouting';
import { initLiveUpdates } from './liveUpdates';
import { initPurchases } from './purchases';
import { initAds } from './ads';
import { trackAdIntents } from './utils/adIntents';
import { protectDom } from './utils/domGuard';
import { isScreenshotMode } from './utils/screenshotMode';

// Метка нативной платформы на <html> — ВНЕ React-дерева, поэтому не влияет на
// гидратацию. По ней CSS прячет то, что не должно быть видно в приложении:
// бейдж Google Play в футере на iOS = App Store Guideline 2.3.10 (реджект
// cryptocalk, июль 2026 — бейдж без гейта был виден на каждой странице).
try {
  if (Capacitor.isNativePlatform()) document.documentElement.dataset.native = '1';
} catch { /* веб — метки нет */ }

// До первого рендера: рекламные ссылки в тексте не должны ронять React
protectDom();

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root container is missing');
}

const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

/**
 * Догружает React.lazy-компонент ДО первого рендера.
 *
 * React.lazy не «раскрывается» синхронно даже если модуль уже в кэше: статус
 * payload переходит в Resolved только в микротаске. Поэтому мало сделать
 * import() — надо дёрнуть сам payload (он бросит thenable) и дождаться его.
 */
function primeLazy(component: unknown): Promise<void> {
  const lazy = component as {
    _payload?: unknown;
    _init?: (payload: unknown) => unknown;
  };
  if (!lazy || !lazy._payload || typeof lazy._init !== 'function') {
    return Promise.resolve();
  }
  try {
    lazy._init(lazy._payload); // уже загружен — ок
    return Promise.resolve();
  } catch (thenable) {
    const promise = thenable as Promise<unknown> | undefined;
    return typeof promise?.then === 'function'
      ? promise.then(() => undefined, () => undefined)
      : Promise.resolve();
  }
}

/**
 * Пререндер сохраняет страницу калькулятора с уже отрендеренным компонентом,
 * а сам компонент — React.lazy. При hydrateRoot чанк ещё не загружен, Suspense
 * отдаёт скелет — структура не совпадает, React бросает «Hydration failed» и
 * перерисовывает весь root на клиенте (#418/#423). Поэтому для маршрутов
 * /calculator/:id и /embed/:id сначала догружаем чанк, потом гидратируем.
 * Задержки в сети это не добавляет: пререндер оставляет в <head> вставленный
 * Vite <link rel="modulepreload"> на тот же чанк, он грузится параллельно.
 */
async function primeRouteChunk(): Promise<void> {
  const pathname = stripLocalePrefix(window.location.pathname).replace(/\/+$/, '');
  const match = pathname.match(/^\/(?:calculator|embed)\/([^/]+)$/);
  if (!match) return;
  const calculatorId = match[1];
  // Общие lazy-чанки страниц калькуляторов (сценарии) прогреваем всегда:
  // Suspense-обёртки должны исчезнуть из первого рендера.
  const { LazyScenarioComparison } = await import('./components/ui/ScenarioComparison');
  await primeLazy(LazyScenarioComparison);
  for (const category of calculatorCategories) {
    const found = category.calculators.find(calc => calc.id === calculatorId);
    if (found) {
      await primeLazy(found.component);
      return;
    }
  }
}

/**
 * Калькуляторы с принципиально недетерминированным первым рендером — гидратация
 * для них невозможна по определению (контент клиента ≠ снятой статике):
 *  - date-calculator: дефолт «сегодня», дата пререндера ≠ дата визита;
 *  - password-generator: crypto.getRandomValues на маунте;
 *  - qr-code-generator: QR-dataURL генерится асинхронно в эффекте;
 *  - age, statute-limitations: дата расчёта по умолчанию — «сегодня», со
 *    следующего дня после сборки возраст/остаток срока в статике устаревают.
 * Для них рендерим клиентом заново (createRoot): статика остаётся для SEO,
 * React заменяет её при первом коммите — без каскада ошибок #418/#423.
 */
const VOLATILE_IDS = new Set([
  'date-calculator', 'password-generator', 'qr-code-generator',
  'age', 'statute-limitations',
  'leap-year', // текущий год, диапазон и «последнее 29 февраля» — от new Date(): после 1 января статика ≠ клиенту
  'customs-clearance', // возраст авто = текущий год − год выпуска: с 1 января статика (и пошлина) ≠ клиенту
]);

function routeCalculatorId(): string | null {
  const pathname = stripLocalePrefix(window.location.pathname).replace(/\/+$/, '');
  const match = pathname.match(/^\/(?:calculator|embed)\/([^/]+)$/);
  return match ? match[1] : null;
}

/**
 * Клиентские страницы без пререндера (история, избранное, напоминания): сервер
 * отдаёт на них index.html — статику ГЛАВНОЙ, и гидратировать её другим
 * маршрутом нельзя (React выбросил бы её с каскадом #418). Рисуем с нуля.
 */
function isClientOnlyRoute(): boolean {
  const pathname = stripLocalePrefix(window.location.pathname).replace(/\/+$/, '');
  return /^\/(?:history|favorites|reminders)$/.test(pathname);
}

/**
 * Снимок снят для этого же URL? prerender.mjs ставит на #root data-prerender-path.
 * На несуществующих адресах Apache отдаёт index.html главной (ErrorDocument 404):
 * гидратация NotFound поверх снимка главной давала #418 ×6 + #423 (+#425 на kk).
 * То же для legacy `?lang=kk` поверх ru-снимка (#425/#418 на /embed/<id>/?lang=kk).
 * И для поиска `/?q=…`: выдача вместо главной поверх её же снимка (#418 ×7 + #423).
 * Без метки (старый снимок) — прежнее поведение.
 */
function snapshotMatchesRoute(): boolean {
  const stamp = container?.getAttribute('data-prerender-path');
  if (stamp == null) return true;
  const norm = (p: string) => p.replace(/\/+$/, '') || '/';
  if (norm(stamp) !== norm(window.location.pathname)) return false;
  const query = new URLSearchParams(window.location.search);
  if (query.get('q')?.trim()) return false;
  // ?lang=kk на ru-адресе: язык берётся из query (i18n/config.ts), а снимок — русский
  const kkSnapshot = stamp === '/__kk' || stamp.startsWith('/__kk/');
  return kkSnapshot || query.get('lang') !== 'kk';
}

// Сигнал app:hydrated для AdSense-лоадера уходит из App.tsx (useEffect после
// первого commit) — здесь его давать рано: hydrateRoot возвращается ДО конца
// конкурентной гидратации.
// OTA-обновление веб-бандла в нативном приложении (no-op на сайте). Ставим ДО
// старта гидратации: внутри — notifyAppReady(), и если он не успеет за
// appReadyTimeout (10 с) на слабом устройстве, Capgo откатит бандл.
void initLiveUpdates();

if (container.hasChildNodes() && !VOLATILE_IDS.has(routeCalculatorId() ?? '') && !isClientOnlyRoute() && snapshotMatchesRoute()) {
  void primeRouteChunk().then(() => hydrateRoot(container, app));
} else {
  // Чанк маршрута — тоже до первого рендера: иначе первый коммит createRoot
  // подменяет статику скелетом Suspense (сдвиг макета на volatile-страницах).
  void primeRouteChunk().then(() => createRoot(container).render(app));
}


// Покупки RevenueCat (entitlement ad_free). Инициализируем ДО рекламы, чтобы
// у купивших баннер не мелькал (isAdFree() читает кэш синхронно).
void initPurchases();

// Нативная реклама AdMob (только в приложении; на сайте — no-op, AdSense отдельно).
// В режиме сторовых скриншотов не инициализируем (ни рекламы, ни ATT-диалога).
if (!isScreenshotMode()) {
  void initAds();
}

// Нажатия на вставки Google Ad intents — в GA4 (проба на шести страницах, utils/adIntents.ts). На сайте, не в приложении.
if (!Capacitor.isNativePlatform()) trackAdIntents();
