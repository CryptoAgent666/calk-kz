import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import LocalizedLink from './LocalizedLink';
import { stripLocalePrefix } from '../utils/localizedRouting';
import { Calculator, Menu, X, Home, Search, ChevronRight, FileText, Phone, Shield, Info, History, Star, Bell } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SearchBar from './SearchBar';
import LanguageSwitcher from './LanguageSwitcher';
import { OfflineIndicator } from './OfflineIndicator';
import { RemoveAdsButton } from './ui/RemoveAdsButton';
import { RemoveAdsBar } from './ui/RemoveAdsBar';
import { RemoveAdsToast } from './ui/RemoveAdsToast';
import { RemoveAdsOffer } from './ui/RemoveAdsOffer';
import { RateAppToast } from './ui/RateAppToast';
import { AppInstallPrompt } from './ui/AppInstallPrompt';
import { purchasesAvailable } from '../purchases';
import { remindersAvailable } from '../utils/reminders';
import { useMounted } from '../hooks/useMounted';
import { useBottomAdAnchorOffset } from '../hooks/useBottomAdAnchorOffset';
import { calculatorCategories } from '../data/calculators';
import { getIcon } from '../utils/iconMap';
import { pluralize } from '../utils/pluralize';
import { formatMonthYear, toUiLang } from '../utils/localeFormat';

interface LayoutProps {
  children: React.ReactNode;
  onNavigate: (page: string) => void;
  onCategoryClick: (categoryId: string) => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
}

export default function Layout({
  children,
  onNavigate,
  onCategoryClick,
  searchTerm,
  onSearchChange
}: LayoutProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Нижний якорь AdSense лежит поверх низа бокового меню (раскрытый — до 427 px):
  // пока меню открыто, даём списку такой же нижний отступ, чтобы последние
  // разделы прокручивались выше рекламы. Закрыто меню — 0 и без style
  // (статика пререндера и первый клиентский рендер совпадают).
  const menuAdAnchorOffset = useBottomAdAnchorOffset(isMobileMenuOpen);
  const location = useLocation();
  const { t, i18n } = useTranslation(['common', 'categories']);
  // Нативные пункты меню — только после маунта: в статике пререндера (снятой
  // как сайт) их нет, первый рендер в приложении обязан с ней совпасть.
  const mounted = useMounted();
  
  // Определяем текущую страницу на основе URL.
  // Языковой префикс (/__kk/...) снимаем: без этого ЛЮБАЯ казахская страница
  // попадала в fallback 'home' и в шапке подсвечивалась «Главная», а заодно
  // расходилась с пререндером (тот снимается по ru-путям) → mismatch className.
  const getCurrentPage = () => {
    const pathname = stripLocalePrefix(location.pathname) || '/';
    if (pathname === '/') return 'home';
    if (pathname.startsWith('/category/')) return 'category';
    if (pathname.startsWith('/calculator/')) return 'calculator';
    if (pathname.startsWith('/legal/')) return 'legal';
    return 'home';
  };

  const currentPage = getCurrentPage();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Offline indicator (только на native приложениях) */}
      <OfflineIndicator />
      {/* «Убрать рекламу» (native-only, сами скрываются на вебе и после покупки):
          место 2 — плашка над AdMob-баннером, место 3 — тост после интерстишелов */}
      <RemoveAdsBar />
      <RemoveAdsToast />
      {/* Экран предложения — открывается из плашки и тоста (не сразу окно оплаты) */}
      <RemoveAdsOffer />
      {/* Ненавязчивое «оцените приложение» (native-only, in-app review iOS/Android) */}
      <RateAppToast />
      {/* Предложение скачать приложение (web-only, мобильный браузер iOS/Android) */}
      <AppInstallPrompt suppressed={isMobileMenuOpen} />
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 lg:h-20">
            {/* Logo */}
            <LocalizedLink
              to="/"
              className="flex items-center space-x-3 hover:opacity-80 transition-opacity flex-shrink-0"
              aria-label={`${t('common:navigation.home')} ${t('common:siteName')}`}
            >
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
                <Calculator className="w-6 h-6 text-white" />
              </div>
              <div className="hidden sm:block">
                <div className="text-xl font-bold text-gray-900">{t('common:siteName')}</div>
                <p className="text-xs text-gray-500">{t('common:siteTagline')}</p>
              </div>
            </LocalizedLink>

            {/* Search Bar - Desktop */}
            <div className="hidden md:block flex-1 max-w-md mx-8">
              <SearchBar
                searchTerm={searchTerm}
                onSearchChange={onSearchChange}
              />
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-1 flex-shrink-0">
              <LocalizedLink
                to="/"
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${
                  currentPage === 'home'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Home className="w-4 h-4" />
                <span>{t('common:navigation.home')}</span>
              </LocalizedLink>
              {/* Избранное и напоминания: на широком экране бокового меню нет —
                  без этих иконок до страниц не добраться (планшеты в приложении тоже). */}
              <LocalizedLink
                to="/favorites/"
                aria-label={t('common:favorites.title')}
                title={t('common:favorites.title')}
                className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
              >
                <Star className="w-5 h-5" />
              </LocalizedLink>
              {mounted && remindersAvailable() && (
                <LocalizedLink
                  to="/reminders/"
                  aria-label={t('common:reminders.title')}
                  title={t('common:reminders.title')}
                  className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                >
                  <Bell className="w-5 h-5" />
                </LocalizedLink>
              )}
              <LanguageSwitcher />
            </nav>

            {/* Mobile menu button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-3 -mr-3 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors flex-shrink-0"
             aria-label={isMobileMenuOpen ? t('common:navigation.close') : t('common:navigation.open')}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {/* Search Bar - Mobile (under header) */}
          <div className="md:hidden pb-4">
            <SearchBar
              searchTerm={searchTerm}
              onSearchChange={onSearchChange}
            />
          </div>
        </div>

        {/* Mobile Menu Overlay */}
        <div className={`lg:hidden fixed inset-0 z-50 transition-all duration-300 ${
          isMobileMenuOpen ? 'visible opacity-100 pointer-events-auto' : 'invisible opacity-0 pointer-events-none'
        }`}>
          {/* Background Overlay */}
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 transition-opacity duration-300"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          
          {/* Slide-out Panel */}
          <div className={`fixed top-0 left-0 h-full w-80 max-w-sm bg-white shadow-xl transform transition-transform duration-300 ease-in-out ${
            isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}>
            <div className="flex flex-col h-full">
              {/* Header — фикс-панель, поэтому сами добавляем верхний safe-area
                  инсет (iOS contentInset не трогает position:fixed). */}
              <div className="flex items-center justify-between p-4 border-b border-gray-100 safe-area-top-p4">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
                    <Calculator className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">{t('common:siteName')}</h2>
                    <p className="text-xs text-gray-500">{t('common:siteTagline')}</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-3 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                 aria-label={t('common:navigation.close')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Language Switcher in Mobile Menu - TOP */}
              <div className="p-4 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                  Язык / Тіл
                </h3>
                <LanguageSwitcher full />
              </div>

              {/* Search in Mobile Menu */}
              <div className="p-4 border-b border-gray-100">
                <SearchBar
                  searchTerm={searchTerm}
                  onSearchChange={onSearchChange}
                />
                {searchTerm && (
                  <div className="mt-2 px-2 py-1 text-xs text-blue-600 bg-blue-50 rounded">
                    <Search className="w-3 h-3 inline mr-1" />
                    {t('common:search.button')}: "{searchTerm}"
                  </div>
                )}
              </div>

              {/* Content */}
              <div
                className="flex-1 overflow-y-auto"
                style={menuAdAnchorOffset > 0 ? { paddingBottom: menuAdAnchorOffset } : undefined}
              >
                {/* «Убрать рекламу» в меню (место 1 из 3). Гейт по доступности нативного
                    модуля покупок: скрыто на вебе И в старых бинарях без RevenueCat (OTA). */}
                {mounted && purchasesAvailable() && (
                  <div className="p-4 border-b border-gray-100">
                    <RemoveAdsButton />
                  </div>
                )}
                {/* Main Navigation */}
                <div className="p-4 space-y-2">
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                    {t('common:navigation.mainNavigation')}
                  </h3>

                  <LocalizedLink
                    to="/"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                      currentPage === 'home'
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                  >
                    <Home className="w-5 h-5" />
                    <span className="flex-1 text-left font-medium">{t('common:navigation.homePage')}</span>
                    <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
                  </LocalizedLink>

                  <LocalizedLink
                    to="/history/"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                  >
                    <History className="w-5 h-5" />
                    <span className="flex-1 text-left font-medium">{t('common:history.title')}</span>
                    <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
                  </LocalizedLink>

                  <LocalizedLink
                    to="/favorites/"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                  >
                    <Star className="w-5 h-5" />
                    <span className="flex-1 text-left font-medium">{t('common:favorites.title')}</span>
                    <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
                  </LocalizedLink>

                  {mounted && remindersAvailable() && (
                    <LocalizedLink
                      to="/reminders/"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                    >
                      <Bell className="w-5 h-5" />
                      <span className="flex-1 text-left font-medium">{t('common:reminders.title')}</span>
                      <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
                    </LocalizedLink>
                  )}
                </div>

                {/* Categories */}
                <div className="border-t border-gray-100">
                  <div className="p-4">
                    <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                      {t('common:navigation.calculatorCategories')}
                    </h3>
                    <div className="space-y-1">
                      {calculatorCategories.map((category) => {
                        const IconComponent = getIcon(category.icon);
                        return (
                          <LocalizedLink
                            key={category.id}
                            to={`/category/${category.id}/`}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                          >
                            <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-lg flex items-center justify-center flex-shrink-0">
                              <IconComponent className="w-4 h-4 text-white" />
                            </div>
                            <div className="flex-1 text-left">
                              <div className="font-medium text-sm">{t(`categories:${category.id}.title`)}</div>
                              <div className="text-xs text-gray-500">
                                {category.calculators.length} {pluralize(i18n.language, category.calculators.length, t('common:footer.calculators'), t('common:footer.calculatorsFew'), t('common:footer.calculatorsPlural'))}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4" />
                          </LocalizedLink>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Legal Pages */}
                <div className="border-t border-gray-100">
                  <div className="p-4">
                    <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                      {t('common:navigation.information')}
                    </h3>
                    <div className="space-y-1">
                      <LocalizedLink
                        to="/legal/about/"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                      >
                        <Info className="w-5 h-5 text-blue-600" />
                        <span className="flex-1 text-left font-medium">{t('common:navigation.about')}</span>
                        <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
                      </LocalizedLink>

                      <LocalizedLink
                        to="/legal/contact/"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                      >
                        <Phone className="w-5 h-5 text-green-600" />
                        <span className="flex-1 text-left font-medium">{t('common:navigation.contact')}</span>
                        <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
                      </LocalizedLink>

                      <LocalizedLink
                        to="/legal/privacy/"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                      >
                        <Shield className="w-5 h-5 text-purple-600" />
                        <span className="flex-1 text-left font-medium">{t('common:navigation.privacy')}</span>
                        <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
                      </LocalizedLink>

                      <LocalizedLink
                        to="/legal/terms/"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                      >
                        <FileText className="w-5 h-5 text-indigo-600" />
                        <span className="flex-1 text-left font-medium">{t('common:navigation.userAgreement')}</span>
                        <ChevronRight className="w-4 h-4 flex-shrink-0 text-gray-400" />
                      </LocalizedLink>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer in Mobile Menu */}
              <div className="border-t border-gray-100 p-4">
                <div className="text-center">
                  <p className="text-xs text-gray-500">
                    {t('common:footer.copyright', { year: __BUILD_DATE__.slice(0, 4) })}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {t('common:footer.description')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 mt-12 sm:mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="grid md:grid-cols-4 gap-8">
            {/* About Section */}
            <div className="md:col-span-2">
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
                  <Calculator className="w-4 h-4 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">{t('common:siteName')}</h3>
              </div>
              <p className="text-gray-600 text-sm mb-4">
                {t('common:footer.tagline')}
              </p>

              {/* App Store Badges. Класс store-badges скрывается в нативных
                  сборках (см. index.css + метку data-native в main.tsx):
                  ссылка на Google Play внутри iOS-приложения — Guideline 2.3.10. */}
              <div className="store-badges mb-4 flex flex-wrap gap-2">
                <a
                  href="https://apps.apple.com/kz/app/calk-kz/id6770814234"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('common:footer.appStore', 'App Store')}
                  className="inline-flex items-center space-x-3 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors duration-200"
                >
                  <div className="w-6 h-6 flex items-center justify-center">
                    <svg className="w-5 h-5" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true">
                      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
                    </svg>
                  </div>
                  <div>
                    <div className="text-xs text-gray-300">{t('common:footer.availableIn')}</div>
                    <div className="text-sm font-medium">{t('common:footer.appStore', 'App Store')}</div>
                  </div>
                </a>
                <a
                  href="https://play.google.com/store/apps/details?id=calk.kz"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('common:footer.googlePlay')}
                  className="inline-flex items-center space-x-3 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors duration-200"
                >
                  <div className="w-6 h-6 flex items-center justify-center">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.61 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                    </svg>
                  </div>
                  <div>
                    <div className="text-xs text-gray-300">{t('common:footer.availableIn')}</div>
                    <div className="text-sm font-medium">{t('common:footer.googlePlay')}</div>
                  </div>
                </a>
              </div>

              {/* Partner Section - Zanimaem.kz */}
              <div className="border-t border-gray-200 pt-4 mt-4">
                <a
                  href="https://zanimaem.kz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start space-x-3 p-3 rounded-lg hover:bg-gray-50 transition-colors duration-200"
                >
                  <picture>
                    <source srcSet="/zanimaem-partner.avif" type="image/avif" />
                    <source srcSet="/zanimaem-partner.webp" type="image/webp" />
                    <img
                      src="/zanimaem-partner.png"
                      alt="Zanimaem.kz"
                      className="w-12 h-12 object-contain flex-shrink-0"
                      loading="lazy"
                      decoding="async"
                      width="48"
                      height="48"
                    />
                  </picture>
                  <div className="flex-1">
                    <p className="text-xs text-gray-600 leading-relaxed">
                      {t('common:footer.partnerText')} <span className="font-semibold text-blue-600">Zanimaem.kz</span>
                    </p>
                  </div>
                </a>
              </div>

              <p className="text-gray-500 text-xs mt-4">
                {t('common:footer.copyright', { year: __BUILD_DATE__.slice(0, 4) })}
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-4">{t('common:navigation.quickLinks')}</h4>
              <nav className="space-y-2">
                <LocalizedLink
                  to="/"
                  className="block text-sm text-gray-600 hover:text-blue-600 transition-colors"
                >
                  {t('common:navigation.homePage')}
                </LocalizedLink>
                <LocalizedLink
                  to="/legal/about/"
                  className="block text-sm text-gray-600 hover:text-blue-600 transition-colors"
                >
                  {t('common:navigation.about')}
                </LocalizedLink>
                <LocalizedLink
                  to="/legal/contact/"
                  className="block text-sm text-gray-600 hover:text-blue-600 transition-colors"
                >
                  {t('common:navigation.contact')}
                </LocalizedLink>
                <LocalizedLink
                  to="/legal/updates/"
                  className="block text-sm text-gray-600 hover:text-blue-600 transition-colors"
                >
                  {t('common:navigation.updates', 'Обновления')}
                </LocalizedLink>
              </nav>
            </div>

            {/* Legal */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-4">{t('common:navigation.legalInfo')}</h4>
              <nav className="space-y-2">
                <LocalizedLink
                  to="/legal/privacy/"
                  className="block text-sm text-gray-600 hover:text-blue-600 transition-colors"
                >
                  {t('common:navigation.privacy')}
                </LocalizedLink>
                <LocalizedLink
                  to="/legal/terms/"
                  className="block text-sm text-gray-600 hover:text-blue-600 transition-colors"
                >
                  {t('common:navigation.userAgreement')}
                </LocalizedLink>
                <LocalizedLink
                  to="/legal/disclaimer/"
                  className="block text-sm text-gray-600 hover:text-blue-600 transition-colors"
                >
                  {t('common:navigation.disclaimer')}
                </LocalizedLink>
              </nav>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-gray-100 mt-8 pt-6">
            <div className="flex flex-col sm:flex-row justify-between items-center space-y-2 sm:space-y-0">
              <p className="text-xs text-gray-500">
                {t('common:footer.disclaimer')}
              </p>
              <p className="text-xs text-gray-500">
                {t('common:footer.updated')}: {formatMonthYear(__BUILD_DATE__, toUiLang(i18n.language))}
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}