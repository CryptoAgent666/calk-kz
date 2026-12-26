import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, ExternalLink, Scale } from 'lucide-react';
import Breadcrumbs from './Breadcrumbs';
import LocalizedLink from './LocalizedLink';
import NotFoundPage from './NotFoundPage';
import { MRP_ACTS, MRP_AMOUNTS, findMrpAmount, mrpSlug } from '../data/mrpAmounts';
import { MRP_BY_YEAR, MRP_CURRENT_YEAR, MRP_FAMILY_BENEFITS_2027, mrpLabel, mrpTenge, mrpYears } from '../data/mrpRates';
import { useLocalizedNavigate } from '../hooks/useLocalizedNavigate';

/**
 * «N МРП в тенге» — ответ на запрос, суммы по годам и где сумма встречается в законах.
 * Рендер детерминированный (числа без Intl) — пререндер совпадает с гидратацией.
 */

const NBSP = '\u00a0';
const tenge = mrpTenge;
// «10 000 МРП», «60 км/ч» в фактах набраны обычными пробелами — на телефоне число рвалось
// посреди разрядов («200–10 / 000 МРП»). Разряды и «число + единица» склеиваем NBSP.
const nb = (text: string) => text
  .replace(/(\d) (?=\d{3}(?!\d))/g, `$1${NBSP}`)
  .replace(/(\d) (?=(МРП|АЕК|₸|км|см³))/g, `$1${NBSP}`);

export default function MrpAmountPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { t, i18n } = useTranslation();
  const navigate = useLocalizedNavigate();
  const kk = i18n.language === 'kk';
  const amount = findMrpAmount(slug);

  if (!amount) {
    return <NotFoundPage onNavigateHome={() => navigate('/')} />;
  }

  const { n, facts } = amount;
  const unit = kk ? 'АЕК' : 'МРП';
  const label = `${mrpLabel(n)}${NBSP}${unit}`;
  const cur = MRP_CURRENT_YEAR;
  const next = MRP_BY_YEAR[cur + 1] ? cur + 1 : null;
  const years = mrpYears();
  const converterTitle = t('calculators:mrp-converter.title');
  const lawUrl = (doc: string) => `https://adilet.zan.kz/${kk ? 'kaz' : 'rus'}/docs/${doc}`;

  const lead = kk
    ? `${cur} жылы ${label} = ${tenge(n, MRP_BY_YEAR[cur])} (1 АЕК = ${tenge(1, MRP_BY_YEAR[cur])}).` +
      (next ? ` ${next} жылғы 1 қаңтардан — ${tenge(n, MRP_BY_YEAR[next])} (АЕК ${tenge(1, MRP_BY_YEAR[next])}).` : '')
    : `В ${cur} году ${label} = ${tenge(n, MRP_BY_YEAR[cur])} (1 МРП = ${tenge(1, MRP_BY_YEAR[cur])}).` +
      (next ? ` С 1 января ${next} года — ${tenge(n, MRP_BY_YEAR[next])} (МРП ${tenge(1, MRP_BY_YEAR[next])}).` : '');

  const cards = [cur, ...(next ? [next] : [cur - 1])].filter((y) => MRP_BY_YEAR[y]);

  const rules = kk
    ? [
        { text: 'Салықтар, шегерімдер мен шектер — тиісті жылдың 1 қаңтарындағы АЕК бойынша.', ref: 'ҚР Салық кодексі, 99, 403, 718-баптар', doc: MRP_ACTS.nk.doc },
        { text: 'Әкімшілік айыппұл — құқық бұзушылық күніндегі емес, іс қозғалған кездегі АЕК бойынша.', ref: 'ҚР ӘҚБтК, 44-бап 1-бөлік', doc: MRP_ACTS.koap.doc },
        { text: 'Қылмыстық айыппұл — қылмыстық құқық бұзушылық жасалған кездегі АЕК бойынша.', ref: 'ҚР ҚК, 41-бап 1-бөлік', doc: MRP_ACTS.uk.doc },
      ]
    : [
        { text: 'Налоги, вычеты и пороги — по МРП на 1 января соответствующего года.', ref: 'НК РК, ст. 99, 403, 718', doc: MRP_ACTS.nk.doc },
        { text: 'Административный штраф — по МРП на момент возбуждения дела, а не на день нарушения.', ref: 'КоАП РК, ст. 44 ч. 1', doc: MRP_ACTS.koap.doc },
        { text: 'Уголовный штраф — по МРП на момент совершения уголовного правонарушения.', ref: 'УК РК, ст. 41 ч. 1', doc: MRP_ACTS.uk.doc },
      ];
  const familyNote = MRP_BY_YEAR[2027] && cur <= 2027
    ? (kk
        ? `2027 жылы балалы отбасыларға берілетін жәрдемақылар, арнаулы мемлекеттік жәрдемақы және жерлеуге берілетін жәрдемақы ${tenge(1, MRP_FAMILY_BENEFITS_2027)} АЕК бойынша есептеледі (2027–2029 жылдарға арналған республикалық бюджет туралы заң, 11-бап).`
        : `В 2027 году пособия семьям с детьми, специальное государственное пособие и пособие на погребение считают по МРП ${tenge(1, MRP_FAMILY_BENEFITS_2027)} (Закон о республиканском бюджете на 2027–2029 годы, ст. 11).`)
    : null;

  return (
    <div className="max-w-4xl mx-auto">
      <Breadcrumbs
        items={[
          { label: converterTitle, path: '/calculator/mrp-converter/' },
          { label },
        ]}
      />

      <div className="flex items-center space-x-3 mb-4">
        <div className="w-10 h-10 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <ArrowLeftRight className="w-5 h-5 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">{kk ? `${label} қанша теңге` : `${label} в тенге`}</h1>
      </div>

      <p className="text-gray-700 mb-6">{lead}</p>

      <div className="grid grid-cols-2 gap-3 mb-8">
        {cards.map((y) => (
          <div key={y} className={`rounded-xl border p-4 ${y === cur ? 'border-cyan-200 bg-gradient-to-r from-cyan-50 to-blue-50' : 'border-gray-100 bg-white'}`}>
            <div className="text-sm text-gray-600">
              {y > cur ? (kk ? `${y} жылғы 1 қаңтардан` : `с 1 января ${y}`) : (kk ? `${y} жыл` : `${y} год`)}
            </div>
            <div className={`text-xl sm:text-2xl font-bold ${y === cur ? 'text-cyan-700' : 'text-gray-900'}`}>{tenge(n, MRP_BY_YEAR[y])}</div>
            <div className="text-xs text-gray-500">{kk ? `АЕК ${tenge(1, MRP_BY_YEAR[y])}` : `МРП ${tenge(1, MRP_BY_YEAR[y])}`}</div>
          </div>
        ))}
      </div>

      <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{kk ? `${label} жылдар бойынша` : `${label} по годам`}</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th className="py-1.5 pr-2 font-medium">{kk ? 'Жыл' : 'Год'}</th>
              <th className="py-1.5 px-2 font-medium text-right">{kk ? '1 АЕК' : '1 МРП'}</th>
              <th className="py-1.5 pl-2 font-medium text-right">{label}</th>
            </tr>
          </thead>
          <tbody>
            {years.map((y) => (
              <tr key={y} className="border-b border-gray-100">
                <td className={`py-1.5 pr-2 ${y === cur ? 'font-medium text-gray-900' : 'text-gray-600'}`}>{y}</td>
                <td className="py-1.5 px-2 text-right text-gray-700 whitespace-nowrap">{tenge(1, MRP_BY_YEAR[y])}</td>
                <td className={`py-1.5 pl-2 text-right whitespace-nowrap ${y === cur ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>{tenge(n, MRP_BY_YEAR[y])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-gray-500 mt-3">
          {kk
            // ⚠️ Rollover: номер закона о бюджете на следующий год
            ? 'АЕК жыл сайын республикалық бюджет туралы заңмен бекітіледі; 2027 жылғы мән — 2026 жылғы 30 қарашадағы № 14-I заң.'
            : 'МРП каждый год утверждает закон о республиканском бюджете; значение на 2027 год — Закон от 30.11.2026 № 14-I.'}
        </p>
      </section>

      <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Scale className="w-5 h-5 text-cyan-600" />
          {kk ? `${label} қай жерде кездеседі` : `Где встречается ${label}`}
        </h2>
        <ul className="space-y-3">
          {facts.map((f, i) => {
            const act = MRP_ACTS[f.act];
            const ref = kk ? f.refKk : f.refRu;
            return (
              <li key={i} className="border-l-2 border-cyan-200 pl-3">
                <div className="text-gray-900">{nb(kk ? f.kk : f.ru)}</div>
                <div className="text-sm text-gray-500 mt-0.5 flex flex-wrap gap-x-3 gap-y-1">
                  <a href={lawUrl(act.doc)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800">
                    {kk ? act.kk : act.ru}{ref ? `, ${ref}` : ''}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {f.calc && (
                    <LocalizedLink to={`/calculator/${f.calc}/`} className="text-cyan-700 hover:text-cyan-900">
                      {t(`calculators:${f.calc}.title`)} →
                    </LocalizedLink>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{kk ? 'Қай жылдың АЕК-і алынады' : 'МРП какого года брать'}</h2>
        <ul className="space-y-2 text-gray-700">
          {rules.map((r, i) => (
            <li key={i}>
              {nb(r.text)}{' '}
              <a href={lawUrl(r.doc)} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:text-blue-800 whitespace-nowrap">
                {r.ref}
              </a>
            </li>
          ))}
          {familyNote && <li>{nb(familyNote)}</li>}
        </ul>
      </section>

      <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">{kk ? 'Басқа сомалар' : 'Другие суммы'}</h2>
        <div className="flex flex-wrap gap-2 mb-4">
          {MRP_AMOUNTS.map((a) => (
            a.n === n ? (
              <span key={a.n} className="inline-flex min-h-[44px] items-center px-3 rounded-lg border border-cyan-500 bg-cyan-50 text-cyan-700 text-sm font-medium">
                {mrpLabel(a.n)}{NBSP}{unit}
              </span>
            ) : (
              <LocalizedLink key={a.n} to={`/mrp/${mrpSlug(a.n)}/`} className="inline-flex min-h-[44px] items-center px-3 rounded-lg border border-gray-200 text-gray-700 text-sm hover:bg-gray-50">
                {mrpLabel(a.n)}{NBSP}{unit}
              </LocalizedLink>
            )
          ))}
        </div>
        <LocalizedLink to="/calculator/mrp-converter/" className="inline-flex items-center gap-2 text-cyan-700 hover:text-cyan-900 font-medium">
          <ArrowLeftRight className="w-4 h-4" />
          {kk ? 'Кез келген соманы конвертерде есептеңіз — АЕК пен ЕТЖ екі бағытта' : 'Любую сумму — в конвертере МРП и МЗП, в обе стороны'}
        </LocalizedLink>
      </section>
    </div>
  );
}
