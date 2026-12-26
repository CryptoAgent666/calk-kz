import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Cat, Dog } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { PageGuide } from '../ui/PageGuide';
import { RangeSlider } from '../ui/RangeSlider';
import { QuickAnswer } from '../ui/QuickAnswer';
import { getSources } from '../../data/calculatorSources';
import { petAgeGuide } from '../../data/guides/pet-age';
import { DOG_SIZES, type DogSize, GIANT_RANGE, humanAge, lifeStage, maxYears, type PetType, yearsLeft } from '../../data/petAge';
import { pluralize } from '../../utils/pluralize';

const PETS: { type: PetType; icon: string }[] = [{ type: 'dog', icon: '🐕' }, { type: 'cat', icon: '🐈' }];

export default function PetAgeCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const tr = (key: string, vars?: Record<string, string | number>): string => t(`pet-age.${key}`, vars) as string;
  const [type, setType] = useState<PetType>('dog');
  const [size, setSize] = useState<DogSize>('medium');
  const [yearsInput, setYears] = useState(5);
  const [months, setMonths] = useState(0);

  const limit = maxYears(type, size);
  const years = Math.min(yearsInput, limit);
  const total = years + months / 12;
  const lang = i18n.language;
  const yearWord = (n: number) => pluralize(lang, n, 'год', 'года', 'лет');
  // «до 1 года», «до 5 лет», «ещё около 21 года»
  const yearGenitive = (n: number) => pluralize(lang, n, 'года', 'лет', 'лет');

  const human = Math.round(humanAge(type, size, total));
  const stage = tr(`stages.${lifeStage(type, size, total)}`);
  const age = [
    years > 0 && `${years} ${yearWord(years)}`,
    months > 0 && `${months} ${pluralize(lang, months, 'месяц', 'месяца', 'месяцев')}`,
  ].filter(Boolean).join(' ');

  // «Собаке 5 лет 3 месяца — это», «5 жас 3 айлық ит адам жасымен»
  const ageAs = tr(years > 0 && months > 0 ? 'ageBoth' : years > 0 ? 'ageYears' : 'ageMonths', { age, years, months });

  const left = Math.round(yearsLeft(type, total));
  const leftText = left < 1 ? tr('leftLess') : left === 1 ? tr('leftOne') : tr('leftMany', { n: left, word: yearGenitive(left) });
  const future = type === 'dog' && size === 'giant' ? tr('futureGiant', { range: GIANT_RANGE })
    : years < 1 ? tr(`futureBaby.${type}`, { n: left })
      : tr(`future.${type}`, { age: `${years} ${yearGenitive(years)}`, years, left: leftText });

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center gap-3">
        <div className="w-10 h-10 bg-amber-700 rounded-lg flex items-center justify-center flex-shrink-0">
          {type === 'dog' ? <Dog className="w-5 h-5 text-white" aria-hidden="true" /> : <Cat className="w-5 h-5 text-white" aria-hidden="true" />}
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">{tr('title')}</h1>
          <p className="text-gray-600">{tr('subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="pet-age" />

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
        <div role="group" aria-label={tr('type')} className="flex gap-2">
          {PETS.map((p) => (
            <button key={p.type} type="button" onClick={() => setType(p.type)} aria-pressed={type === p.type}
              className={`flex-1 min-h-[44px] p-3 rounded-lg border text-lg ${type === p.type ? 'bg-amber-700 text-white border-amber-700' : 'bg-white border-gray-300 text-gray-900'}`}>
              <span aria-hidden="true">{p.icon}</span> {tr(p.type)}
            </button>
          ))}
        </div>

        {type === 'dog' && (
          <div role="group" aria-labelledby="pet-age-size">
            <div id="pet-age-size" className="text-sm font-medium text-gray-700 mb-2">{tr('size')}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DOG_SIZES.map((s) => (
                <button key={s} type="button" onClick={() => setSize(s)} aria-pressed={size === s}
                  className={`p-3 rounded-lg border text-sm text-left ${size === s ? 'bg-amber-50 border-amber-600 ring-1 ring-amber-600' : 'bg-white border-gray-300'}`}>
                  <span className="block font-medium text-gray-900">{tr(`sizes.${s}`)}</span>
                  <span className="block text-xs text-gray-600">{tr(`sizeHints.${s}`)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <RangeSlider label={tr('years')} value={years} onChange={setYears} min={0} max={limit} step={1} formatValue={(v) => `${v} ${yearWord(v)}`} />
          <RangeSlider label={tr('months')} value={months} onChange={setMonths} min={0} max={11} step={1} formatValue={(v) => `${v} ${tr('monthsShort')}`} />
        </div>

        <div className="bg-amber-50 rounded-lg p-6 border border-amber-200 text-center" aria-live="polite">
          {total > 0 ? (
            <>
              <div className="text-gray-700">{tr(`result.${type}`, { age: ageAs })}</div>
              <div className="text-6xl font-bold text-amber-800 my-2">{human}</div>
              <div className="text-lg text-gray-800">{pluralize(lang, human, tr('human.one'), tr('human.few'), tr('human.many'))}</div>
              <div className="inline-block mt-3 px-3 py-1 bg-white rounded-full text-sm font-medium text-gray-900 border border-amber-300">{tr('stage')}: {stage.toLowerCase()}</div>
            </>
          ) : <p className="text-gray-700">{tr('empty')}</p>}
        </div>

        {total > 0 && <p className="text-sm text-gray-700">{future} {tr('futureNote')}</p>}
      </div>

      {total > 0 && (
        <div className="mt-8">
          <ExportButtons
            data={{
              title: tr('title'),
              subtitle: tr(type),
              sections: [{ title: tr('results'), data: [
                { label: tr('animalAge'), value: age },
                ...(type === 'dog' ? [{ label: tr('size'), value: tr(`sizes.${size}`) }] : []),
                { label: tr('humanYears'), value: `${human} ${yearWord(human)}` },
                { label: tr('stage'), value: stage },
              ] }],
              footer: 'Calk.kz',
            }}
            filename="pet-age"
          />
        </div>
      )}

      <PageGuide guide={petAgeGuide} />

      <ExpertBlock />
      <FAQSection
        items={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ question: tr(`faq.q${n}`), answer: tr(`faq.a${n}`) }))}
        sources={getSources('pet-age')}
      />
      <EmbedWidget calculatorId="pet-age" calculatorTitle={tr('title')} />
      <LastUpdated calculatorId="pet-age" />
    </div>
  );
}
