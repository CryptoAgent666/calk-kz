import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Delete, Hash } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { PageGuide } from '../ui/PageGuide';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { romanNumeralsGuide } from '../../data/guides/roman-numerals';
import {
  century, digits, type Item, itemAnswer, joinRoman, LETTERS, MAX_PLAIN, readInput, type Roman, romanParts, romanText, SAMPLE_YEAR, toRoman,
} from '../../data/romanNumerals';
import { NUMBER_LOCALE } from '../../utils/localeFormat';
import { NO_AD_INTENTS } from '../../utils/adIntents';

const EXAMPLES = [String(SAMPLE_YEAR), 'MCMXCIV', '158 39', 'XVI XXXV LXXI', '14.05.1998'];
const TABLE = Array.from({ length: 100 }, (_, i) => i + 1);
const YEAR_FROM = 1000;
const YEAR_TO = 2100;

/** Римское число с чертой над тысячами: 4000 — IV под чертой */
function RomanValue({ over, plain }: Roman) {
  return <>{over && <span className="border-t-2 border-current">{over}</span>}{plain}</>;
}

export default function RomanNumeralsCalculator() {
  const { t } = useTranslation('calculators');
  const tr = (key: string, vars?: Record<string, string | number>): string => t(`roman-numerals.${key}`, vars) as string;
  const num = (n: number) => n.toLocaleString(NUMBER_LOCALE, { useGrouping: n >= 10000 });
  const [input, setInput] = useState(String(SAMPLE_YEAR));
  const [copied, setCopied] = useState(false);

  const items = useMemo(() => readInput(input), [input]);
  const single = items.length === 1 ? items[0] : null;
  const good = items.filter((it) => it.kind === 'number' || it.kind === 'date');

  const change = (value: string) => { setInput(value.slice(0, 200)); setCopied(false); };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(single ? itemAnswer(single) : good.map((it) => `${it.source} = ${itemAnswer(it)}`).join('\n'));
      setCopied(true);
    } catch { /* буфер закрыт настройками браузера — число видно на экране */ }
  };

  const answer = (it: Item) => (it.kind === 'number' && it.from === 'arabic' ? <RomanValue {...romanParts(it.n)} /> : itemAnswer(it));
  const problem = (it: Item): string => (it.kind === 'range' ? tr('errorRange', { source: it.source })
    : it.kind === 'wrong' ? (it.fix ? tr('wrongFix', { source: it.source, roman: romanText(it.fix), n: num(it.fix) }) : tr('wrong', { source: it.source })) : '');
  const sum = (it: Item): string => (it.kind === 'number' ? digits(it.n).map((d) => (it.from === 'arabic' ? num(d.value) : joinRoman(d.roman))).join(' + ') : '');

  const copyButton = (
    <button type="button" onClick={copy} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg border border-amber-300 bg-white text-sm font-medium text-amber-900 hover:bg-amber-50">
      <Copy className="w-4 h-4" aria-hidden="true" />{tr(copied ? 'copied' : single ? 'copy' : 'copyAll')}
    </button>
  );

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center gap-3">
        <div className="w-10 h-10 bg-amber-700 rounded-lg flex items-center justify-center flex-shrink-0">
          <Hash className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="roman-numerals" />

      <div className={`${NO_AD_INTENTS} bg-white rounded-xl shadow-sm border border-gray-100 p-6`}>
        <label htmlFor="roman-numerals-input" className="block text-sm font-medium text-gray-700 mb-2">{tr('inputLabel')}</label>
        <input id="roman-numerals-input" type="text" value={input} onChange={(e) => change(e.target.value)}
          autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="roman-numerals-hint"
          className="w-full px-4 py-3 text-xl border border-gray-300 rounded-lg font-semibold text-gray-900 focus:ring-2 focus:ring-amber-600 focus:border-transparent" />
        <p id="roman-numerals-hint" className="mt-2 text-sm text-gray-600">{tr('inputHint')}</p>

        <div className="mt-3 grid grid-cols-8 gap-1 sm:gap-2 sm:max-w-md" role="group" aria-label={tr('keys')}>
          {LETTERS.map((c) => (
            <button key={c} type="button" onClick={() => change((/\d$/.test(input) ? '' : input) + c)}
              className="min-h-[44px] rounded-lg border border-gray-300 bg-gray-50 font-semibold text-gray-900 hover:bg-amber-50">{c}</button>
          ))}
          <button type="button" onClick={() => change(input.slice(0, -1))} aria-label={tr('erase')}
            className="min-h-[44px] rounded-lg border border-gray-300 bg-gray-50 flex items-center justify-center text-gray-700 hover:bg-amber-50">
            <Delete className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 rounded-lg bg-amber-50 border border-amber-200 p-5" aria-live="polite">
          {!items.length && <p className="text-gray-700">{tr('empty')}</p>}

          {single && (single.kind === 'number' || single.kind === 'date') && (
            <>
              <div className="text-sm text-gray-700">{tr(single.kind === 'date' ? 'dateLabel' : single.from === 'arabic' ? 'romanLabel' : 'arabicLabel', { source: single.source })}</div>
              <div className="mt-2 text-3xl sm:text-4xl font-bold text-amber-800 break-words">{answer(single)}</div>
              {single.kind === 'number' && single.n > MAX_PLAIN && <p className="mt-2 text-sm text-gray-700">{tr('barNote')}</p>}
              {single.kind === 'number' && single.n >= YEAR_FROM && single.n <= YEAR_TO && (
                <p className="mt-2 text-sm text-gray-700">{tr('centuryNote', { year: single.n, century: toRoman(century(single.n)) })}</p>
              )}
              <div className="mt-3">{copyButton}</div>
            </>
          )}

          {single && problem(single) && <p className="text-gray-900">{problem(single)}</p>}

          {items.length > 1 && (
            <>
              <div className="text-sm text-gray-700">{tr('manyLabel')}</div>
              <ul className="mt-2 divide-y divide-amber-200">
                {items.map((it, i) => (
                  <li key={i} className="py-2">
                    {problem(it) ? <span className="text-gray-900">{problem(it)}</span> : (
                      <>
                        <span className="text-lg text-gray-900">{it.source} = <strong className="text-amber-800">{answer(it)}</strong></span>
                        {it.kind === 'number' && digits(it.n).length > 1 && <span className="block text-sm text-gray-600">{sum(it)}</span>}
                      </>
                    )}
                  </li>
                ))}
              </ul>
              {good.length > 0 && <div className="mt-2">{copyButton}</div>}
            </>
          )}
        </div>

        {single?.kind === 'number' && digits(single.n).length > 0 && (
          <div className="mt-5">
            <h2 className="font-semibold text-gray-900">{tr('stepsTitle')}</h2>
            <dl className="mt-1 text-sm divide-y divide-gray-100">
              {digits(single.n).map((d) => (
                <div key={d.value} className="flex items-baseline justify-between gap-3 py-2">
                  <dt className="text-gray-700">{num(d.value)}{d.minus && ` = ${num(d.minus[0])} − ${num(d.minus[1])}`}</dt>
                  <dd className="font-semibold text-gray-900"><RomanValue {...d.roman} /></dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="mt-5">
          <h2 className="font-semibold text-gray-900">{tr('examples')}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" onClick={() => change(ex)}
                className="min-h-[44px] px-3 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-800 hover:bg-amber-50">{ex}</button>
            ))}
          </div>
        </div>
      </div>

      <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mt-8">
        <h2 className="text-xl font-bold text-gray-900 mb-3">{tr('tableTitle')}</h2>
        <ol className="grid grid-cols-3 sm:grid-cols-5 gap-x-4 text-sm">
          {TABLE.map((n) => (
            <li key={n} className="flex justify-between gap-2 border-b border-gray-100 py-1.5">
              <span className="text-gray-600 tabular-nums">{n}</span>
              <span className={`font-semibold ${n % 10 === 0 ? 'text-amber-800' : 'text-gray-900'}`}>{toRoman(n)}</span>
            </li>
          ))}
        </ol>
      </section>

      <PageGuide guide={romanNumeralsGuide} />

      <ExpertBlock />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('roman-numerals')}
      />
      <EmbedWidget calculatorId="roman-numerals" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="roman-numerals" />
    </div>
  );
}
