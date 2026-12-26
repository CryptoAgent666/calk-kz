import React, { useState, useMemo } from 'react';
import { AVG_WORKING_DAYS_PER_MONTH } from '../../utils/workingTime';
import { useTranslation } from 'react-i18next';
import { Calculator, Info } from 'lucide-react';
import { FAQSection, MethodologySection } from '../ui/FAQSection';
import { CalculatorExamples } from '../ui/CalculatorExamples';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { RangeSlider } from '../ui/RangeSlider';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { formatFixed } from '../../utils/localeFormat';
import { MZP, BUDGET_YEAR } from '../../data/budgetConstants';

// Командировки здесь нет: за дни командировки сохраняется зарплата за рабочие
// дни (ТК ст. 127 п. 1), а не средний заработок.
type Purpose = 'vacation' | 'sickLeave' | 'dismissal' | 'maternity';

const PURPOSES: Purpose[] = ['vacation', 'sickLeave', 'dismissal', 'maternity'];

// Расчётный период — 12 календарных месяцев для ЛЮБОГО события (ст. 114 п. 2 ТК РК,
// п. 2 пп. 2 Единых правил № 908), при стаже меньше года — отработанное время.
// Декретные ГФСС тоже берут 12 месяцев (п. 40 Правил V2300032912; 24 — только
// выплата по уходу за ребёнком, п. 41). До 21.09.2026 для отпуска стояло 13, для увольнения 24.
const PERIOD_MONTHS = 12;

export default function AverageEarningsCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const [purpose, setPurpose] = useState<Purpose>('vacation');
  const [mode, setMode] = useState<'simple' | 'detailed'>('simple');
  const [monthlySalary, setMonthlySalary] = useState<string>('300000');
  const [workMonths, setWorkMonths] = useState<string>('12');
  const [yearlyBonus, setYearlyBonus] = useState<string>('100000');
  const [allowances, setAllowances] = useState<string>('0');
  const [totalPayments, setTotalPayments] = useState<string>('3600000');
  const [workedDays, setWorkedDays] = useState<string>('247');
  const [workedHours, setWorkedHours] = useState<string>('1976');

  const results = useMemo(() => {
    const months = Math.min(parseFloat(workMonths) || 0, PERIOD_MONTHS);
    let totalPay = 0;
    let days = 0;
    let hours = 0;

    if (mode === 'simple') {
      const salary = parseFloat(monthlySalary) || 0;
      const bonus = parseFloat(yearlyBonus) || 0;
      const allow = parseFloat(allowances) || 0;
      // Надбавки вводятся суммой «за период» — прибавляются один раз. Раньше умножались на число месяцев:
      // 120 000 за период при 12 месяцах давали +1,44 млн.
      totalPay = salary * months + allow + (bonus * months / 12);
      // Рабочих дней в месяце — по производственному календарю (247/12 ≈ 20,58),
      // а не «примерно 21»: тем же числом считают отпускные и выходное пособие.
      days = months * AVG_WORKING_DAYS_PER_MONTH;
      hours = days * 8;
    } else {
      totalPay = parseFloat(totalPayments) || 0;
      days = parseFloat(workedDays) || 0;
      hours = parseFloat(workedHours) || 0;
    }

    // Декретные (ГФСС): доход за последние 12 месяцев делится на 12 независимо от перерывов (п. 40 правил
    // ГФСС) и не выше 7 МЗП (п. 47). Раньше цель расчёта на число не влияла: 6 месяцев по 300 000 ₸ давали
    // 300 000 вместо 150 000, а 1 млн в месяц — 1 млн вместо предела 7 МЗП (595 000 ₸ в 2026, 770 000 ₸ в 2027).
    const avgMonth = purpose === 'maternity'
      ? Math.min(totalPay / PERIOD_MONTHS, 7 * MZP)
      : (months > 0 ? totalPay / months : 0);
    const avgDay = days > 0 ? totalPay / days : 0;
    const avgHour = hours > 0 ? totalPay / hours : 0;
    const avgWeek = avgDay * 5;
    const avgYear = avgMonth * 12;

    return {
      avgMonth: Math.round(avgMonth),
      avgDay: Math.round(avgDay),
      avgHour: Math.round(avgHour),
      avgWeek: Math.round(avgWeek),
      avgYear: Math.round(avgYear),
      totalPay: Math.round(totalPay),
      months,
      days,
      vsMzp: avgMonth > 0 ? formatFixed(avgMonth / MZP, 1) : '0',
    };
  }, [purpose, mode, monthlySalary, workMonths, yearlyBonus, allowances, totalPayments, workedDays, workedHours]);

  const formatNumber = (n: number) => n.toLocaleString('ru-KZ') + '\u00A0₸';

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <Calculator className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('average-earnings.title')}</h1>
            <p className="text-gray-600">{t('average-earnings.subtitle')}</p>
          </div>
        </div>
      </div>

      <QuickAnswer calculatorId="average-earnings" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
          <h2 className="text-xl font-semibold text-gray-900">{t('average-earnings.parameters')}</h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{t('average-earnings.purpose')}</label>
            <div className="grid grid-cols-2 gap-2">
              {PURPOSES.map(p => (
                <button key={p} onClick={() => setPurpose(p)}
                  className={`p-3 rounded-lg text-sm font-medium border transition ${
                    purpose === p ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}>
                  {t(`average-earnings.purposes.${p}`)}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">{t(`average-earnings.purposes.${purpose}Hint`)}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{t('average-earnings.inputMode')}</label>
            <div className="flex gap-2">
              <button onClick={() => setMode('simple')}
                className={`flex-1 p-2 rounded-lg text-sm border ${mode === 'simple' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`}>
                {t('average-earnings.modeSimple')}
              </button>
              <button onClick={() => setMode('detailed')}
                className={`flex-1 p-2 rounded-lg text-sm border ${mode === 'detailed' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`}>
                {t('average-earnings.modeDetailed')}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="average-earnings-f1" className="block text-sm font-medium text-gray-700 mb-2">{t('average-earnings.workMonths')}</label>
            <input id="average-earnings-f1" type="number" value={workMonths} onChange={e => setWorkMonths(e.target.value)} min="1" max="12"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
          </div>

          {mode === 'simple' ? (
            <>
              <RangeSlider label={t('average-earnings.monthlySalary')} value={parseFloat(monthlySalary) || 0}
                onChange={v => setMonthlySalary(String(v))} min={MZP} max={5000000} step={5000} formatValue={formatNumber} />
              <RangeSlider label={t('average-earnings.yearlyBonus')} value={parseFloat(yearlyBonus) || 0}
                onChange={v => setYearlyBonus(String(v))} min={0} max={2000000} step={10000} formatValue={formatNumber} />
              <RangeSlider label={t('average-earnings.allowances')} value={parseFloat(allowances) || 0}
                onChange={v => setAllowances(String(v))} min={0} max={500000} step={5000} formatValue={formatNumber} />
            </>
          ) : (
            <>
              <RangeSlider label={t('average-earnings.totalPayments')} value={parseFloat(totalPayments) || 0}
                onChange={v => setTotalPayments(String(v))} min={100000} max={100000000} step={50000} formatValue={formatNumber} />
              <div>
                <label htmlFor="average-earnings-f2" className="block text-sm font-medium text-gray-700 mb-2">{t('average-earnings.workedDays')}</label>
                <input id="average-earnings-f2" type="number" value={workedDays} onChange={e => setWorkedDays(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="average-earnings-f3" className="block text-sm font-medium text-gray-700 mb-2">{t('average-earnings.workedHours')}</label>
                <input id="average-earnings-f3" type="number" value={workedHours} onChange={e => setWorkedHours(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">{t('average-earnings.resultsTitle')}</h2>

          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-6 border border-blue-200">
            <div className="text-sm text-gray-600 mb-1">{t('average-earnings.avgMonth')}</div>
            <div className="text-3xl font-bold text-blue-700">{formatNumber(results.avgMonth)}</div>
            <div className="text-xs text-gray-500 mt-1">≈ {results.vsMzp} × {i18n.language === 'kk' ? 'ЕТЖ' : 'МЗП'} ({BUDGET_YEAR})</div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="text-xs text-gray-600 mb-1">{t('average-earnings.avgDay')}</div>
              <div className="text-lg font-bold text-gray-900">{formatNumber(results.avgDay)}</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="text-xs text-gray-600 mb-1">{t('average-earnings.avgHour')}</div>
              <div className="text-lg font-bold text-gray-900">{formatNumber(results.avgHour)}</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="text-xs text-gray-600 mb-1">{t('average-earnings.avgWeek')}</div>
              <div className="text-lg font-bold text-gray-900">{formatNumber(results.avgWeek)}</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="text-xs text-gray-600 mb-1">{t('average-earnings.avgYear')}</div>
              <div className="text-lg font-bold text-gray-900">{formatNumber(results.avgYear)}</div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-blue-900">
                <div className="font-medium mb-1">{t('average-earnings.exampleTitle')}</div>
                <div>{t('average-earnings.exampleText', { days: 14, amount: formatNumber(results.avgDay * 14) })}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons
          data={{
            title: t('average-earnings.title'),
            subtitle: t(`average-earnings.purposes.${purpose}`),
            sections: [
              {
                title: t('average-earnings.resultsTitle'),
                data: [
                  { label: t('average-earnings.avgMonth'), value: formatNumber(results.avgMonth) },
                  { label: t('average-earnings.avgDay'), value: formatNumber(results.avgDay) },
                  { label: t('average-earnings.avgHour'), value: formatNumber(results.avgHour) },
                ]
              }
            ],
            footer: 'Calk.kz'
          }}
          filename="average-earnings"
        />
      </div>

      <LegalDisclaimer type="social" />
      <ExpertBlock />

      <CalculatorExamples calculatorId="average-earnings" />

      <MethodologySection calculatorId="average-earnings" />

      <FAQSection
        items={[
          { question: t('average-earnings.faq.q1'), answer: t('average-earnings.faq.a1') },
          { question: t('average-earnings.faq.q2'), answer: t('average-earnings.faq.a2') },
          { question: t('average-earnings.faq.q3'), answer: t('average-earnings.faq.a3') },
          { question: t('average-earnings.faq.q4'), answer: t('average-earnings.faq.a4') },
          { question: t('average-earnings.faq.q5'), answer: t('average-earnings.faq.a5') },
        ]}
      
          sources={getSources('average-earnings')}
        />

      <EmbedWidget calculatorId="average-earnings" calculatorTitle={t('average-earnings.title')} />
      <LastUpdated calculatorId="average-earnings" />
    </div>
  );
}
