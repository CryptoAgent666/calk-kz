import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Scale } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { NextSteps } from '../ui/NextSteps';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { moralDamageGuide } from '../../data/guides/moral-damage';
import {
  AWARDED_SHARE, awardedAtLeast, casesOf, CLAIMED_CASES, courtFee, CRIMINAL_CASE, FUND_MRP, INCOME_TAX_RATE, LAWYER_CAP_MRP,
  MORAL_CASES, MORAL_CATEGORIES, MRP, practiceOf, shortRange, shortSum, type MoralCategory,
} from '../../data/moralDamageCases';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { pluralizeRu } from '../../utils/pluralize';

const FIRST_CASES = 4;

const inputClass = 'w-full px-3 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-violet-600 focus:border-transparent';
const chip = (active: boolean) =>
  `px-3 py-2 min-h-[44px] rounded-lg border text-sm text-left ${active ? 'bg-violet-700 text-white border-violet-700' : 'bg-white text-gray-800 border-gray-300'}`;

const toNumber = (s: string) => Math.max(0, parseFloat(s) || 0);
const upTo = (n: number, digits = 0) => n.toLocaleString(NUMBER_LOCALE, { maximumFractionDigits: digits });
const tenge = (n: number) => `${upTo(n, 2)}\u00A0₸`;

export default function MoralDamageCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, options?: Record<string, unknown>) => t(`moral-damage.${key}`, options) as string;
  const kk = i18n.language === 'kk';

  const [category, setCategory] = useState<MoralCategory>('light');
  // null — сумма по умолчанию: верхняя граница половины решений, меняется вместе с категорией
  const [ownClaim, setOwnClaim] = useState<string | null>(null);
  const [relatives, setRelatives] = useState('1');
  const [inCriminalCase, setInCriminalCase] = useState(false);
  const [breadwinner, setBreadwinner] = useState(false);
  const [removal, setRemoval] = useState(true);
  const [detained, setDetained] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const practice = practiceOf(category);
  const cases = casesOf(category);
  const claimText = ownClaim ?? String(practice.high);
  const claim = toNumber(claimText);
  const people = category === 'death' ? Math.min(20, Math.max(1, Math.floor(toNumber(relatives)))) : 1;
  const fee = courtFee(category, claim, { inCriminalCase, breadwinner, removal, detained });
  const reached = awardedAtLeast(category, claim);
  const fund = category === 'death' ? FUND_MRP.death : category === 'severe' ? FUND_MRP.severe : 0;

  const short = (n: number) => `${shortSum(n, kk)}\u00A0₸`;
  const range = (from: number, to: number) => `${shortRange(from, to, kk)}\u00A0₸`;
  const mrp = (n: number) => `${upTo(n / MRP)}\u00A0${kk ? 'АЕК' : 'МРП'}`;
  const decisions = (n: number) => `${n}\u00A0${kk ? 'шешім' : pluralizeRu(n, 'решение', 'решения', 'решений')}`;

  const practiceRows = [
    { label: tr('median'), value: short(practice.median) },
    { label: tr('inMrp'), value: mrp(practice.median) },
    { label: tr('extremes'), value: range(practice.min, practice.max) },
    ...(people > 1 ? [{ label: tr('family', { n: people }), value: range(practice.low * people, practice.high * people) }] : []),
    { label: tr('afterTax'), value: short(practice.median * (1 - INCOME_TAX_RATE)) },
  ];
  const claimRows = [
    { label: tr('reached'), value: tr('reachedValue', { n: reached, total: practice.count }) },
    { label: tr('courtFee'), value: tenge(fee.amount) },
    { label: tr('lawyer'), value: tr('lawyerValue', { sum: tenge(LAWYER_CAP_MRP * MRP) }) },
    ...(fund ? [{ label: tr('fund', { n: fund }), value: tenge(fund * MRP) }] : []),
  ];
  const feeNote = fee.kind === 'free'
    ? tr(inCriminalCase && CRIMINAL_CASE.includes(category) ? 'feeNotes.criminalCase' : 'feeNotes.free')
    : tr(`feeNotes.${fee.kind}`) + (removal && (category === 'honor' || category === 'photo') ? ` ${tr('feeNotes.removal')}` : '');

  const pick = (c: MoralCategory) => {
    setCategory(c);
    setOwnClaim(null);
    setShowAll(false);
  };

  const row = (label: string, text: string) => (
    <div key={label} className="flex justify-between items-baseline gap-3 py-2 text-gray-800">
      <span className="min-w-0">{label}</span>
      <span className="text-right whitespace-nowrap font-medium text-gray-900">{text}</span>
    </div>
  );
  const check = (id: string, checked: boolean, set: (v: boolean) => void) => (
    <label htmlFor={`moral-${id}`} className="flex items-start gap-3 min-h-[44px] py-2 text-sm text-gray-800 cursor-pointer">
      <input id={`moral-${id}`} type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)}
        className="mt-0.5 w-5 h-5 flex-shrink-0 accent-violet-700" />
      <span>{tr(`options.${id}`)}</span>
    </label>
  );

  const exportData = {
    title: tr('heading'),
    subtitle: tr(`categories.${category}`),
    sections: [
      { title: tr('resultsTitle'), data: [{ label: tr('usual'), value: range(practice.low, practice.high) }, ...practiceRows] },
      { title: tr('claimTitle', { sum: tenge(claim) }), data: claimRows },
    ],
    footer: 'calk.kz',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 flex-shrink-0 bg-gradient-to-r from-violet-600 to-purple-700 rounded-lg flex items-center justify-center">
          <Scale className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{tr('heading')}</h1>
          <p className="text-gray-600">{tr('subtitle', { n: MORAL_CASES.length })}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="moral-damage" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
          <h2 className="text-xl font-semibold text-gray-900">{tr('parameters')}</h2>

          <div role="group" aria-labelledby="moral-category">
            <div id="moral-category" className="block text-sm font-medium text-gray-700 mb-2">{tr('category')}</div>
            <div className="grid grid-cols-2 gap-2">
              {MORAL_CATEGORIES.map((c) => (
                <button key={c} type="button" aria-pressed={category === c} onClick={() => pick(c)} className={chip(category === c)}>
                  {tr(`categories.${c}`)}
                </button>
              ))}
            </div>
          </div>

          {category === 'death' && (
            <div>
              <label htmlFor="moral-relatives" className="block text-sm font-medium text-gray-700 mb-1">{tr('relatives')}</label>
              <input id="moral-relatives" type="number" inputMode="numeric" min="1" max="20" step="1" value={relatives}
                onChange={(e) => setRelatives(e.target.value)} className={inputClass} />
              <p className="mt-1 text-xs text-gray-600">{tr('relativesHint')}</p>
            </div>
          )}

          <div>
            <label htmlFor="moral-claim" className="block text-sm font-medium text-gray-700 mb-1">{tr('claim')}</label>
            <input id="moral-claim" type="number" inputMode="numeric" min="0" step="any" value={claimText}
              onChange={(e) => setOwnClaim(e.target.value)} className={inputClass} />
            <p className="mt-1 text-xs text-gray-600">{tr('claimHint')}</p>
          </div>

          <div>
            {category === 'death' && check('breadwinner', breadwinner, setBreadwinner)}
            {(category === 'honor' || category === 'photo') && check('removal', removal, setRemoval)}
            {category === 'criminal' && check('detained', detained, setDetained)}
            {CRIMINAL_CASE.includes(category) && check('inCriminalCase', inCriminalCase, setInCriminalCase)}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">{tr('resultsTitle')}</h2>

          <div className="bg-gradient-to-r from-violet-50 to-purple-50 rounded-lg p-5 border border-violet-200">
            <div className="text-sm text-gray-700">{tr('usual')}</div>
            <div className="text-3xl font-bold text-violet-800">{range(practice.low, practice.high)}</div>
            <div className="text-sm text-gray-700 mt-1">{tr('usualHint', { decisions: decisions(practice.count) })}</div>
          </div>

          <div>
            <div className="divide-y divide-gray-100 text-sm">{practiceRows.map((r) => row(r.label, r.value))}</div>
            <p className="mt-1 text-xs text-gray-600">{tr('taxNote')}</p>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900">{tr('claimTitle', { sum: tenge(claim) })}</h3>
            <div className="divide-y divide-gray-100 text-sm">{claimRows.map((r) => row(r.label, r.value))}</div>
            <p className="mt-1 text-xs text-gray-600">{feeNote}{fund ? ` ${tr('fundNote')}` : ''}</p>
          </div>

          {claim > practice.max ? (
            <p className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">
              {tr('tooMuch', { max: short(practice.max) })}{fee.kind === 'percent' ? ` ${tr('tooMuchFee')}` : ''}
            </p>
          ) : (
            <p className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
              {tr('shareNote', { percent: upTo(AWARDED_SHARE * 100), n: CLAIMED_CASES.length })}
            </p>
          )}
        </div>
      </div>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900">{tr('casesTitle')}</h2>
        <p className="text-sm text-gray-600 mt-1">{tr(`categories.${category}`)}</p>
        <ul className="mt-3 divide-y divide-gray-100">
          {(showAll ? cases : cases.slice(0, FIRST_CASES)).map((c) => (
            <li key={c.url} className="py-3 sm:flex sm:justify-between sm:gap-4 text-sm">
              <div className="min-w-0">
                <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="text-blue-700 hover:text-blue-900 hover:underline">
                  {kk ? c.kk : c.ru}
                  <ExternalLink className="inline w-3 h-3 ml-1 align-baseline" aria-hidden="true" />
                </a>
                <span className="block text-xs text-gray-600 mt-0.5">{`${c.date.slice(5)}.${c.date.slice(0, 4)}`}</span>
              </div>
              <div className="mt-1 sm:mt-0 sm:text-right sm:whitespace-nowrap">
                <span className="font-semibold text-gray-900">{short(c.awarded)}</span>
                {c.claimed !== undefined && <span className="text-gray-600 sm:block"> {tr('claimed', { sum: short(c.claimed) })}</span>}
              </div>
            </li>
          ))}
        </ul>
        {cases.length > FIRST_CASES && (
          <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}
            className="mt-2 px-4 py-2 min-h-[44px] rounded-lg border border-gray-300 text-sm font-medium text-gray-800 bg-white">
            {showAll ? tr('showLess') : tr('showAll', { decisions: decisions(cases.length) })}
          </button>
        )}
        <p className="mt-3 text-xs text-gray-600">{tr('casesNote')}</p>
      </div>

      <div className="mt-8">
        <ExportButtons data={exportData} filename="moral-damage" />
      </div>

      <NextSteps calculatorId="moral-damage" />
      <PageGuide guide={moralDamageGuide} />
      <LegalDisclaimer type="legal" />
      <ExpertBlock />
      <CalculatorExamples calculatorId="moral-damage" />
      <MethodologySection calculatorId="moral-damage" />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('moral-damage')}
      />
      <EmbedWidget calculatorId="moral-damage" calculatorTitle={tr('heading')} />
      <LastUpdated calculatorId="moral-damage" />
    </div>
  );
}
