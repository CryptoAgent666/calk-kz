import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Briefcase, AlertTriangle } from 'lucide-react';
import { FAQSection } from '../ui/FAQSection';
import { EmbedWidget } from '../ui/EmbedWidget';
import { ExpertBlock } from '../ui/ExpertBlock';
import { LegalDisclaimer } from '../ui/LegalDisclaimer';
import { LastUpdated } from '../ui/LastUpdated';
import { ExportButtons } from '../ui/ExportButtons';
import { RangeSlider } from '../ui/RangeSlider';
import { getSources } from '../../data/calculatorSources';
import { QuickAnswer } from '../ui/QuickAnswer';
import { formatFixed } from '../../utils/localeFormat';
import { MRP, MZP } from '../../data/budgetConstants';

// МРП и МЗП — текущего года (budgetConstants).
const STANDARD_DEDUCTION = 30 * MRP; // 2027: 140 790 ₸
const OPV_MAX_BASE = 50 * MZP;
const VOSMS_MAX_BASE = 20 * MZP;
// Норма ежедневной работы (ТК РК ст. 71 п. 4) — 8 часов; ст. 68 п. 3 разрешает
// превысить её по совместительству не более чем на 4 часа. Итого 12 часов в сутки.
const DAILY_NORM_HOURS = 8;
const DAILY_HOURS_LIMIT = DAILY_NORM_HOURS + 4;

// ИПН здесь — плоские 10%. Ставка 15% применяется к облагаемому доходу свыше
// 8500 МРП/год (2027: 39 890 500 ₸, ~3.32 млн ₸/мес) у одного налогового агента.
// Ввод ограничен слайдерами (3 млн и 2 млн ₸/мес): облагаемая база каждой
// работы после ОПВ/ВОСМС/вычета всегда ниже порога, поэтому для внешнего
// совместительства (разные агенты) 10% точны на всём диапазоне. Для
// внутреннего порог считается по суммарному доходу у работодателя и достижим
// только у верхних границ обоих слайдеров одновременно (2027: от ~3.9 млн ₸/мес
// суммарно) — там ИПН занижается на 5% от превышения.
function calcPrimary(gross: number) {
  const opvBase = Math.min(gross, OPV_MAX_BASE);
  const opv = opvBase * 0.10;
  const vosmsBase = Math.min(gross, VOSMS_MAX_BASE);
  const vosms = vosmsBase * 0.02;
  const taxable = Math.max(0, gross - opv - vosms - STANDARD_DEDUCTION);
  const ipn = taxable * 0.10;
  const net = gross - opv - vosms - ipn;
  return { opv, vosms, ipn, net, taxable };
}

// unusedDeduction — остаток базового вычета с основной работы. При внутреннем совместительстве
// работодатель — один налоговый агент и применяет 30 МРП ко всему доходу у себя (НК ст. 403,
// ст. 437 п. 3); при внешнем вычет у второго агента не применяется. Раньше тип не влиял на расчёт.
function calcSecondary(gross: number, unusedDeduction = 0) {
  const opvBase = Math.min(gross, OPV_MAX_BASE);
  const opv = opvBase * 0.10;
  const vosmsBase = Math.min(gross, VOSMS_MAX_BASE);
  const vosms = vosmsBase * 0.02;
  const taxable = Math.max(0, gross - opv - vosms - unusedDeduction);
  const ipn = taxable * 0.10;
  const net = gross - opv - vosms - ipn;
  return { opv, vosms, ipn, net, taxable };
}

export default function SecondJobCalculator() {
  const { t, i18n } = useTranslation('calculators');
  const isKk = i18n.language === 'kk';
  const { t: tCommon } = useTranslation('common');
  const [primary, setPrimary] = useState<string>('400000');
  const [secondary, setSecondary] = useState<string>('200000');
  const [type, setType] = useState<'internal' | 'external'>('external');
  // ТК РК ст. 68 п. 3: суммарная продолжительность ЕЖЕДНЕВНОЙ работы по основному
  // месту и по совместительству не может превышать норму ежедневной работы
  // (ст. 71 п. 4 — 8 часов) более чем на 4 часа, т.е. 12 часов в сутки. Недельного
  // лимита для совместительства кодекс не устанавливает: до 09.09.2026 здесь стоял
  // порог «20 часов в неделю (ст. 196)» — выдуманная норма, ст. 196 регулирует
  // взаимодействие государственной инспекции труда с другими госорганами.
  const [primaryDailyHours, setPrimaryDailyHours] = useState<string>('8');
  const [secondaryDailyHours, setSecondaryDailyHours] = useState<string>('4');

  const results = useMemo(() => {
    const p = calcPrimary(parseFloat(primary) || 0);
    const primaryGross = parseFloat(primary) || 0;
    const unused = type === 'internal'
      ? Math.max(0, STANDARD_DEDUCTION - Math.max(0, primaryGross - p.opv - p.vosms))
      : 0;
    const s = calcSecondary(parseFloat(secondary) || 0, unused);
    const totalGross = (parseFloat(primary) || 0) + (parseFloat(secondary) || 0);
    const totalNet = p.net + s.net;
    const totalTax = p.opv + p.vosms + p.ipn + s.opv + s.vosms + s.ipn;
    const effectiveRate = totalGross > 0 ? (totalTax / totalGross) * 100 : 0;
    const totalDailyHours = (parseFloat(primaryDailyHours) || 0) + (parseFloat(secondaryDailyHours) || 0);
    const hoursExceeded = totalDailyHours > DAILY_HOURS_LIMIT;
    return { p, s, totalGross, totalNet, totalTax, effectiveRate, totalDailyHours, hoursExceeded };
  }, [primary, secondary, type, primaryDailyHours, secondaryDailyHours]);

  const formatNumber = (n: number) => Math.round(n).toLocaleString('ru-KZ') + '\u00A0₸';

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8 flex items-center space-x-3">
        <div className="w-10 h-10 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <Briefcase className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('second-job.title')}</h1>
          <p className="text-gray-600">{t('second-job.subtitle')}</p>
        </div>
      </div>

      <QuickAnswer calculatorId="second-job" />

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
          <h2 className="text-xl font-semibold">{t('second-job.parameters')}</h2>

          <RangeSlider label={t('second-job.primarySalary')} value={parseFloat(primary) || 0}
            onChange={v => setPrimary(String(v))} min={MZP} max={3000000} step={5000} formatValue={formatNumber} />

          <RangeSlider label={t('second-job.secondarySalary')} value={parseFloat(secondary) || 0}
            onChange={v => setSecondary(String(v))} min={0} max={2000000} step={5000} formatValue={formatNumber} />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{t('second-job.type')}</label>
            <div className="flex gap-2">
              <button onClick={() => setType('internal')}
                className={`flex-1 p-3 rounded-lg border text-sm ${type === 'internal' ? 'bg-cyan-700 text-white border-cyan-600' : 'bg-white text-gray-700 border-gray-300'}`}>
                {t('second-job.internal')}
              </button>
              <button onClick={() => setType('external')}
                className={`flex-1 p-3 rounded-lg border text-sm ${type === 'external' ? 'bg-cyan-700 text-white border-cyan-600' : 'bg-white text-gray-700 border-gray-300'}`}>
                {t('second-job.external')}
              </button>
            </div>
          </div>

          <RangeSlider label={t('second-job.primaryDailyHours')} value={parseFloat(primaryDailyHours) || 0}
            onChange={v => setPrimaryDailyHours(String(v))} min={1} max={8} step={1} formatValue={v => `${v} ${tCommon('units.hoursPerDay')}`} />

          <RangeSlider label={t('second-job.secondaryDailyHours')} value={parseFloat(secondaryDailyHours) || 0}
            onChange={v => setSecondaryDailyHours(String(v))} min={1} max={8} step={1} formatValue={v => `${v} ${tCommon('units.hoursPerDay')}`} />

          <p className="text-xs text-gray-500">{t('second-job.dailyHoursHint')}</p>

          {results.hoursExceeded && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900">
                {t('second-job.hoursWarning', { total: results.totalDailyHours, limit: DAILY_HOURS_LIMIT })}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-xl font-semibold">{t('second-job.resultsTitle')}</h2>

          <div className="bg-gradient-to-r from-cyan-50 to-blue-50 rounded-lg p-6 border border-cyan-200">
            <div className="text-sm text-gray-600">{t('second-job.totalNet')}</div>
            <div className="text-3xl font-bold text-cyan-700">{formatNumber(results.totalNet)}</div>
            <div className="text-xs text-gray-500 mt-1">{t('second-job.effectiveRate')}: {formatFixed(results.effectiveRate, 2)}%</div>
          </div>

          <div className="space-y-3">
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="font-semibold text-blue-900 mb-2">{t('second-job.primaryJob')}</div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>{isKk ? 'МЗЖ' : 'ОПВ'}: {formatNumber(results.p.opv)}</div>
                <div>{isKk ? 'МӘМС' : 'ВОСМС'}: {formatNumber(results.p.vosms)}</div>
                <div>{isKk ? 'ЖТС' : 'ИПН'}: {formatNumber(results.p.ipn)}</div>
                <div className="font-semibold">{tCommon('calculator.netPay')}: {formatNumber(results.p.net)}</div>
              </div>
              <div className="text-xs text-blue-700 mt-2">{t('second-job.primaryNote')}</div>
            </div>

            <div className="bg-purple-50 rounded-lg p-4">
              <div className="font-semibold text-purple-900 mb-2">{t('second-job.secondaryJob')}</div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>{isKk ? 'МЗЖ' : 'ОПВ'}: {formatNumber(results.s.opv)}</div>
                <div>{isKk ? 'МӘМС' : 'ВОСМС'}: {formatNumber(results.s.vosms)}</div>
                <div>{isKk ? 'ЖТС' : 'ИПН'}: {formatNumber(results.s.ipn)}</div>
                <div className="font-semibold">{tCommon('calculator.netPay')}: {formatNumber(results.s.net)}</div>
              </div>
              <div className="text-xs text-purple-700 mt-2">{t('second-job.secondaryNote')}</div>
            </div>
          </div>

          <div className="bg-gray-50 rounded-lg p-4 text-sm">
            <div className="flex justify-between mb-1"><span>{t('second-job.totalGross')}</span><span className="font-semibold">{formatNumber(results.totalGross)}</span></div>
            <div className="flex justify-between mb-1"><span>{t('second-job.totalTax')}</span><span className="font-semibold text-red-600">{formatNumber(results.totalTax)}</span></div>
            <div className="flex justify-between border-t pt-1"><span>{t('second-job.totalNet')}</span><span className="font-semibold text-green-600">{formatNumber(results.totalNet)}</span></div>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <ExportButtons
          data={{
            title: t('second-job.title'),
            subtitle: type === 'internal' ? t('second-job.internal') : t('second-job.external'),
            sections: [{ title: t('second-job.resultsTitle'), data: [
              { label: t('second-job.primaryJob'), value: formatNumber(results.p.net) },
              { label: t('second-job.secondaryJob'), value: formatNumber(results.s.net) },
              { label: t('second-job.totalNet'), value: formatNumber(results.totalNet) },
              { label: t('second-job.totalTax'), value: formatNumber(results.totalTax) },
            ]}],
            footer: 'Calk.kz'
          }}
          filename="second-job"
        />
      </div>

      <LegalDisclaimer type="social" />
      <ExpertBlock />
      <FAQSection items={[
        { question: t('second-job.faq.q1'), answer: t('second-job.faq.a1') },
        { question: t('second-job.faq.q2'), answer: t('second-job.faq.a2') },
        { question: t('second-job.faq.q3'), answer: t('second-job.faq.a3') },
        { question: t('second-job.faq.q4'), answer: t('second-job.faq.a4') },
        { question: t('second-job.faq.q5'), answer: t('second-job.faq.a5') },
      ]} 
          sources={getSources('second-job')}
        />
      <EmbedWidget calculatorId="second-job" calculatorTitle={t('second-job.title')} />
      <LastUpdated calculatorId="second-job" />
    </div>
  );
}
