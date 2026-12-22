import { addDays } from "@/utils/days";
import { timeToMin } from "@/utils/calendar";

/**
 * Напоминание у события календаря. Пользователь выбирает один из вариантов, а в базу
 * уходят момент отправки (reminder_at, UTC) и сдвиг от начала события в минутах (reminder_offset_minutes).
 * Сдвиг нужен, чтобы напоминание само переезжало за событием и работало у повторяющихся событий.
 */
export type ReminderChoice =
  | { kind: "none" }
  /** Событие со временем: за N минут до начала (0 — в момент начала). */
  | { kind: "before"; minutes: number }
  /** Событие на весь день: за N дней до него в указанное время (0 — в сам день). */
  | { kind: "day"; days: number; time: string }
  /** Точная дата и время. Для повторяющихся событий не подходит. */
  | { kind: "exact"; date: string; time: string };

export type ReminderTarget = { start: string; startTime?: string | null; allDay: boolean };

/** Быстрые варианты «за сколько напомнить» для события со временем, в минутах. */
export const BEFORE_PRESETS = [0, 5, 10, 15, 30, 60, 120, 1440] as const;
/** Быстрые варианты для события на весь день: за сколько дней. */
export const DAY_PRESETS = [0, 1, 2, 7] as const;
export const DEFAULT_DAY_TIME = "09:00";

/** Предельный сдвиг напоминания от начала события (должен совпадать с проверкой в миграции 046). */
export const MIN_OFFSET = -1440;
export const MAX_OFFSET = 10080;

const localInstant = (day: string, time: string) => new Date(`${day}T${time}:00`);

/** Когда сработает напоминание. null: напоминания нет или данные не заполнены. */
export function reminderInstant(choice: ReminderChoice, target: ReminderTarget): Date | null {
  let instant: Date | null = null;
  if (choice.kind === "before" && !target.allDay && target.start && target.startTime) {
    instant = new Date(localInstant(target.start, target.startTime).getTime() - choice.minutes * 60_000);
  } else if (choice.kind === "day" && target.allDay && target.start && choice.time) {
    instant = localInstant(addDays(target.start, -choice.days), choice.time);
  } else if (choice.kind === "exact" && choice.date && choice.time) {
    instant = localInstant(choice.date, choice.time);
  }
  return instant && !Number.isNaN(instant.getTime()) ? instant : null;
}

/** Сдвиг от начала события в минутах (до начала — плюс) или null для точного времени. */
export function reminderOffset(choice: ReminderChoice): number | null {
  if (choice.kind === "before") return choice.minutes;
  if (choice.kind === "day") return choice.days * 1440 - timeToMin(choice.time);
  return null;
}

export type ReminderPayload = { reminderAt: string | null; reminderOffsetMinutes: number | null };

export function reminderPayload(choice: ReminderChoice, target: ReminderTarget): ReminderPayload {
  const instant = reminderInstant(choice, target);
  if (!instant) return { reminderAt: null, reminderOffsetMinutes: null };
  return { reminderAt: instant.toISOString(), reminderOffsetMinutes: reminderOffset(choice) };
}

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Восстанавливает выбор из сохранённых значений, чтобы при редактировании всё выглядело как при создании. */
export function reminderChoiceFrom(
  saved: { reminderAt?: string | null; reminderOffsetMinutes?: number | null },
  target: ReminderTarget,
): ReminderChoice {
  if (!saved.reminderAt) return { kind: "none" };
  const offset = saved.reminderOffsetMinutes;
  if (offset != null) {
    if (!target.allDay) return { kind: "before", minutes: offset };
    const days = Math.ceil(offset / 1440) + 0; // + 0 убирает «минус ноль»
    const minutes = days * 1440 - offset;
    if ((DAY_PRESETS as readonly number[]).includes(days) && minutes >= 0 && minutes < 1440) {
      return { kind: "day", days, time: `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}` };
    }
  }
  const at = new Date(saved.reminderAt);
  if (Number.isNaN(at.getTime())) return { kind: "none" };
  return { kind: "exact", date: localDate(at), time: localTime(at) };
}

/** Можно ли выбирать такой вариант для события (например, точное время нельзя для повторяющихся). */
export function reminderAllowed(choice: ReminderChoice, repeating: boolean): boolean {
  return !(choice.kind === "exact" && repeating);
}

/** Проверка введённых значений. Возвращает ключ ошибки или null. */
export function reminderProblem(choice: ReminderChoice): "minutes" | "time" | null {
  if (choice.kind === "before" && !(Number.isInteger(choice.minutes) && choice.minutes >= 0 && choice.minutes <= MAX_OFFSET)) return "minutes";
  if (choice.kind === "day" && !choice.time) return "time";
  if (choice.kind === "exact" && !(choice.date && choice.time)) return "time";
  return null;
}

/** Размер пользовательского интервала в удобных единицах. */
export function splitMinutes(minutes: number): { amount: number; unit: "minutes" | "hours" | "days" } {
  if (minutes > 0 && minutes % 1440 === 0) return { amount: minutes / 1440, unit: "days" };
  if (minutes > 0 && minutes % 60 === 0) return { amount: minutes / 60, unit: "hours" };
  return { amount: minutes, unit: "minutes" };
}
export const UNIT_MINUTES = { minutes: 1, hours: 60, days: 1440 } as const;

/** Напоминание «по умолчанию» для новых событий со временем: хранится на этом устройстве. */
const DEFAULT_KEY = "together-default-reminder";
export function getDefaultReminder(): number | null {
  try {
    const raw = window.localStorage.getItem(DEFAULT_KEY);
    if (raw === null || raw === "none") return null;
    const value = Number(raw);
    return Number.isInteger(value) && value >= 0 && value <= MAX_OFFSET ? value : null;
  } catch {
    return null;
  }
}
export function setDefaultReminder(minutes: number | null) {
  try {
    window.localStorage.setItem(DEFAULT_KEY, minutes === null ? "none" : String(minutes));
  } catch {
    /* без хранилища настройка не запомнится */
  }
}

/**
 * Новый момент напоминания, когда событие переносят на другой день и/или время.
 * undefined: напоминания нет, колонки в базе не трогаем.
 * Если у события есть сдвиг, напоминание пересчитывается от нового начала (так оно не «уплывает» при смене времени года);
 * у повторяющихся и у «точных» напоминаний момент просто сдвигается на столько же, на сколько сдвинулось событие.
 */
export function shiftReminder(
  ev: { start_day: string; start_time?: string | null; repeat?: string; reminder_at?: string | null; reminder_offset_minutes?: number | null },
  deltaDays: number,
  newStartTime?: string | null,
): string | undefined {
  if (!ev.reminder_at) return undefined;
  const newStart = new Date(`${addDays(ev.start_day, deltaDays)}T${newStartTime ?? ev.start_time ?? "00:00"}:00`);
  const repeating = Boolean(ev.repeat && ev.repeat !== "none");
  if (!repeating && ev.reminder_offset_minutes != null) return new Date(newStart.getTime() - ev.reminder_offset_minutes * 60_000).toISOString();
  const oldStart = new Date(`${ev.start_day}T${ev.start_time ?? "00:00"}:00`);
  return new Date(Date.parse(ev.reminder_at) + (newStart.getTime() - oldStart.getTime())).toISOString();
}
