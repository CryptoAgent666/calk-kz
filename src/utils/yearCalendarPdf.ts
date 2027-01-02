import jsPDF from 'jspdf';
import { ensureCyrillicFont } from './pdfCyrillicFont';
import type { CalendarDay, DayKind } from '../data/yearCalendar';

/**
 * Календарь года на одной странице A4: 12 месяцев (3 × 4), пометки, список праздников.
 * Грузится только по кнопке — вместе с jsPDF. Пометки различимы и на чёрно-белом принтере:
 * праздник — белым по тёмному, перенос — в рамке, рабочая суббота — в синей рамке без заливки.
 */
export interface YearCalendarPdfData {
  title: string;
  norm: string;
  weekdays: string[];
  months: { name: string; weeks: (CalendarDay | null)[][]; sum: string }[];
  legend: { kind: DayKind; text: string }[];
  listTitle: string;
  list: { date: string; text: string }[];
  footer: string;
  url: string;
}

type Rgb = [number, number, number];
const INK: Rgb = [17, 24, 39];
const GRAY: Rgb = [75, 85, 99];
const BLUE: Rgb = [30, 64, 175];
const STYLE: Record<DayKind, { fill?: Rgb; stroke?: Rgb; text: Rgb; bold?: boolean }> = {
  work: { text: INK },
  weekend: { fill: [254, 226, 226], text: [185, 28, 28] },
  holiday: { fill: [185, 28, 28], text: [255, 255, 255], bold: true },
  moved: { fill: [253, 230, 138], stroke: [146, 64, 14], text: [69, 26, 3], bold: true },
  workSat: { stroke: BLUE, text: BLUE, bold: true },
};

const LEFT = 12;
const WIDTH = 186; // 210 − 2 × 12
const GAP = 8;
const COL = (WIDTH - 2 * GAP) / 3;
const CELL = COL / 7;
const ROW = 5.4;
const MONTH_H = 50;

export async function buildYearCalendarPdf(data: YearCalendarPdfData): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const font = await ensureCyrillicFont(doc);
  // Числа приходят с неразрывными пробелами — в PDF переносить нечего, ставим обычные
  const text = (s: string, x: number, y: number, size: number, color: Rgb, opts: { bold?: boolean; align?: 'left' | 'center' | 'right'; max?: number } = {}) => {
    const str = s.replace(/[\u00a0\u202f]/g, ' ');
    doc.setFont(font, opts.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    if (opts.max) {
      const w = doc.getTextWidth(str);
      if (w > opts.max) doc.setFontSize((size * opts.max) / w);
    }
    doc.setTextColor(...color);
    doc.text(str, x, y, { align: opts.align ?? 'left' });
  };
  const box = (kind: DayKind, x: number, y: number, w: number, h: number) => {
    const { fill, stroke } = STYLE[kind];
    if (fill) doc.setFillColor(...fill);
    if (stroke) { doc.setDrawColor(...stroke); doc.setLineWidth(0.4); }
    if (fill || stroke) doc.roundedRect(x, y, w, h, 0.8, 0.8, fill && stroke ? 'FD' : fill ? 'F' : 'S');
  };

  text(data.title, 105, 15, 17, BLUE, { bold: true, align: 'center', max: WIDTH });
  text(data.norm, 105, 21.5, 9.5, GRAY, { align: 'center', max: WIDTH });

  data.months.forEach((month, m) => {
    const x = LEFT + (m % 3) * (COL + GAP);
    const y = 30 + Math.floor(m / 3) * MONTH_H;
    text(month.name, x, y, 11, INK, { bold: true });
    data.weekdays.forEach((w, i) => text(w, x + (i + 0.5) * CELL, y + 4.6, 7, GRAY, { align: 'center' }));
    month.weeks.forEach((week, r) => week.forEach((d, i) => {
      if (!d) return;
      const top = y + 6 + r * ROW;
      box(d.kind, x + i * CELL + 0.3, top + 0.2, CELL - 0.6, ROW - 0.5);
      text(String(d.day), x + (i + 0.5) * CELL, top + 3.7, 8.5, STYLE[d.kind].text, { bold: STYLE[d.kind].bold, align: 'center' });
    }));
    text(month.sum, x, y + 6 + month.weeks.length * ROW + 3, 7.5, GRAY, { max: COL });
  });

  // Пометки — в одну строку, по центру
  const legendY = 30 + 4 * MONTH_H - 1;
  doc.setFont(font, 'normal');
  doc.setFontSize(8);
  const widths = data.legend.map((l) => 5.5 + doc.getTextWidth(l.text) + 6);
  let lx = 105 - (widths.reduce((a, b) => a + b, 0) - 6) / 2;
  data.legend.forEach((l, i) => {
    box(l.kind, lx, legendY - 3.2, 4, 4);
    text(l.text, lx + 5.5, legendY, 8, INK);
    lx += widths[i];
  });

  const listY = legendY + 8;
  text(data.listTitle, LEFT, listY, 10, INK, { bold: true });
  const perCol = Math.ceil(data.list.length / 2);
  data.list.forEach((row, i) => {
    const x = LEFT + Math.floor(i / perCol) * 95;
    const y = listY + 5 + (i % perCol) * 4.3;
    text(row.date, x, y, 7.5, INK, { bold: true, max: 27 });
    text(row.text, x + 28.5, y, 7.5, INK, { max: 62.5 });
  });

  text(data.footer, LEFT, 289, 7, GRAY, { max: 120 });
  const label = data.url.replace(/^https:\/\//, '').replace(/\/$/, '');
  text(label, LEFT + WIDTH, 289, 7, BLUE, { align: 'right' });
  doc.link(LEFT + WIDTH - doc.getTextWidth(label), 286, doc.getTextWidth(label), 4, { url: `${data.url}?utm_source=pdf_calendar` });
  return doc;
}
