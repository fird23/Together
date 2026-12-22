
import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
/** Сетка месяца для выбора даты: шесть недель по семь дней, неделя начинается с понедельника или с воскресенья. Даты в виде ГГГГ-ММ-ДД. */
export type GridDay = { iso: string; day: number; inMonth: boolean };

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** month: 0..11. Дни соседних месяцев помечены inMonth=false, чтобы их можно было показать бледнее. */
export function monthGrid(year: number, month: number, sundayFirst = false): GridDay[] {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + (sundayFirst ? 0 : 6)) % 7; // первый день недели = 0
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(Date.UTC(year, month, 1 - offset + i));
    return { iso: iso(d), day: d.getUTCDate(), inMonth: d.getUTCMonth() === month };
  });
}

/** Сдвиг месяца: 0..11 и год остаются корректными при переходе через границу года. */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(Date.UTC(year, month + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export const MONTH_NAMES = lazyI18n(() => ([tr("date-grid.1"), tr("date-grid.2"), tr("date-grid.3"), tr("date-grid.4"), tr("date-grid.5"), tr("date-grid.6"), tr("date-grid.7"), tr("date-grid.8"), tr("date-grid.9"), tr("date-grid.10"), tr("date-grid.11"), tr("date-grid.12")]));
export const WEEKDAYS_SHORT = lazyI18n(() => ([tr("calendar-preview.5"), tr("calendar-preview.6"), tr("calendar-preview.7"), tr("calendar-preview.8"), tr("calendar-preview.9"), tr("calendar-preview.10"), tr("calendar-preview.11")]));
