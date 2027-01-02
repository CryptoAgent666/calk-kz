import { useCallback, useEffect, useState } from 'react';
import { FALLBACK_RATES, FALLBACK_RATES_DATE } from '../data/nbrkCurrencies';
import { fetchNbrkRates, fetchNbrkRatesOn, type NbrkRates } from '../utils/nbrkRates';

/**
 * Официальные курсы НБРК для конвертера валют — через прокси /api/nbrk-rates.php.
 *
 * До 07.10.2026 курсы читались из таблицы Supabase exchange_rates, но там лежали
 * не курсы НБРК (05.10.2026: USD 456,63 против 447,73 у НБРК), хотя конвертер
 * подписан «Национальный Банк РК». Теперь источник тот же, что у калькулятора посылок.
 *
 * Первый рендер — запасные курсы с их датой: так форма и таблицы попадают в готовый HTML,
 * а гидратация совпадает со статикой. Курс дня подставляется после загрузки страницы.
 */

/** Архив НБРК в RSS начинается с декабря 1999 года; прокси принимает даты с 2000-го. */
export const MIN_RATES_DATE = '2000-01-01';

const FALLBACK: NbrkRates = {
  date: FALLBACK_RATES_DATE,
  rates: Object.fromEntries(Object.entries(FALLBACK_RATES).map(([code, [rate, nominal = 1]]) => [code, rate / nominal])),
  nominals: Object.fromEntries(Object.entries(FALLBACK_RATES).flatMap(([code, [, nominal = 1]]) => (nominal > 1 ? [[code, nominal]] : []))),
  changes: Object.fromEntries(Object.entries(FALLBACK_RATES).map(([code, [, , change = 0]]) => [code, change])),
};

/**
 * ok — курс загружен; fallback — сегодняшний курс не загрузился, стоят запасные;
 * not-set — на эту дату НБРК ещё не установил курс; too-old — раньше 2000 года;
 * unavailable — архив не ответил (чужой курс под выбранной датой не показываем).
 */
export type RatesStatus = 'loading' | 'ok' | 'fallback' | 'not-set' | 'too-old' | 'unavailable';

interface CurrencyRatesResult {
  /** null — курса на выбранную дату нет, причина в status */
  rates: NbrkRates | null;
  /** Последний показанный набор, пока грузится новый: таблицы под формой не должны исчезать на полсекунды */
  previous: NbrkRates | null;
  status: RatesStatus;
  reload: () => void;
}

/** onDate — YYYY-MM-DD или null: курс на сегодня. */
export function useCurrencyRates(onDate: string | null): CurrencyRatesResult {
  const [today, setToday] = useState<NbrkRates>(FALLBACK);
  const [todayStatus, setTodayStatus] = useState<RatesStatus>('loading');
  const [dated, setDated] = useState<{ date: string; rates: NbrkRates | null; previous: NbrkRates | null; status: RatesStatus } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if ((window as unknown as { __PRERENDER__?: boolean }).__PRERENDER__) return;
    let cancelled = false;
    setTodayStatus('loading');
    fetchNbrkRates().then((r) => {
      if (cancelled) return;
      const ok = r !== null && r.date >= FALLBACK_RATES_DATE && Boolean(r.rates.USD);
      if (ok) setToday(r);
      setTodayStatus(ok ? 'ok' : 'fallback');
    });
    return () => { cancelled = true; };
  }, [attempt]);

  useEffect(() => {
    if (!onDate) return;
    if (onDate < MIN_RATES_DATE) {
      // Год набирают по цифре: «2» в поле — это уже 0002 год. Ждём, пока допишут, иначе на каждой
      // цифре мелькало «курсы с 2000 года», а обе таблицы исчезали и страница прыгала (02.01.2027).
      setDated((d) => ({ date: onDate, rates: null, previous: d?.rates ?? d?.previous ?? null, status: 'loading' }));
      const timer = setTimeout(() => setDated({ date: onDate, rates: null, previous: null, status: 'too-old' }), 1200);
      return () => clearTimeout(timer);
    }
    let cancelled = false;
    setDated((d) => ({ date: onDate, rates: null, previous: d?.rates ?? d?.previous ?? null, status: 'loading' }));
    fetchNbrkRatesOn(onDate).then((r) => {
      if (cancelled) return;
      setDated(
        r === 'not-set' || r === null
          ? { date: onDate, rates: null, previous: null, status: r ?? 'unavailable' }
          : { date: onDate, rates: r, previous: null, status: 'ok' },
      );
    });
    return () => { cancelled = true; };
  }, [onDate, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  if (!onDate) return { rates: today, previous: null, status: todayStatus, reload };
  // До первого эффекта в dated ещё прошлая дата — её курс под новой датой не показываем.
  if (!dated || dated.date !== onDate) {
    return { rates: null, previous: dated?.rates ?? dated?.previous ?? today, status: 'loading', reload };
  }
  return { rates: dated.rates, previous: dated.status === 'loading' ? dated.previous ?? today : null, status: dated.status, reload };
}
