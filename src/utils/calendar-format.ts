import type { CSSProperties } from "react";
import { addDays } from "@/utils/days";

export const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
export const DAY_FORMS: [string, string, string] = ["день", "дня", "дней"];

/** Цвет пометки передаётся в стили через переменную --ev. */
export const evStyle = (hex: string) => ({ "--ev": hex }) as CSSProperties;

export const longDate = (iso: string) => new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
export const shortDate = (iso: string) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(".", "");
/** Понедельник недели, в которую попадает день. */
export const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7));
export const rangeLabel = (a: string, b: string) => (a === b ? shortDate(a) : `${shortDate(a)} — ${shortDate(b)}`);

/** «Ноябрь 2026» */
export function formatMonthTitle(date: Date): string {
  const t = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(date).replace(/\s*г\.$/, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** «16 — 22 ноября 2026» или «30 ноября — 6 декабря 2026» */
export function formatWeekTitle(weekStart: string): string {
  const a = weekStart, b = addDays(weekStart, 6);
  const fmt = (iso: string, withMonth: boolean) => new Intl.DateTimeFormat("ru-RU", withMonth ? { day: "numeric", month: "long", timeZone: "UTC" } : { day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const sameMonth = a.slice(0, 7) === b.slice(0, 7);
  return `${sameMonth ? fmt(a, false) : fmt(a, true)} — ${fmt(b, true)} ${b.slice(0, 4)}`;
}
