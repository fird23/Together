import { devicePref } from "@/lib/device-pref";

/** С какого дня начинается неделя в календаре и выборе даты: понедельник или воскресенье. */
export type WeekStart = "mon" | "sun";
export const weekStartPref = devicePref<WeekStart>("together-week-start", (raw) => (raw === "sun" ? "sun" : "mon"));
export const isSundayFirst = () => weekStartPref.get() === "sun";

/** Часы: 24 часа («14:30») или 12 часов («2:30 PM»). */
export type TimeFormat = "24" | "12";
export const timeFormatPref = devicePref<TimeFormat>("together-time-format", (raw) => (raw === "12" ? "12" : "24"));

/** «14:30» → «14:30» или «2:30 PM», как выбрано в настройках. Незнакомая строка возвращается как есть. */
export function formatClock(hhmm: string, format: TimeFormat = timeFormatPref.get()): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  if (!m || format === "24") return m ? `${m[1].padStart(2, "0")}:${m[2]}` : hhmm;
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

/** Целый час для подписей на шкале: «14:00» или «2 PM». */
export function formatHour(hour: number, format: TimeFormat = timeFormatPref.get()): string {
  return format === "24" ? `${String(hour).padStart(2, "0")}:00` : `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "AM" : "PM"}`;
}
