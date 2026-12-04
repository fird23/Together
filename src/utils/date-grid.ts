/** Сетка месяца для выбора даты: шесть недель по семь дней, неделя начинается с понедельника. Даты в виде ГГГГ-ММ-ДД. */
export type GridDay = { iso: string; day: number; inMonth: boolean };

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** month: 0..11. Дни соседних месяцев помечены inMonth=false, чтобы их можно было показать бледнее. */
export function monthGrid(year: number, month: number): GridDay[] {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7; // понедельник = 0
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

export const MONTH_NAMES = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
export const WEEKDAYS_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
