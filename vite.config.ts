import fs from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { BUDGET_YEAR } from './src/data/budgetConstants';

// Дата сборки по Алматы (UTC+5) — для «Обновлено: …» и © в футере. Константа
// сборки, а не new Date() визита: статика пререндера и первый клиентский рендер
// обязаны совпасть в любой день (иначе 1-го числа — #425 на всех страницах).
const BUILD_DATE = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);

// Версия бандла — та же, что в build-version.json и OTA-манифесте (пишет
// scripts/generate-build-version.mjs перед vite build). Уходит в телеметрию:
// по событиям видно, какой бандл реально крутится у пользователей, то есть
// применился ли OTA (в 16.08–13.09 он месяц не применялся, и это было не видно).
function readBuildVersion(): string {
  try {
    const raw = fs.readFileSync(new URL('./public/build-version.json', import.meta.url), 'utf8');
    return String(JSON.parse(raw).version || 'dev');
  } catch {
    return 'dev';
  }
}

// Без этих переменных сборка проходит, но бандл молча ломается: заглушки
// RevenueCat (покупки в приложениях). 18.09.2026 так ушёл бандл из worktree без .env.
// Проверяем только `vite build` — `npm run dev` и `vite preview` без .env работают.
// Значения не печатаем. VITE_SUPABASE_* больше не нужны: единственный потребитель,
// конвертер валют, с 07.10.2026 берёт курсы НБРК через /api/nbrk-rates.php.
const REQUIRED_BUILD_ENV = [
  'VITE_RC_IOS_KEY',
  'VITE_RC_ANDROID_KEY',
];

function assertBuildEnv(mode: string) {
  if (process.env.SKIP_ENV_CHECK === '1') {
    console.warn('⚠️  SKIP_ENV_CHECK=1: сборка без проверки .env — такой dist не пропустят deploy-fast.sh/deploy.sh и publish:app.');
    return;
  }
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // Пустое значение или заглушка («appl_XXXX…», «your-project-id…») = не задано.
  const missing = REQUIRED_BUILD_ENV.filter((name) => {
    const v = env[name]?.trim();
    return !v || /^(appl|goog)_XXXX|your-/.test(v);
  });
  if (missing.length === 0) return;
  throw new Error(
    [
      `Прод-сборка остановлена: не заданы (или заглушки) ${missing.join(', ')}.`,
      'Скопируйте ~/Projects/KZ-CALK/.env в этот каталог и пересоберите:',
      `  cp ~/Projects/KZ-CALK/.env ${process.cwd()}/.env`,
      'Собрать без ключей осознанно (не для выкладки): SKIP_ENV_CHECK=1.',
    ].join('\n'),
  );
}

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build') assertBuildEnv(mode);
  return {
    plugins: [
      react(),
      // Год в запасном заголовке и подвале index.html — тот же, что у МРП и МЗП. До 29.12.2026
      // он был вписан руками, и ветка 2027 года оставалась с «законодательством РК 2026 года».
      {
        name: 'budget-year-html',
        transformIndexHtml: {
          order: 'pre' as const,
          handler: (html: string) => html.replaceAll('%BUDGET_YEAR%', String(BUDGET_YEAR)),
        },
      },
    ],
    define: {
      __BUILD_DATE__: JSON.stringify(BUILD_DATE),
      __BUILD_VERSION__: JSON.stringify(readBuildVersion()),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom'],
            router: ['react-router-dom'],
            icons: ['lucide-react'],
            'i18n': ['i18next', 'react-i18next'],
            'export-tools': ['jspdf', 'jspdf-autotable', 'xlsx', 'file-saver'],
          }
        }
      }
    },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
  };
});
