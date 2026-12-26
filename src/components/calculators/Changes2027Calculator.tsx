import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ArrowRight, ExternalLink } from 'lucide-react';
import { CHANGES_2027, type Audience } from '../../data/changes2027';
import { localizeLawUrl } from '../../utils/lawUrl';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { QuickAnswer } from '../ui/QuickAnswer';
import LocalizedLink from '../LocalizedLink';
import { NextSteps } from '../ui/NextSteps';

const MRP_2026 = 4325;
const MRP_2027 = 4693;
const FILTERS: Audience[] = ['all', 'employee', 'business', 'benefits'];

/**
 * «Что меняется с 1 января 2027» — справочная страница с пересчётом МРП.
 * Данные и источники — data/changes2027.ts.
 */
export default function Changes2027Calculator() {
  const { t, i18n } = useTranslation('calculators');
  const lang: 'ru' | 'kk' = i18n.language === 'kk' ? 'kk' : 'ru';
  const [filter, setFilter] = useState<Audience>('all');
  const [mrpCount, setMrpCount] = useState('10');

  const items = useMemo(
    () => (filter === 'all' ? CHANGES_2027 : CHANGES_2027.filter((c) => c.audience.includes(filter))),
    [filter]
  );

  const n = Math.max(0, parseFloat(mrpCount.replace(',', '.')) || 0);
  const fmt = (v: number) => v.toLocaleString('ru-KZ', { maximumFractionDigits: 2 });

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <CalendarDays className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('changes-2027.heading')}</h1>
            <p className="text-gray-600">{t('changes-2027.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="changes-2027" />

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{t('changes-2027.mrpTitle')}</h2>
        <div className="grid sm:grid-cols-4 gap-4 items-end">
          <label className="block">
            <span className="block text-sm font-medium text-gray-700 mb-2">{t('changes-2027.mrpInput')}</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={mrpCount}
              onChange={(e) => setMrpCount(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
          </label>
          <div className="rounded-lg bg-gray-50 p-3">
            <div className="text-xs text-gray-500">{t('changes-2027.in2026')}</div>
            <div className="text-lg font-semibold text-gray-900">{fmt(n * MRP_2026)}&nbsp;₸</div>
          </div>
          <div className="rounded-lg bg-emerald-50 p-3">
            <div className="text-xs text-emerald-700">{t('changes-2027.in2027')}</div>
            <div className="text-lg font-semibold text-emerald-800">{fmt(n * MRP_2027)}&nbsp;₸</div>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <div className="text-xs text-gray-500">{t('changes-2027.diff')}</div>
            <div className="text-lg font-semibold text-gray-900">+{fmt(n * (MRP_2027 - MRP_2026))}&nbsp;₸</div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label={t('changes-2027.filterLabel')}>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
              filter === f ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {t(`changes-2027.filter_${f}`)}
          </button>
        ))}
      </div>

      <h2 className="text-xl font-semibold text-gray-900 mb-4">{t('changes-2027.listTitle')}</h2>
      <div className="grid md:grid-cols-2 gap-4 mb-8">
        {items.map((c) => (
          <article key={c.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <h3 className="font-semibold text-gray-900 mb-3">{c.title[lang]}</h3>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-2.5 py-1 rounded-md bg-gray-100 text-gray-600 text-sm">
                2026: {c.before[lang]}
              </span>
              <ArrowRight className="w-4 h-4 text-gray-400" aria-hidden="true" />
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 text-sm font-semibold">
                2027: {c.after[lang]}
              </span>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed mb-3">{c.note[lang]}</p>
            <div className="flex flex-wrap gap-2 mb-3">
              {c.calculators.map((id) => (
                <LocalizedLink
                  key={id}
                  to={`/calculator/${id}`}
                  className="text-xs px-2.5 py-1 rounded-md border border-blue-200 text-blue-700 hover:bg-blue-50"
                >
                  {t(`${id}.title`)}
                </LocalizedLink>
              ))}
            </div>
            <a
              href={localizeLawUrl(c.sourceUrl, lang)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
            >
              {c.source[lang]}
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </article>
        ))}
      </div>

      <NextSteps calculatorId="changes-2027" />

      <FAQSection
        items={[1, 2, 3, 4, 5].map((k) => ({ question: t(`changes-2027.faq.q${k}`), answer: t(`changes-2027.faq.a${k}`) }))}
        sources={[
          { title: lang === 'kk' ? '2027–2029 жылдарға арналған республикалық бюджет туралы заң № 14-I' : 'Закон о бюджете на 2027–2029 годы № 14-I', url: 'https://adilet.zan.kz/rus/docs/Z2600000014' },
          { title: lang === 'kk' ? 'ҚР Салық кодексі' : 'Налоговый кодекс РК', url: 'https://old.adilet.zan.kz/rus/docs/K2500000214' },
          { title: lang === 'kk' ? 'ҚР Әлеуметтік кодексі' : 'Социальный кодекс РК', url: 'https://old.adilet.zan.kz/rus/docs/K2300000224' },
        ]}
      />
      <LegalDisclaimer type="tax" />
      <ExpertBlock />
      <EmbedWidget calculatorId="changes-2027" calculatorTitle={t('changes-2027.heading')} />
      <LastUpdated calculatorId="changes-2027" />
    </div>
  );
}
