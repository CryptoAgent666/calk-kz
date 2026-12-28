import { BookOpen, ExternalLink, ListOrdered, Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { glueNumbers } from '../../utils/glueNumbers';
import type { GuideFormat, GuideLang, PageGuide as PageGuideFn } from '../../data/guides/types';

/**
 * Разбор на цифрах + таблица + нормативная база со ссылками на «Әділет».
 * Контент — из data/guides/<id>.ts; рендер синхронный и детерминированный
 * (числа форматируются вручную, без Intl) — пререндер совпадает с гидратацией.
 */

const NBSP = ' ';

function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

export function formatGuideNumber(n: number, digits = 0): string {
  const fixed = Math.abs(n).toFixed(digits);
  const [i, d] = fixed.split('.');
  const sign = n < 0 && Number(fixed) !== 0 ? '−' : '';
  return sign + group(i) + (d ? `,${d}` : '');
}

export const guideFormat: GuideFormat = {
  money: (n) => `${formatGuideNumber(Math.round(n))}${NBSP}₸`,
  num: (n, digits = 0) => formatGuideNumber(n, digits),
};

const lawUrl = (doc: string, lang: GuideLang) =>
  `https://adilet.zan.kz/${lang === 'kk' ? 'kaz' : 'rus'}/docs/${doc}`;

interface PageGuideProps {
  guide: PageGuideFn;
}

export function PageGuide({ guide }: PageGuideProps) {
  const { i18n } = useTranslation();
  const lang: GuideLang = i18n.language === 'kk' ? 'kk' : 'ru';
  const g = guide(lang, guideFormat);
  const L = lang === 'kk'
    ? { law: 'Нормативтік база: есеп қандай заңдарға негізделген' }
    : { law: 'Нормативная база: на каких законах основан расчёт' };

  return (
    <div className="space-y-8 mt-8">
      <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="p-2 bg-blue-50 rounded-xl flex-shrink-0">
            <ListOrdered className="w-5 h-5 text-blue-600" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">{g.heading}</h2>
        </div>
        <p className="text-gray-700 leading-relaxed mb-5">{g.intro}</p>

        <ol className="divide-y divide-gray-100 border border-gray-100 rounded-lg">
          {g.steps.map((s, i) => (
            <li key={i} className="p-4 sm:grid sm:grid-cols-[2rem_1fr_auto] sm:gap-4 sm:items-start">
              <span className="hidden sm:flex w-7 h-7 rounded-full bg-blue-50 text-blue-700 text-sm font-semibold items-center justify-center" aria-hidden="true">
                {i + 1}
              </span>
              <div className="min-w-0">
                <div className="font-medium text-gray-900">
                  <span className="sm:hidden text-blue-700">{i + 1}. </span>
                  {s.title}
                </div>
                <div className="text-sm text-gray-600 mt-1 leading-relaxed">{s.calc}</div>
                {s.law && <div className="text-xs text-gray-500 mt-1">{s.law}</div>}
              </div>
              <div className="mt-2 sm:mt-0 text-right font-semibold text-gray-900 whitespace-nowrap">{s.value}</div>
            </li>
          ))}
        </ol>

        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3">
          <span className="font-medium text-emerald-900">{g.result.label}</span>
          <span className="text-lg font-bold text-emerald-800 whitespace-nowrap">{g.result.value}</span>
        </div>
        {g.note && <p className="text-sm text-gray-600 leading-relaxed mt-4">{g.note}</p>}
      </section>

      {g.tables?.map((tb, ti) => (
        <section key={ti} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-3">{tb.heading}</h2>
          {tb.intro && <p className="text-gray-700 leading-relaxed mb-4">{tb.intro}</p>}
          <div className="table-scroll -mx-4 px-2 sm:-mx-2">
            {/* Числовые таблицы на телефоне — 13 px: иначе пять столбцов не помещаются в 309 px */}
            <table className={`w-full border-collapse ${tb.text ? 'text-sm' : 'text-[13px] sm:text-sm'}`}>
              <thead>
                <tr className="bg-gray-50">
                  {tb.columns.map((c, ci) => (
                    <th key={ci} scope="col" className={`px-1.5 sm:px-3 py-2 font-semibold text-gray-700 border-b border-gray-200 ${ci === 0 || tb.text ? 'text-left' : 'text-right'}`}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tb.rows.map((r, ri) => (
                  <tr key={ri} className="border-b border-gray-100 last:border-0">
                    {r.map((cell, ci) => (
                      ci === 0
                        ? <th key={ci} scope="row" className={`px-1.5 sm:px-3 py-2 text-left font-medium text-gray-900${tb.text ? ' align-top' : ''}`}>{glueNumbers(cell)}</th>
                        : <td key={ci} className={`px-1.5 sm:px-3 py-2 text-gray-800 ${tb.text ? 'text-left align-top' : 'text-right whitespace-nowrap'}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {tb.note && <p className="text-xs text-gray-500 leading-relaxed mt-3">{tb.note}</p>}
        </section>
      ))}

      <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="p-2 bg-amber-50 rounded-xl flex-shrink-0">
            <Scale className="w-5 h-5 text-amber-700" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">{g.lawHeading ?? L.law}</h2>
        </div>
        <ul className="space-y-3">
          {g.laws.map((law, li) => {
            const href = law.url ?? (law.doc ? lawUrl(law.doc, lang) : undefined);
            return (
              <li key={li} className="flex gap-3">
                <BookOpen className="w-4 h-4 text-gray-400 mt-1 flex-shrink-0" aria-hidden="true" />
                <div className="min-w-0 text-sm leading-relaxed">
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 hover:text-blue-900 hover:underline">
                      {law.act}, {law.article}
                      <ExternalLink className="inline w-3 h-3 ml-1 align-baseline" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="font-medium text-gray-900">{law.act}, {law.article}</span>
                  )}
                  <span className="text-gray-700"> — {law.what}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
