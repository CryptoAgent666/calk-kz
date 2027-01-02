import { OGPO_CORRECTION_ACT, OGPO_DRAFT, OGPO_REGIONS, OGPO_TERM_DAYS } from './ogpoCoefficients';
import { ogpoPremium, type OgpoInput } from '../utils/ogpoPremium';
import { MRP } from './budgetConstants';

/**
 * Цены ОГПО для текстов (FAQ, быстрый ответ): всё считается из data/ogpoCoefficients.ts.
 * Подключены в i18n/config.ts как defaultVariables — FAQ-разметка (structuredData.ts) переменных не передаёт.
 */
const NBSP = String.fromCharCode(160);
const n = (x: number, digits = 0) => {
  const [int, part] = x.toFixed(digits).split('.');
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + (part && +part ? `,${part.replace(/0+$/, '')}` : '');
};

const CAR: OgpoInput = { region: 'almaty-city', vehicle: 'passenger-car', drivers: [{ young: false, novice: false, bmClass: '3' }] };
const price = (change: Partial<OgpoInput> = {}) => ogpoPremium({ ...CAR, ...change });
const byPrice = [...OGPO_REGIONS].sort((a, b) => price({ region: a.id }).total - price({ region: b.id }).total);

export const ogpoVars = {
  ogBase: n(1.9 * MRP, 2),
  ogAlmaty: n(price().total),
  ogAstana: n(price({ region: 'astana-city' }).total),
  ogShymkent: n(price({ region: 'shymkent-city' }).total),
  ogMin: n(price({ region: byPrice[0].id }).total),
  ogMax: n(price({ region: byPrice[byPrice.length - 1].id }).total),
  ogFirst: n(price({ drivers: [{ young: false, novice: false, bmClass: 'first' }] }).total),
  ogClass13: n(price({ drivers: [{ young: false, novice: false, bmClass: '13' }] }).total),
  ogCompany: n(price({ owner: 'company' }).total),
  ogTaxi: n(price({ owner: 'ip', carrier: true }).total),
  ogSeason: n(price({ plan: 'season', days: 184 }).total),
  ogTransit: n(price({ plan: 'transit', days: 10 }).total),
  ogEntry: n(price({ plan: 'entry', entryTerm: 0 }).total),
  ogSeasonMin: n(OGPO_TERM_DAYS.season.min),
  ogActYear: String(OGPO_CORRECTION_ACT.year),
  ogDraftAlmaty: n(price().draft as number),
  ogDraftAstana: n(price({ region: 'astana-city' }).draft as number),
  ogDraftUp: String(OGPO_REGIONS.filter((r) => r.draftCoeff > r.correctionCoeff).length),
  ogDraftPublishedRu: OGPO_DRAFT?.published.ru ?? '',
  ogDraftPublishedKk: OGPO_DRAFT?.published.kk ?? '',
  ogDraftCheckedRu: OGPO_DRAFT?.checked.ru ?? '',
  ogDraftCheckedKk: OGPO_DRAFT?.checked.kk ?? '',
};
