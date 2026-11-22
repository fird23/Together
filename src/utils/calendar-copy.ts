import type { EventInput } from "@/services/calendar";
import { addDays, addMonths } from "@/utils/days";
import { dayShift, minToTime, timeToMin } from "@/utils/calendar";
import type { CalendarEvent } from "@/types";

/** Куда быстро скопировать событие. */
export type CopyTarget = "tomorrow" | "week" | "month";

const SNAP = 15;
const DAY_MIN = 1440;

/** Сколько дней длится событие (0 — один день). */
const spanDays = (ev: CalendarEvent) => dayShift(ev.start_day, ev.end_day);

/**
 * Копия — всегда одиночное событие: если копируют одно повторение серии, повтор не наследуется,
 * чтобы не получилась вторая серия. Даты берутся у самого повторения, а не у начала серии.
 */
function baseInput(ev: CalendarEvent, start: string): EventInput {
  const timed = Boolean(ev.start_time && ev.end_time);
  return {
    title: ev.title, note: ev.note ?? "", color: ev.color, repeat: "none",
    start, end: addDays(start, spanDays(ev)),
    ...(timed ? { startTime: ev.start_time, endTime: ev.end_time } : {}),
  };
}

/** Быстрая копия на завтра, через неделю или через месяц (в тот же час). */
export function copyForTarget(ev: CalendarEvent, target: CopyTarget): EventInput {
  const start = target === "tomorrow" ? addDays(ev.start_day, 1) : target === "week" ? addDays(ev.start_day, 7) : addMonths(ev.start_day, 1);
  return baseInput(ev, start);
}

/**
 * Вставка скопированного события в выбранный день. Если событие со временем и задан час (startMin),
 * ставится в это время с прежней длительностью, иначе остаётся в своё время.
 */
export function pasteInput(ev: CalendarEvent, day: string, startMin?: number | null): EventInput {
  const input = baseInput(ev, day);
  if (ev.start_time && ev.end_time && startMin !== null && startMin !== undefined) {
    const duration = timeToMin(ev.end_time) - timeToMin(ev.start_time);
    const start = Math.max(0, Math.min(Math.round(startMin / SNAP) * SNAP, DAY_MIN - duration));
    input.startTime = minToTime(start);
    input.endTime = minToTime(start + duration);
  }
  return input;
}

/** Копия при перетаскивании с Alt: день и время берутся из нового места блока. */
export function copyToSlot(ev: CalendarEvent, day: string, startMin: number, endMin: number): EventInput {
  return { ...baseInput(ev, day), start: day, end: day, startTime: minToTime(startMin), endTime: minToTime(endMin) };
}
