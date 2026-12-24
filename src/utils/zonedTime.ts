/**
 * Перевод местного времени города в момент времени (Date) и обратно.
 * Смещение берём из базы часовых поясов браузера на конкретную дату, поэтому
 * летнее время США и Европы учитывается само.
 */

/** Смещение пояса от UTC в минутах в данный момент: Дели → 330, Нью-Йорк зимой → −300. */
export function offsetMinutes(tz: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const local = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
  return Math.round((local - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/** Календарная дата и время в поясе: { date: 'YYYY-MM-DD', time: 'HH:MM' }. */
export function wallClock(tz: string, at: Date): { date: string; time: string } {
  const iso = new Date(at.getTime() + offsetMinutes(tz, at) * 60000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export interface ZonedInstant {
  at: Date;
  /**
   * gap — такого времени в этот день нет (часы переводят вперёд), взято время после перевода;
   * twice — время повторяется (часы переводят назад), взят первый раз.
   */
  kind: 'ok' | 'gap' | 'twice';
}

/** Местное время города (date 'YYYY-MM-DD', time 'HH:MM') → момент времени; null — если ввод неполный. */
export function zonedToInstant(date: string, time: string, tz: string): ZonedInstant | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})/.exec(time);
  if (!d || !t) return null;
  const wall = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  if (Number.isNaN(wall)) return null;
  // Смещения за сутки до и после: если между ними перевод часов, подходит одно, оба или ни одного.
  const DAY = 86400000;
  const before = offsetMinutes(tz, new Date(wall - DAY));
  const after = offsetMinutes(tz, new Date(wall + DAY));
  const make = (offset: number) => new Date(wall - offset * 60000);
  const first = make(before);
  if (before === after) return { at: first, kind: 'ok' };
  const firstFits = offsetMinutes(tz, first) === before;
  const secondFits = offsetMinutes(tz, make(after)) === after;
  if (firstFits) return { at: first, kind: secondFits ? 'twice' : 'ok' };
  if (secondFits) return { at: make(after), kind: 'ok' };
  return { at: first, kind: 'gap' };
}
