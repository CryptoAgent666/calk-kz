import React, { useEffect, useLayoutEffect, useRef, lazy } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { maybeShowInterstitial } from './ads';
import { trackCalculatorVisitForReview } from './appReview';
const HistoryPage = lazy(() => import('./components/HistoryPage'));
const FavoritesPage = lazy(() => import('./components/FavoritesPage'));
const RemindersPage = lazy(() => import('./components/RemindersPage'));
import { listenReminderTaps, remindersAvailable, syncReminders } from './utils/reminders';
import { useTranslation } from 'react-i18next';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useLocalizedNavigate } from './hooks/useLocalizedNavigate';
import { stripLocalePrefix } from './utils/localizedRouting';
import { useSEO } from './hooks/useSEO';
import { getHomeSEO, getCategorySEO, getCalculatorSEO, getLegalPageSEO, getSearchSEO, getMrpAmountSEO } from './utils/seoData';
import Layout from './components/Layout';
import EmbedPage from './components/EmbedPage';
import HomePage from './components/HomePage';
import CategoryPage from './components/CategoryPage';
import CalculatorPage from './components/CalculatorPage';
import LegalPage from './components/LegalPage';
import MrpAmountPage from './components/MrpAmountPage';
import NotFoundPage from './components/NotFoundPage';

function App() {
  const location = useLocation();

  // Сигнал «первый commit готов» для отложенного AdSense-лоадера (index.html).
  // Эффект выполняется ПОСЛЕ commit-фазы — в отличие от кода сразу за
  // hydrateRoot(): тот возвращается до конца конкурентной гидратации, и на
  // холодной загрузке реклама успевала вставиться в ещё гидрируемое дерево
  // (#418/#423 только на первом визите). Слушатель в index.html одноразовый.
  useEffect(() => {
    (window as unknown as { __APP_HYDRATED__?: boolean }).__APP_HYDRATED__ = true;
    window.dispatchEvent(new Event('app:hydrated'));
  }, []);
  const navigate = useLocalizedNavigate();
  const [recentCalculators, setRecentCalculators] = useLocalStorage<string[]>('recent-calculators', []);

  const normalizePathname = (path: string) => (path === '/' ? '/' : path.replace(/\/+$/, ''));

  // Генерируем SEO-данные в зависимости от текущего маршрута
  const getCurrentSEO = () => {
    // Снимаем языковой префикс (/__kk/...), чтобы маршрут матчился независимо от языка.
    // Язык для SEO берётся из i18n.language внутри seoData.
    const pathname = stripLocalePrefix(normalizePathname(location.pathname));
    const searchParams = new URLSearchParams(location.search);
    const searchTerm = searchParams.get('q') || '';
    
    if (searchTerm.trim()) {
      return getSearchSEO(searchTerm);
    }
    
    if (pathname.startsWith('/embed/')) {
      const calculatorId = pathname.split('/embed/')[1];
      return getCalculatorSEO(calculatorId);
    } else if (pathname === '/') {
      return getHomeSEO();
    } else if (pathname.startsWith('/category/')) {
      const categoryId = pathname.split('/category/')[1];
      return getCategorySEO(categoryId);
    } else if (pathname.startsWith('/calculator/')) {
      const calculatorId = pathname.split('/calculator/')[1];
      return getCalculatorSEO(calculatorId);
    } else if (pathname.startsWith('/legal/')) {
      const pageId = pathname.split('/legal/')[1];
      return getLegalPageSEO(pageId);
    } else if (pathname.startsWith('/mrp/')) {
      return getMrpAmountSEO(pathname.split('/mrp/')[1]);
    } else {
      return getHomeSEO();
    }
  };

  // Применяем SEO-теги
  useSEO(getCurrentSEO());

  // CLS при SPA-переходе (GSC 16.09.2026: 136 мобильных URL с CLS > 0,25, группы 0,48).
  // Auto ads вставляет блоки не только внутрь страницы, но и в постоянные контейнеры
  // (main, обёртка Layout, body) — ниже контента. При смене маршрута React
  // размонтирует старую страницу, «сирота» подтягивается к шапке и сталкивает новую
  // страницу вниз на свою высоту: замер — один сдвиг 0,4568 на клик (418/915 px),
  // CrUX пишет его на URL приземления. Чистим сирот синхронно, до первой отрисовки
  // нового маршрута: с useEffect кадр с блоком успевает показаться. Auto ads после
  // SPA-перехода сам ничего не вставляет, на маунте чистить нечего.
  const prevPathnameRef = useRef(location.pathname);
  useLayoutEffect(() => {
    if (prevPathnameRef.current === location.pathname) return;
    prevPathnameRef.current = location.pathname;
    document.querySelectorAll('.google-auto-placed').forEach((node) => node.remove());
  }, [location.pathname]);

  // Прокрутка вверх при смене маршрута
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Интерстишал AdMob при навигации (native-only, с частотным лимитом; не на embed).
  useEffect(() => {
    if (!location.pathname.startsWith('/embed/')) {
      void maybeShowInterstitial();
      // Счётчик для ненавязчивого предложения оценить приложение (native-only no-op на вебе).
      if (stripLocalePrefix(normalizePathname(location.pathname)).startsWith('/calculator/')) {
        trackCalculatorVisitForReview();
      }
    }
  }, [location.pathname]);

  // Автоматическое переключение языка по URL (/__kk/ ИЛИ ?lang=kk → KK, иначе RU)
  // Query-param поддержка нужна для:
  // 1) пререндера (puppeteer заходит по /calculator/X/?lang=kk)
  // 2) LanguageSwitcher (он переключает через ?lang=kk вместо редиректа на /__kk/)
  const { i18n } = useTranslation();
  useEffect(() => {
    const isKKByPath = location.pathname === '/__kk' || location.pathname.startsWith('/__kk/');
    const isKKByQuery = new URLSearchParams(location.search).get('lang') === 'kk';
    const isKK = isKKByPath || isKKByQuery;
    const targetLang = isKK ? 'kk' : 'ru';
    if (i18n.language !== targetLang) {
      i18n.changeLanguage(targetLang);
    }
    // Также обновим <html lang="..."> для корректного SEO/screen readers
    document.documentElement.lang = targetLang;
  }, [location.pathname, location.search, i18n]);

  // Напоминания (только приложение): при старте и смене языка пересобираем
  // расписание (тексты уведомлений — на языке интерфейса), тап по уведомлению
  // открывает нужный калькулятор. navigate локализует путь по текущему языку.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  useEffect(() => {
    if (!remindersAvailable()) return;
    void syncReminders();
    const onLanguage = () => { void syncReminders(); };
    i18n.on('languageChanged', onLanguage);
    let stop: (() => void) | undefined;
    let cancelled = false;
    void listenReminderTaps((path) => navigateRef.current(path)).then((off) => {
      if (cancelled) off(); else stop = off;
    });
    return () => {
      cancelled = true;
      i18n.off('languageChanged', onLanguage);
      stop?.();
    };
  }, [i18n]);

  const handleCategoryClick = (categoryId: string) => {
    navigate(`/category/${categoryId}/`);
  };

  const handleCalculatorClick = (calculatorId: string) => {
    // Навигация выполняется через <LocalizedLink>; здесь только трекаем «недавние»
    setRecentCalculators(prev => {
      const filtered = prev.filter(id => id !== calculatorId);
      return [calculatorId, ...filtered].slice(0, 8); // Максимум 8 недавних
    });
  };

  const handleNavigate = (page: string) => {
    if (page === 'home') {
      navigate('/');
    } else if (['about', 'contact', 'privacy', 'terms', 'disclaimer'].includes(page)) {
      navigate(`/legal/${page}/`);
    }
  };

  const handleSearchChange = (term: string) => {
    // Уточнение запроса заменяет запись в истории: «назад» ведёт туда, откуда начали искать
    const replace = Boolean(new URLSearchParams(location.search).get('q'));
    if (term.trim()) {
      navigate(`/?q=${encodeURIComponent(term)}`, { replace });
    } else {
      navigate('/', { replace });
    }
  };

  const handleClearRecent = () => {
    setRecentCalculators([]);
  };

  // Получаем поисковый запрос из URL
  const searchParams = new URLSearchParams(location.search);
  const searchTerm = searchParams.get('q') || '';

  // С префиксом языка тоже: /__kk/embed/<id>/ пререндерится как embed, а без
  // stripLocalePrefix клиент рисовал на нём Layout с 404 (#418 ×8, до 02.12.2026).
  if (stripLocalePrefix(normalizePathname(location.pathname)).startsWith('/embed/')) {
    return <EmbedPage />;
  }

  return (
    <Layout 
      onNavigate={handleNavigate}
      onCategoryClick={handleCategoryClick}
      searchTerm={searchTerm}
      onSearchChange={handleSearchChange}
    >
      <Routes>
        {/* /search/?q=... — редирект на главную с сохранением query (поиск работает inline на home) */}
        <Route path="/search" element={<Navigate to={`/?${location.search.slice(1) || ''}`} replace />} />
        <Route path="/search/" element={<Navigate to={`/?${location.search.slice(1) || ''}`} replace />} />
        <Route path="/__kk/search" element={<Navigate to={`/__kk/?${location.search.slice(1) || ''}`} replace />} />
        <Route path="/__kk/search/" element={<Navigate to={`/__kk/?${location.search.slice(1) || ''}`} replace />} />

        {/* История расчётов (клиентская страница, без пререндера) */}
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/history/" element={<HistoryPage />} />
        <Route path="/__kk/history" element={<HistoryPage />} />
        <Route path="/__kk/history/" element={<HistoryPage />} />

        {/* Избранное и напоминания — тоже клиентские страницы без пререндера */}
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/favorites/" element={<FavoritesPage />} />
        <Route path="/__kk/favorites" element={<FavoritesPage />} />
        <Route path="/__kk/favorites/" element={<FavoritesPage />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/reminders/" element={<RemindersPage />} />
        <Route path="/__kk/reminders" element={<RemindersPage />} />
        <Route path="/__kk/reminders/" element={<RemindersPage />} />

        {/* RU routes (default) */}
        <Route
          path="/"
          element={
            <HomePage
              onCategoryClick={handleCategoryClick}
              recentCalculators={recentCalculators}
              onRecentCalculatorClick={handleCalculatorClick}
              onClearRecent={handleClearRecent}
              searchTerm={searchTerm}
            />
          }
        />
        <Route
          path="/category/:categoryId"
          element={
            <CategoryPage
              onCalculatorClick={handleCalculatorClick}
              onBackClick={() => navigate('/')}
            />
          }
        />
        <Route
          path="/calculator/:calculatorId"
          element={
            <CalculatorPage
              onBackClick={() => navigate(-1)}
              onCalculatorClick={handleCalculatorClick}
            />
          }
        />
        <Route
          path="/legal/:pageId"
          element={
            <LegalPage
              onBackClick={() => navigate('/')}
            />
          }
        />
        <Route path="/mrp/:slug" element={<MrpAmountPage />} />
        {/* KK routes (Kazakh) — same components, locale handled by useSEO/localizedRouting */}
        <Route
          path="/__kk"
          element={
            <HomePage
              onCategoryClick={handleCategoryClick}
              recentCalculators={recentCalculators}
              onRecentCalculatorClick={handleCalculatorClick}
              onClearRecent={handleClearRecent}
              searchTerm={searchTerm}
            />
          }
        />
        <Route
          path="/__kk/"
          element={
            <HomePage
              onCategoryClick={handleCategoryClick}
              recentCalculators={recentCalculators}
              onRecentCalculatorClick={handleCalculatorClick}
              onClearRecent={handleClearRecent}
              searchTerm={searchTerm}
            />
          }
        />
        <Route
          path="/__kk/category/:categoryId"
          element={
            <CategoryPage
              onCalculatorClick={handleCalculatorClick}
              onBackClick={() => navigate('/__kk/')}
            />
          }
        />
        <Route
          path="/__kk/calculator/:calculatorId"
          element={
            <CalculatorPage
              onBackClick={() => navigate(-1)}
              onCalculatorClick={handleCalculatorClick}
            />
          }
        />
        <Route
          path="/__kk/legal/:pageId"
          element={
            <LegalPage
              onBackClick={() => navigate('/__kk/')}
            />
          }
        />
        <Route path="/__kk/mrp/:slug" element={<MrpAmountPage />} />
        {/* Catch-all route for 404 */}
        <Route
          path="*"
          element={
            <NotFoundPage onNavigateHome={() => navigate('/')} />
          }
        />
      </Routes>
    </Layout>
  );
}

export default App;