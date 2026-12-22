import { formatClock } from "@/lib/clock-prefs";
import { addDays, addMonths } from "@/utils/days";
import type { CalendarEvent, EventColor } from "@/types";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
export const EVENT_COLORS: { id: EventColor; label: string; hex: string }[] = lazyI18n(() => ([
  { id: "rose", label: tr("calendar.4"), hex: "#D9708E" },
  { id: "amber", label: tr("calendar.5"), hex: "#E9A93B" },
  { id: "green", label: tr("calendar.6"), hex: "#6FAE6B" },
  { id: "teal", label: tr("calendar.7"), hex: "#4FB3A9" },
  { id: "blue", label: tr("calendar.8"), hex: "#6C8FD6" },
  { id: "violet", label: tr("calendar.9"), hex: "#9A82C9" },
  { id: "orange", label: tr("calendar.10"), hex: "#D98B5B" },
  { id: "gray", label: tr("calendar.11"), hex: "#8B90A0" },
]));

export const colorHex = (id: EventColor) => EVENT_COLORS.find((c) => c.id === id)?.hex ?? "#D9708E";

export const eventsOnDay = (events: CalendarEvent[], iso: string) =>
  events.filter((e) => e.start_day <= iso && iso <= e.end_day);

export const eventsInRange = (events: CalendarEvent[], start: string, end: string) =>
  events.filter((e) => e.start_day <= end && e.end_day >= start);

const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Раскладывает повторяющиеся пометки на конкретные повторы в отрезке [from, to]. */
export function expandEvents(raw: CalendarEvent[], from: string, to: string): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (const e of raw) {
    const base = { series_start: e.start_day, series_end: e.end_day };
    const repeat = e.repeat ?? "none";
    if (repeat === "none") { out.push({ ...e, ...base }); continue; }
    const span = dayDiff(e.start_day, e.end_day);
    // Ежедневные и еженедельные повторы начинаем считать не с первого, а с ближайшего к началу отрезка
    const step = repeat === "daily" ? 1 : repeat === "weekly" ? 7 : 0;
    const first = step ? Math.max(0, Math.floor((dayDiff(e.start_day, from) - span) / step)) : 0;
    for (let k = first; k < first + 2000; k++) {
      const start = repeat === "daily" ? addDays(e.start_day, k) : repeat === "weekly" ? addDays(e.start_day, 7 * k) : addMonths(e.start_day, repeat === "monthly" ? k : 12 * k);
      if (start > to) break;
      const end = addDays(start, span);
      if (end >= from) out.push({ ...e, start_day: start, end_day: end, ...base });
    }
  }
  return out.sort((a, b) => a.start_day.localeCompare(b.start_day) || (a.start_time ?? "").localeCompare(b.start_time ?? ""));
}

export const dayShift = dayDiff;
export const REPEAT_LABELS = lazyI18n(() => ({ none: tr("calendar.12"), daily: tr("calendar.daily"), weekly: tr("calendar.13"), monthly: tr("calendar.14"), yearly: tr("calendar.15") } as const));

/** «09:30» → минуты от начала суток. */
export const timeToMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** Минуты от начала суток → «09:30» (конец суток хранится как 23:59). */
export const minToTime = (m: number) => {
  const v = Math.max(0, Math.min(m, 1439));
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
};
export const timeRange = (e: Pick<CalendarEvent, "start_time" | "end_time">) => (e.start_time && e.end_time ? `${formatClock(e.start_time)}–${formatClock(e.end_time)}` : "");

/** Позиция блока при раскладке «стопкой»: уровень (отступ слева), число уровней в группе, место среди блоков с одним началом. */
export type CascadePos = { level: number; levels: number; slot: number; slots: number };

/**
 * Раскладка событий одного дня стопкой, как в Google Календаре.
 * Пересекающиеся по времени блоки не делят ширину пополам: каждый следующий лежит поверх предыдущего
 * и сдвинут вправо (уровень), поэтому название раннего блока остаётся видно. Блоки с одинаковым началом
 * стоят веером рядом (slot из slots), частично перекрывая друг друга.
 */
export function layoutCascade(items: { id: string; start: number; end: number }[]) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const result = new Map<string, CascadePos>();
  let cluster: typeof sorted = [];
  let clusterEnd = -1;
  const flush = () => {
    const groups: { start: number; end: number; ids: string[] }[] = [];
    for (const it of cluster) {
      const g = groups[groups.length - 1];
      if (g && g.start === it.start) { g.ids.push(it.id); g.end = Math.max(g.end, it.end); }
      else groups.push({ start: it.start, end: it.end, ids: [it.id] });
    }
    const placed: { level: number; end: number }[] = [];
    const levelOf = groups.map((g) => {
      const active = placed.filter((p) => p.end > g.start);
      const level = active.length ? Math.max(...active.map((p) => p.level)) + 1 : 0;
      placed.push({ level, end: g.end });
      return level;
    });
    const levels = Math.max(...levelOf) + 1;
    groups.forEach((g, i) => g.ids.forEach((id, slot) => result.set(id, { level: levelOf[i], levels, slot, slots: g.ids.length })));
    cluster = [];
  };
  for (const it of sorted) {
    if (cluster.length && it.start >= clusterEnd) { flush(); clusterEnd = -1; }
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.end);
  }
  if (cluster.length) flush();
  return result;
}

/** Кто создал пометку: «Вы» для своих и имя партнёра для его пометок (с учётом вашего имени для него). */
export type EventAuthor = { name: string; initial: string; mine: boolean };
export function eventAuthor(
  createdBy: string | null | undefined,
  me: { id: string; display_name: string } | null | undefined,
  partner: { id: string; display_name: string } | null | undefined,
): EventAuthor | null {
  if (!createdBy) return null;
  const initialOf = (name: string) => (name.trim().charAt(0) || "?").toUpperCase();
  if (me && createdBy === me.id) return { name: tr("memories-card.7"), initial: initialOf(me.display_name), mine: true };
  if (partner && createdBy === partner.id) return { name: partner.display_name, initial: initialOf(partner.display_name), mine: false };
  return null;
}
