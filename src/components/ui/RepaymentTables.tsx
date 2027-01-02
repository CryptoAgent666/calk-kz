import { useState } from 'react';
import { CHOICE } from './PayBasis';
import type { EarlyRepaymentResult, KeepMode } from '../../utils/earlyRepayment';
import { number, shownPlan, tenge, type PlanColumn, type RepaymentView, type Tr } from '../../utils/repaymentView';

const FIRST_ROWS = 12;

interface SavingsProps {
  /** Начало id: er — досрочное погашение, cr — кредитный калькулятор */
  prefix: string;
  result: EarlyRepaymentResult;
  view: RepaymentView;
  tr: Tr;
  debt: number;
  lump: number;
  /** Ставка 0%: экономить не на чем */
  free: boolean;
}

/** Экономия: две карточки рядом или «кредит закроется полностью». Показывать, только когда взносы есть. */
export function RepaymentSavings({ prefix, result, view, tr, debt, lump, free }: SavingsProps) {
  const card = (id: KeepMode, title: string, saved: number) => (
    <div id={`${prefix}${id === 'term' ? 'Term' : 'Payment'}`} className={`min-w-0 rounded-lg p-3 sm:p-4 ${id === 'term' ? 'bg-emerald-50' : 'bg-sky-50'}`}>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      <div className="mt-1 text-xs text-gray-700">{tr('saved')}</div>
      <div className={`font-bold ${id === 'term' ? 'text-emerald-800' : 'text-sky-900'} ${saved < 1e7 ? 'text-xl sm:text-2xl' : 'text-base sm:text-xl'}`}>{tenge(saved)}</div>
      {view.lines[id].map((line) => <p key={line} className="mt-1.5 text-sm leading-snug text-gray-800">{line}</p>)}
    </div>
  );

  return (
    <>
      {view.closed ? (
        <div id={`${prefix}Full`} className="rounded-lg bg-emerald-50 p-4">
          <h3 className="font-semibold text-gray-900">{tr('fullTitle')}</h3>
          <div className="mt-1 text-sm text-gray-700">{tr('saved')}</div>
          <div className="text-3xl font-bold text-emerald-800">{tenge(result.term.saved)}</div>
          <p className="mt-2 text-sm text-gray-800">{tr('fullText', { balance: tenge(debt) })}</p>
          {lump - debt >= 1 && <p className="mt-2 text-sm text-gray-800">{tr('fullOver', { over: tenge(lump - debt) })}</p>}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
            {card('term', tr('termTitle'), result.term.saved)}
            {card('payment', tr('paymentTitle'), result.smaller.saved)}
          </div>
          {!free && <p id={`${prefix}Verdict`} className="mt-3 text-sm font-medium text-gray-900">{view.verdict}</p>}
        </>
      )}
      {free && <p id={`${prefix}Free`} className="mt-3 text-sm text-gray-800">{tr('freeRate')}</p>}
    </>
  );
}

/** Сравнение вариантов. Суммы от сотен миллионов на телефоне прокручиваются внутри карточки. */
export function PlanTable({ id, columns, rowTitles }: { id: string; columns: PlanColumn[]; rowTitles: string[] }) {
  return (
    <div className="table-scroll -mx-3 px-1 min-[360px]:mx-0 min-[360px]:px-0">
      <table id={id} className="w-full text-xs min-[360px]:text-[13px] sm:text-sm">
        <thead>
          <tr className="border-b border-gray-300 text-xs text-gray-600">
            <td />
            {columns.map((c) => <th key={c.id} scope="col" className="py-2 pl-1.5 text-right align-bottom font-medium min-[360px]:pl-2">{c.title}</th>)}
          </tr>
        </thead>
        <tbody>
          {rowTitles.map((title, i) => (
            <tr key={title} className="border-b border-gray-100 last:border-0">
              <th scope="row" className="py-2 text-left font-normal text-gray-700">{title}</th>
              {columns.map((c) => <td key={c.id} className="whitespace-nowrap py-2 pl-1.5 text-right font-semibold text-gray-900 min-[360px]:pl-2">{c.cells[i]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface ScheduleProps {
  prefix: string;
  result: EarlyRepaymentResult;
  view: RepaymentView;
  tr: Tr;
  shown: KeepMode;
  onShow: (mode: KeepMode) => void;
  /** Столбец «Долг» между платежом и процентами */
  withPrincipal?: boolean;
}

/** График по месяцам: первый год и кнопка «весь график». */
export function RepaymentSchedule({ prefix, result, view, tr, shown, onShow, withPrincipal = false }: ScheduleProps) {
  const [allRows, setAllRows] = useState(false);
  const plan = shownPlan(result, shown);
  const rows = allRows ? plan.rows : plan.rows.slice(0, FIRST_ROWS);
  const pad = withPrincipal ? 'pl-1 min-[360px]:pl-1.5 sm:pl-2' : 'pl-2';
  const heads = ['payment', ...(withPrincipal ? ['principal'] : []), 'interest', 'balance'];

  return (
    <div className="mt-8 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="mb-3 text-xl font-semibold text-gray-900">{tr(withPrincipal ? 'scheduleTitleSum' : 'scheduleTitle')}</h2>
      {view.added > 0 && !view.closed && (
        <div role="group" aria-label={tr('scheduleTitle')} className="mb-3 grid grid-cols-2 gap-2 sm:max-w-md">
          {(['term', 'payment'] as const).map((id) => (
            <button key={id} type="button" aria-pressed={shown === id} onClick={() => onShow(id)} className={CHOICE(shown === id)}>{tr(id === 'term' ? 'termTitle' : 'paymentTitle')}</button>
          ))}
        </div>
      )}
      <div className="table-scroll -mx-3 px-1 min-[360px]:mx-0 min-[360px]:px-0">
        <table id={`${prefix}Schedule`} className="w-full text-xs min-[360px]:text-[13px] sm:text-sm">
          <thead>
            <tr className="border-b border-gray-300 text-right text-xs text-gray-600">
              <th scope="col" className="py-2 text-left align-bottom font-medium">{tr('schedule.month')}</th>
              {heads.map((id) => <th key={id} scope="col" className={`py-2 align-bottom font-medium ${pad}`}>{tr(withPrincipal ? `schedule.short.${id}` : `schedule.${id}`)}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.month} className={`border-b border-gray-100 text-right align-top ${row.month === 0 ? 'bg-emerald-50' : ''}`}>
                <th scope="row" className="py-2 text-left font-normal text-gray-700">{row.month || tr('schedule.now')}</th>
                <td className={`whitespace-nowrap py-2 text-gray-900 ${pad}`}>
                  {row.month > 0 && number(row.payment)}
                  {row.extra > 0 && <span className="block font-semibold text-emerald-800">+{'\u00A0'}{number(row.extra)}</span>}
                </td>
                {withPrincipal && <td className={`whitespace-nowrap py-2 text-gray-700 ${pad}`}>{row.month > 0 && number(row.payment - row.interest)}</td>}
                <td className={`whitespace-nowrap py-2 text-gray-700 ${pad}`}>{row.month > 0 && number(row.interest)}</td>
                <td className={`whitespace-nowrap py-2 font-medium text-gray-900 ${pad}`}>{number(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {plan.rows.length > FIRST_ROWS && (
        <button type="button" aria-expanded={allRows} onClick={() => setAllRows((v) => !v)} className="mt-3 min-h-[44px] w-full rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-800 hover:bg-gray-50 sm:w-auto">
          {allRows ? tr('schedule.less') : tr('schedule.all', { n: plan.term })}
        </button>
      )}
      <p className="mt-3 text-xs text-gray-600">{view.added > 0 ? tr('schedule.note') : tr('schedule.noteBase')}</p>
    </div>
  );
}
