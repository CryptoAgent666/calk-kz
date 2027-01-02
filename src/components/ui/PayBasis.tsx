import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MoneyInput } from './MoneyInput';
import { RangeSlider } from './RangeSlider';
import { NUMBER_LOCALE, toUiLang } from '../../utils/localeFormat';
import { unitWord } from '../../utils/pluralize';
import { MAX_PAY, MAX_PERIOD_DAYS, periodWorkDays, type PayBasis } from '../../utils/averageDay';
import type { Week } from '../../data/averageEarnings';

/**
 * «Из чего считать средний заработок» — общие поля отпускных и больничного: зарплата в месяц или готовая
 * сумма за 12 месяцев, неполный год, прежняя зарплата и повышение оклада. Расчёт — utils/averageDay.ts.
 */
const FULL_YEAR = 12;

export const FIELD = 'h-[54px] w-full min-w-0 rounded-lg border bg-white px-3 text-base text-gray-900 focus:border-transparent focus:outline-none focus:ring-2';
export const fieldBorder = (invalid: boolean) => (invalid ? 'border-red-300 bg-red-50 focus:ring-red-500' : 'border-gray-300 focus:ring-emerald-600');
export const CHOICE = (active: boolean) => `min-h-[48px] rounded-lg border-2 px-2 py-1.5 text-sm font-medium leading-tight transition-colors ${
  active ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50'
}`;

const digits = (text: string, max: number) => text.replace(/\D/g, '').slice(0, max);

export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-gray-700">{children}</label>;
}

export function Checkbox({ id, label, checked, onChange, hint }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="flex min-h-[44px] items-center gap-3 text-sm text-gray-800">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 flex-shrink-0 rounded border-gray-300 accent-emerald-700" />
        <span>{label}</span>
      </label>
      {hint && <p className="pl-8 text-xs text-gray-600">{hint}</p>}
    </div>
  );
}

interface Options {
  /** Первый день события, если для него есть календарь рабочих дней */
  start: string | null;
  week: Week;
  initialPay: string;
}

export function usePayBasis({ start, week, initialPay }: Options) {
  const [mode, setMode] = useState<'month' | 'total'>('month');
  const [pay, setPay] = useState(initialPay);
  // null — поле ещё не трогали: показываем сумму и дни, которые следуют из зарплаты в месяц
  const [typedSum, setTypedSum] = useState<string | null>(null);
  const [typedSumDays, setTypedSumDays] = useState<string | null>(null);
  const [months, setMonths] = useState(FULL_YEAR);
  const [changed, setChanged] = useState(false);
  const [earlierPay, setEarlierPay] = useState('');
  const [earlierMonths, setEarlierMonths] = useState(6);
  const [raised, setRaised] = useState(true);
  const [before, setBefore] = useState('');
  const [rateFrom, setRateFrom] = useState('');
  const [rateTo, setRateTo] = useState('');

  const sum = typedSum ?? String(Math.round(Number(pay) * FULL_YEAR) || '');
  const sumDays = typedSumDays ?? String(Math.round(periodWorkDays(start, FULL_YEAR, week)));
  const sumDaysInvalid = Number(sumDays) > MAX_PERIOD_DAYS;
  const tooLarge = Number(mode === 'month' ? pay : sum) > MAX_PAY;
  const oldMonths = Math.min(earlierMonths, months);

  /** null — в полях ошибка, считать нечего */
  const basis = useMemo<PayBasis | null>(() => {
    if (tooLarge || (mode === 'total' && sumDaysInvalid)) return null;
    return mode === 'month'
      ? { kind: 'month', pay: Number(pay), months, earlier: changed && months > 0 ? { pay: Number(earlierPay), months: oldMonths, raised } : undefined }
      : { kind: 'total', sum: Number(sum), days: Number(sumDays), raise: changed ? { before: Number(before), from: Number(rateFrom), to: Number(rateTo) } : undefined };
  }, [tooLarge, mode, sumDaysInvalid, pay, months, changed, earlierPay, oldMonths, raised, sum, sumDays, before, rateFrom, rateTo]);

  return {
    basis, start, mode, setMode, pay, setPay, sum, setTypedSum, sumDays, setTypedSumDays, sumDaysInvalid, tooLarge,
    months, setMonths, changed, setChanged, earlierPay, setEarlierPay, oldMonths, setEarlierMonths, raised, setRaised,
    before, setBefore, rateFrom, setRateFrom, rateTo, setRateTo,
  };
}
type Form = ReturnType<typeof usePayBasis>;

/** Верх формы: способ и сумма. */
export function PayFields({ form }: { form: Form }) {
  const { t } = useTranslation('common');
  const tr = (key: string, options?: Record<string, unknown>) => t(`payBasis.${key}`, options) as string;
  const { mode, pay, setPay, tooLarge, sumDaysInvalid } = form;
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {(['month', 'total'] as const).map((id) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => form.setMode(id)} className={CHOICE(mode === id)}>{tr(`modes.${id}`)}</button>
        ))}
      </div>

      <div className="mt-4">
        {mode === 'month' ? (
          <>
            <FieldLabel htmlFor="monthlyIncome">{tr('pay')}</FieldLabel>
            <MoneyInput id="monthlyIncome" value={pay} onChange={setPay} invalid={tooLarge} placeholder={tr('payPlaceholder')} />
            {/* Ползунок только с планшета: на телефоне он отодвигал ответ ниже */}
            <div className="mt-5 hidden sm:block">
              <RangeSlider
                ariaLabel={tr('pay')}
                value={Number(pay) || 0}
                onChange={(val) => setPay(String(val))}
                min={100000}
                max={3000000}
                step={10000}
                showValue={false}
                formatValue={(v) => `${v.toLocaleString(NUMBER_LOCALE)}\u00A0₸`}
                color="#10b981"
              />
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-[1fr_6.5rem] items-end gap-3">
              <div>
                <FieldLabel htmlFor="vacationSum">{tr('sum')}</FieldLabel>
                <MoneyInput compact id="vacationSum" value={form.sum} onChange={form.setTypedSum} invalid={tooLarge} placeholder="0" />
              </div>
              <div>
                <FieldLabel htmlFor="vacationSumDays">{tr('sumDays')}</FieldLabel>
                <input id="vacationSumDays" type="text" inputMode="numeric" autoComplete="off" value={form.sumDays} aria-invalid={sumDaysInvalid || undefined}
                  onChange={(e) => form.setTypedSumDays(digits(e.target.value, 3))} className={`${FIELD} ${fieldBorder(sumDaysInvalid)} text-lg font-semibold`} />
              </div>
            </div>
            <p className={`mt-1.5 text-xs ${sumDaysInvalid ? 'text-red-700' : 'text-gray-600'}`}>
              {sumDaysInvalid ? tr('sumDaysError', { max: MAX_PERIOD_DAYS }) : tr('sumHint')}
            </p>
          </>
        )}
        {tooLarge && <p role="alert" className="mt-1.5 text-sm text-red-700">{tr('tooLarge')}</p>}
      </div>
    </>
  );
}

/** Уточнения: сколько отработано и менялась ли зарплата. underMonth — добавить вариант «меньше месяца». */
export function PayDetails({ form, noDateHint, underMonth = false }: { form: Form; noDateHint: string; underMonth?: boolean }) {
  const { t, i18n } = useTranslation('common');
  const lang = toUiLang(i18n.language);
  const tr = (key: string) => t(`payBasis.${key}`) as string;
  const monthsText = (n: number) => `${n}\u00A0${unitWord(lang, n, 'month', 'ай')}`;
  const { mode, months, changed, raised } = form;
  const shortest = underMonth ? 0 : 1;
  return (
    <>
      {mode === 'month' && (
        <div>
          <FieldLabel htmlFor="workMonths">{tr('workMonths')}</FieldLabel>
          <select id="workMonths" value={months} onChange={(e) => form.setMonths(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
            {Array.from({ length: FULL_YEAR + 1 - shortest }, (_, i) => FULL_YEAR - i).map((n) => (
              <option key={n} value={n}>{n === FULL_YEAR ? tr('fullYear') : n ? monthsText(n) : tr('underMonth')}</option>
            ))}
          </select>
          {months === 0 && <p className="mt-1.5 text-xs text-gray-600">{tr('underMonthHint')}</p>}
          {months < FULL_YEAR && !form.start && <p className="mt-1.5 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{noDateHint}</p>}
        </div>
      )}

      {!(mode === 'month' && months === 0) && (
        <div>
          <Checkbox id="payChanged" label={tr(mode === 'month' ? 'changed' : 'changedTotal')} checked={changed} onChange={form.setChanged} />
          {changed && mode === 'month' && (
            <div className="mt-2 space-y-3">
              <div className="grid grid-cols-[3fr_2fr] items-end gap-3">
                <div>
                  <FieldLabel htmlFor="earlierPay">{tr('earlierPay')}</FieldLabel>
                  <MoneyInput compact id="earlierPay" value={form.earlierPay} onChange={form.setEarlierPay} placeholder="0" />
                </div>
                <div>
                  <FieldLabel htmlFor="earlierMonths">{tr('earlierMonths')}</FieldLabel>
                  <select id="earlierMonths" value={form.oldMonths} onChange={(e) => form.setEarlierMonths(Number(e.target.value))} className={`${FIELD} ${fieldBorder(false)}`}>
                    {Array.from({ length: months }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{monthsText(n)}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[true, false].map((v) => (
                  <button key={String(v)} type="button" aria-pressed={raised === v} onClick={() => form.setRaised(v)} className={CHOICE(raised === v)}>{tr(v ? 'reasonRaise' : 'reasonOther')}</button>
                ))}
              </div>
              <p className="text-xs text-gray-600">{tr(raised ? 'raiseHint' : 'otherHint')}</p>
            </div>
          )}
          {changed && mode === 'total' && (
            <div className="mt-2 space-y-3">
              <div>
                <FieldLabel htmlFor="sumBefore">{tr('sumBefore')}</FieldLabel>
                <MoneyInput id="sumBefore" value={form.before} onChange={form.setBefore} placeholder="0" />
              </div>
              <div className="grid grid-cols-2 items-end gap-3">
                <div>
                  <FieldLabel htmlFor="rateFrom">{tr('rateFrom')}</FieldLabel>
                  <MoneyInput compact id="rateFrom" value={form.rateFrom} onChange={form.setRateFrom} placeholder="0" />
                </div>
                <div>
                  <FieldLabel htmlFor="rateTo">{tr('rateTo')}</FieldLabel>
                  <MoneyInput compact id="rateTo" value={form.rateTo} onChange={form.setRateTo} placeholder="0" />
                </div>
              </div>
              <p className="text-xs text-gray-600">{tr('raiseTotalHint')}</p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
