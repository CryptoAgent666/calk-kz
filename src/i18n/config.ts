import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import commonRu from './locales/ru/common.json';
import categoriesRu from './locales/ru/categories.json';
import calculatorsRu from './locales/ru/calculators.json';
import legalRu from './locales/ru/legal.json';
import seoRu from './locales/ru/seo.json';

import commonKk from './locales/kk/common.json';
import categoriesKk from './locales/kk/categories.json';
import calculatorsKk from './locales/kk/calculators.json';
import legalKk from './locales/kk/legal.json';
import seoKk from './locales/kk/seo.json';
import { electricityVars } from '../data/electricityVars';
import { fuelVars } from '../data/fuelVars';
import { gasVars } from '../data/gasVars';
import { aspVars } from '../data/aspVars';
import { ogpoVars } from '../data/ogpoVars';
import { familyLevelVars } from '../data/familyLevelVars';
import { pilgrimageVars } from '../data/pilgrimagePrices';
import { houseHeatingVars } from '../data/houseHeatingVars';
import { housingVars } from '../data/housingPrices';
import { romanVars } from '../data/romanNumerals';
import { formatMrpNumber, MRP_BY_YEAR, MRP_CURRENT_YEAR } from '../data/mrpRates';

const resources = {
  ru: {
    common: commonRu,
    categories: categoriesRu,
    calculators: calculatorsRu,
    legal: legalRu,
    seo: seoRu,
  },
  kk: {
    common: commonKk,
    categories: categoriesKk,
    calculators: calculatorsKk,
    legal: legalKk,
    seo: seoKk,
  },
};

// Определяем начальный язык СТРОГО из URL (path /__kk/ или ?lang=kk).
// Это критично для гидратации: SSR-пререндер (puppeteer) и клиент должны
// получать ОДИНАКОВЫЙ initial lang. navigator.language + localStorage
// (старый LanguageDetector) давали разные значения для разных пользователей
// → React hydration errors #418/423/425 (по ~20 на странице).
function detectInitialLang(): 'ru' | 'kk' {
  if (typeof window === 'undefined') return 'ru';
  const path = window.location.pathname;
  const search = window.location.search;
  if (path === '/__kk' || path.startsWith('/__kk/')) return 'kk';
  if (new URLSearchParams(search).get('lang') === 'kk') return 'kk';
  return 'ru';
}

i18n
  .use(initReactI18next)
  .init({
    resources,
    // Инициализация СИНХРОННАЯ. По умолчанию i18next дозавершает init в
    // setTimeout(0), поэтому на момент hydrateRoot isInitialized ещё false и
    // useTranslation (useSuspense: true) приостанавливает компонент — граница
    // Suspense в CalculatorView отдавала скелет вместо готовой разметки и
    // валила гидратацию всей страницы калькулятора.
    initImmediate: false,
    lng: detectInitialLang(),
    fallbackLng: 'ru',
    defaultNS: 'common',
    ns: ['common', 'categories', 'calculators', 'legal', 'seo'],

    interpolation: {
      escapeValue: false,
      // Значения по умолчанию для текстов. FAQ-разметка (structuredData.ts) переменных не передаёт,
      // поэтому всё, что стоит в ответах FAQ, должно быть здесь.
      defaultVariables: {
        ...fuelVars, // цены топлива {{fuel92}} и др. — из data/fuelPrices.ts
        ...pilgrimageVars, // цены умры и хаджа {{umraFrom}} и др. — из data/pilgrimagePrices.ts
        ...housingVars, // цены квартир {{hpAlmAsk}} и др. — из data/housingPrices.ts
        ...electricityVars, // тарифы на свет {{elAstana1}} и др. — из data/electricityTariffs.ts
        ...aspVars, // черта бедности и суммы АСП {{aspLine}} и др. — из data/povertyLines.ts
        ...ogpoVars, // цены полиса ОГПО {{ogAlmaty}} и др. — из data/ogpoCoefficients.ts
        ...familyLevelVars, // доход на человека для уровней A–E {{fwA}} и др. — из utils/familyLevel.ts
        ...gasVars, // цены на газ {{gsAlmaty}} и др. — из data/gasTariffs.ts
        ...houseHeatingVars, // счета за отопление {{hhGasAstana}} и др. — из data/houseHeating.ts
        ...romanVars, // год и его римская запись {{romanYear}}, {{romanYearText}} — из data/romanNumerals.ts
        deduction: `${formatMrpNumber(30 * MRP_BY_YEAR[MRP_CURRENT_YEAR])} ₸`, // ИПН: базовый вычет 30 МРП
      },
    },

    react: {
      useSuspense: true,
    },
  });

export default i18n;
