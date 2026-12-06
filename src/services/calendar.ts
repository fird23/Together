import { db } from "@/lib/supabase";
import { AppError, dbError } from "@/lib/errors";
import type { CalendarEvent, EventColor, EventRepeat } from "@/types";

import { tr } from "@/lib/i18n/tr";
export type EventInput = {
  title: string; note: string; color: EventColor; start: string; end: string; repeat: EventRepeat;
  /** Время (HH:MM). Если не задано, событие на весь день. */
  startTime?: string | null; endTime?: string | null;
  /** Снять время у события, которое раньше было со временем (сделать его пометкой на весь день). */
  clearTime?: boolean;
  /** Момент отправки напоминания (UTC); null снимает напоминание, undefined не трогает. */
  reminderAt?: string | null;
  /** Сдвиг от начала события в минутах: по нему напоминание повторяется у повторяющихся событий. */
  reminderOffsetMinutes?: number | null;
};

const COLUMNS = "id,couple_id,created_by,title,note,color,start_day,end_day,repeat";
const MIGRATION_HINT = () => tr("calendar.1");
const reminderMigrationError = (error: Parameters<typeof dbError>[0]) =>
  error?.message?.includes("reminder_at") || error?.message?.includes("reminder_offset_minutes")
    ? new AppError(tr("reminder.migration"))
    : dbError(error);

const hhmm = (t: unknown) => (typeof t === "string" && t.length >= 5 ? t.slice(0, 5) : null);

/** Пометки, пересекающиеся с отрезком [from, to]. */
export async function listEvents(coupleId: string, from: string, to: string): Promise<CalendarEvent[]> {
  const run = (columns: string) =>
    db()
      .from("calendar_events")
      .select(columns)
      .eq("couple_id", coupleId)
      .lte("start_day", to)
      .or(`end_day.gte.${from},repeat.neq.none`) // повторяющиеся нужны, даже если начались давно
      .order("start_day")
      .order("created_at");
  let { data, error } = await run(`${COLUMNS},start_time,end_time,reminder_at,reminder_offset_minutes`);
  if (error) ({ data, error } = await run(`${COLUMNS},start_time,end_time`)); // миграция 045 ещё не применена: без напоминаний
  if (error) ({ data, error } = await run(COLUMNS)); // миграция 031 ещё не применена: события без времени
  if (error) throw new AppError(MIGRATION_HINT());
  return ((data ?? []) as unknown as CalendarEvent[]).map((e) => ({ ...e, start_time: hhmm(e.start_time), end_time: hhmm(e.end_time), reminder_at: e.reminder_at ?? null, reminder_offset_minutes: e.reminder_offset_minutes ?? null }));
}

/** Колонки времени отправляем, только когда они нужны: без миграции 031 обычные пометки сохраняются как раньше. */
const timeColumns = (input: EventInput) =>
  input.startTime && input.endTime ? { start_time: input.startTime, end_time: input.endTime } : input.clearTime ? { start_time: null, end_time: null } : {};

/**
 * Колонки напоминания отправляем, только когда они заданы: без миграции 045 обычные события сохраняются как раньше.
 * Если момент напоминания уже прошёл, считаем его отправленным, чтобы правка названия или перенос
 * события не вызвали запоздалое уведомление.
 */
export const reminderColumns = (input: EventInput, now = Date.now()) => {
  if (input.reminderAt === undefined) return {};
  const at = input.reminderAt ? Date.parse(input.reminderAt) : null;
  const missed = at !== null && at < now - 60_000;
  return {
    reminder_at: input.reminderAt,
    reminder_offset_minutes: input.reminderAt ? input.reminderOffsetMinutes ?? null : null,
    reminder_sent_at: missed ? new Date(now).toISOString() : null,
  };
};

export async function createEvent(coupleId: string, userId: string, input: EventInput) {
  const { error } = await db().from("calendar_events").insert({
    couple_id: coupleId,
    created_by: userId,
    title: input.title.trim(),
    note: input.note.trim() || null,
    color: input.color,
    start_day: input.start,
    end_day: input.end,
    repeat: input.repeat,
    ...timeColumns(input),
    ...reminderColumns(input),
  });
  if (error) throw error.message?.includes("start_time") ? new AppError(tr("calendar.2")) : reminderMigrationError(error);
}

export async function updateEvent(id: string, input: EventInput) {
  const { data, error } = await db()
    .from("calendar_events")
    .update({ title: input.title.trim(), note: input.note.trim() || null, color: input.color, start_day: input.start, end_day: input.end, repeat: input.repeat, ...timeColumns(input), ...reminderColumns(input) })
    .eq("id", id)
    .select("id");
  if (error) throw error.message?.includes("start_time") ? new AppError(tr("calendar.2")) : reminderMigrationError(error);
  if (!data?.length) throw new AppError(tr("calendar.3"));
}

export async function deleteEvent(id: string) {
  const { error } = await db().from("calendar_events").delete().eq("id", id);
  if (error) throw dbError(error);
}
