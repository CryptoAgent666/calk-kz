/**
 * Нормы сна и расчёт времени: одни и те же цифры в калькуляторе и в разборе на странице.
 *
 * - Норма и «допустимо» — National Sleep Foundation, 2015 (PMID 29073412, таблица панели экспертов).
 * - Сколько дети спят на самом деле — Цюрихское наблюдение, 493 ребёнка (PMID 12563055, табл. 1).
 *   Там считали время в постели, от укладывания до подъёма, поэтому засыпание малышам отдельно не прибавляем.
 * - Сколько малыш бодрствует между снами — Cleveland Clinic.
 * - Длина цикла 80–100 минут — NHLBI (NIH); медиана 96 минут — Базельский университет (PMID 37914631).
 * - Кофе за 8,8 часа до сна — обзор 24 исследований (PMID 36870101).
 */

export type SleepWho = 'adult' | 'school' | 'baby';
export type SleepStatus = 'norm' | 'ok' | 'low' | 'high';

interface SleepNorm {
  /** Рекомендованные часы сна в сутки */
  norm: [number, number];
  /** Границы, за которыми столько спать не рекомендуют */
  ok: [number, number];
}

export const NSF = {
  newborn: { norm: [14, 17], ok: [11, 19] },
  infant: { norm: [12, 15], ok: [10, 18] },
  toddler: { norm: [11, 14], ok: [9, 16] },
  preschool: { norm: [10, 13], ok: [8, 14] },
  school: { norm: [9, 11], ok: [7, 12] },
  teen: { norm: [8, 10], ok: [7, 11] },
  young: { norm: [7, 9], ok: [6, 11] },
  adult: { norm: [7, 9], ok: [6, 10] },
  senior: { norm: [7, 8], ok: [5, 9] },
} satisfies Record<string, SleepNorm>;

export interface SleepAge {
  id: string;
  who: SleepWho;
  group: keyof typeof NSF;
  ru: string;
  kk: string;
  /** В среднем спят за сутки, часов */
  total?: number;
  /** В среднем спят днём — среди тех, кто днём спит */
  day?: number;
  /** В среднем ночью */
  night?: number;
  /** Сколько процентов детей этого возраста спят днём */
  napShare?: number;
  /** Сколько раз спят днём; первое значение — по умолчанию */
  naps?: number[];
  /** Сколько часов бодрствуют между снами (до полугода) */
  awake?: [number, number];
}

export const SLEEP_AGES: SleepAge[] = [
  { id: 'm0', who: 'baby', group: 'newborn', ru: 'до 1 месяца', kk: '1 айға дейін', awake: [0.5, 1] },
  { id: 'm1', who: 'baby', group: 'newborn', ru: '1–3 месяца', kk: '1–3 ай', awake: [1, 2] },
  { id: 'm4', who: 'baby', group: 'infant', ru: '4 месяца', kk: '4 ай', awake: [1.25, 2.5] },
  { id: 'm5', who: 'baby', group: 'infant', ru: '5 месяцев', kk: '5 ай', awake: [2, 4] },
  { id: 'm6', who: 'baby', group: 'infant', ru: '6–8 месяцев', kk: '6–8 ай', total: 14.2, day: 3.4, night: 11.0, napShare: 100, naps: [3, 2] },
  { id: 'm9', who: 'baby', group: 'infant', ru: '9–11 месяцев', kk: '9–11 ай', total: 13.9, day: 2.8, night: 11.2, napShare: 100, naps: [2, 3] },
  { id: 'y1', who: 'baby', group: 'toddler', ru: '1 год', kk: '1 жас', total: 13.9, day: 2.4, night: 11.7, napShare: 100, naps: [2, 1] },
  { id: 'y1h', who: 'baby', group: 'toddler', ru: '1,5 года', kk: '1,5 жас', total: 13.6, day: 2.0, night: 11.6, napShare: 96, naps: [1, 2] },
  { id: 'y2', who: 'baby', group: 'toddler', ru: '2 года', kk: '2 жас', total: 13.2, day: 1.8, night: 11.5, napShare: 87, naps: [1, 0] },
  { id: 'y3', who: 'baby', group: 'preschool', ru: '3 года', kk: '3 жас', total: 12.5, day: 1.7, night: 11.4, napShare: 50, naps: [1, 0] },
  { id: 'y4', who: 'baby', group: 'preschool', ru: '4 года', kk: '4 жас', total: 11.8, day: 1.5, night: 11.2, napShare: 35, naps: [0, 1] },
  { id: 'y5', who: 'baby', group: 'preschool', ru: '5 лет', kk: '5 жас', total: 11.4, night: 11.1, napShare: 8, naps: [0] },
  { id: 'y6', who: 'school', group: 'school', ru: '6 лет', kk: '6 жас', total: 11.0 },
  { id: 'y7', who: 'school', group: 'school', ru: '7 лет', kk: '7 жас', total: 10.6 },
  { id: 'y8', who: 'school', group: 'school', ru: '8 лет', kk: '8 жас', total: 10.4 },
  { id: 'y9', who: 'school', group: 'school', ru: '9 лет', kk: '9 жас', total: 10.1 },
  { id: 'y10', who: 'school', group: 'school', ru: '10 лет', kk: '10 жас', total: 9.9 },
  { id: 'y11', who: 'school', group: 'school', ru: '11 лет', kk: '11 жас', total: 9.6 },
  { id: 'y12', who: 'school', group: 'school', ru: '12 лет', kk: '12 жас', total: 9.3 },
  { id: 'y13', who: 'school', group: 'school', ru: '13 лет', kk: '13 жас', total: 9.0 },
  { id: 'y14', who: 'school', group: 'teen', ru: '14 лет', kk: '14 жас', total: 8.7 },
  { id: 'y15', who: 'school', group: 'teen', ru: '15 лет', kk: '15 жас', total: 8.4 },
  { id: 'y16', who: 'school', group: 'teen', ru: '16 лет', kk: '16 жас', total: 8.1 },
  { id: 'y17', who: 'school', group: 'teen', ru: '17 лет', kk: '17 жас' },
  { id: 'a18', who: 'adult', group: 'young', ru: '18–25 лет', kk: '18–25 жас' },
  { id: 'a26', who: 'adult', group: 'adult', ru: '26–64 года', kk: '26–64 жас' },
  { id: 'a65', who: 'adult', group: 'senior', ru: '65 лет и старше', kk: '65 жас және одан үлкен' },
];

export const DEFAULT_AGE: Record<SleepWho, string> = { adult: 'a26', school: 'y13', baby: 'm6' };
export const DEFAULT_BED: Record<SleepWho, string> = { adult: '23:00', school: '22:00', baby: '20:00' };

export const sleepAge = (id: string): SleepAge => SLEEP_AGES.find((a) => a.id === id) ?? SLEEP_AGES[SLEEP_AGES.length - 2];

/** Цикл: 80–100 минут, для счёта берём 90 */
export const CYCLE = 90;
export const CYCLE_OPTIONS = [80, 90, 100];
export const FALL_ASLEEP = 15;
export const FALL_ASLEEP_OPTIONS = [5, 10, 15, 20, 30, 45, 60];
/** Последняя чашка кофе — за 8,8 часа до сна */
export const COFFEE_HOURS = 8.8;

const DAY = 24 * 60;
/** Минуты от полуночи → «07:05»; переход через полночь учтён */
export const clock = (minutes: number): string => {
  const m = ((Math.round(minutes) % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
/** То же для показа, без ведущего нуля: «7:05», «0:15» */
export const time = (minutes: number): string => clock(minutes).replace(/^0/, '');
/** «07:05» → 425; пустое или неверное время → null */
export const toMinutes = (time: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const round5 = (minutes: number) => Math.round(minutes / 5) * 5;

export const sleepStatus = (hours: number, { norm, ok }: SleepNorm): SleepStatus => {
  if (hours >= norm[0] && hours <= norm[1]) return 'norm';
  if (hours >= ok[0] && hours <= ok[1]) return 'ok';
  return hours < norm[0] ? 'low' : 'high';
};

/** Сколько минут прошло от отбоя до подъёма */
export const nightLength = (bed: number, wake: number) => (((wake - bed) % DAY) + DAY) % DAY;

/** Варианты на выбор: с 14 лет — целые циклы, школьникам младше — целые часы */
export function sleepOptions(age: SleepAge, cycle: number): { hours: number; cycles?: number }[] {
  const { norm, ok } = NSF[age.group];
  if (age.group === 'school') return [norm[1], norm[1] - 1, norm[0], norm[0] - 1].map((hours) => ({ hours }));
  const most = Math.floor((ok[1] * 60) / cycle);
  return [most, most - 1, most - 2, most - 3].map((cycles) => ({ cycles, hours: (cycles * cycle) / 60 }));
}

export interface DayPlan {
  bed: number;
  naps: { from: number; to: number }[];
  /** Часы сна: за сутки, ночью, днём */
  total: number;
  night: number;
  day: number;
  /** Сколько минут бодрствует между снами */
  awake: number;
}

/**
 * Примерный день малыша от подъёма: средние часы сна делим на дневные сны, остальное — поровну между ними.
 * Со сном днём ночь = всего − днём; без него берём средний ночной сон.
 */
export function dayPlan(age: SleepAge, wake: number, naps: number): DayPlan | null {
  if (!age.total || !age.night) return null;
  const day = naps > 0 && age.day ? age.day : 0;
  const night = day ? age.total - day : age.night;
  const awake = (DAY - (night + day) * 60) / (naps + 1);
  const length = naps ? (day * 60) / naps : 0;
  return {
    bed: wake + DAY - night * 60,
    naps: Array.from({ length: day ? naps : 0 }, (_, i) => {
      const from = wake + awake * (i + 1) + length * i;
      return { from, to: from + length };
    }),
    total: night + day, night, day, awake,
  };
}
