import { describe, expect, it } from "vitest";
import { reminderChoiceFrom, reminderInstant, reminderOffset, reminderPayload, reminderProblem, shiftReminder, splitMinutes } from "@/utils/event-reminder";

const timed = { start: "2026-12-10", startTime: "14:30", allDay: false };
const allDay = { start: "2026-12-10", startTime: null, allDay: true };
const hhmm = (d: Date | null) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}` : null);

describe("напоминание у события", () => {
  it("за N минут до начала", () => {
    expect(hhmm(reminderInstant({ kind: "before", minutes: 30 }, timed))).toBe("2026-12-10 14:00");
    expect(hhmm(reminderInstant({ kind: "before", minutes: 0 }, timed))).toBe("2026-12-10 14:30");
    expect(hhmm(reminderInstant({ kind: "before", minutes: 1440 }, timed))).toBe("2026-12-9 14:30");
  });

  it("для события на весь день считает от дня и времени", () => {
    expect(hhmm(reminderInstant({ kind: "day", days: 0, time: "09:00" }, allDay))).toBe("2026-12-10 9:00");
    expect(hhmm(reminderInstant({ kind: "day", days: 1, time: "20:00" }, allDay))).toBe("2026-12-9 20:00");
    expect(hhmm(reminderInstant({ kind: "day", days: 7, time: "09:00" }, allDay))).toBe("2026-12-3 9:00");
  });

  it("не путает типы события и варианты", () => {
    expect(reminderInstant({ kind: "before", minutes: 5 }, allDay)).toBeNull();
    expect(reminderInstant({ kind: "day", days: 1, time: "09:00" }, timed)).toBeNull();
    expect(reminderInstant({ kind: "none" }, timed)).toBeNull();
  });

  it("сдвиг для базы", () => {
    expect(reminderOffset({ kind: "before", minutes: 15 })).toBe(15);
    expect(reminderOffset({ kind: "day", days: 1, time: "09:00" })).toBe(900);
    expect(reminderOffset({ kind: "day", days: 0, time: "09:00" })).toBe(-540);
    expect(reminderOffset({ kind: "exact", date: "2026-12-01", time: "10:00" })).toBeNull();
    expect(reminderPayload({ kind: "none" }, timed)).toEqual({ reminderAt: null, reminderOffsetMinutes: null });
  });

  it("при редактировании восстанавливает тот же выбор", () => {
    for (const choice of [
      { kind: "before", minutes: 45 },
      { kind: "before", minutes: 0 },
    ] as const) {
      const saved = reminderPayload(choice, timed);
      expect(reminderChoiceFrom(saved, timed)).toEqual(choice);
    }
    for (const choice of [
      { kind: "day", days: 0, time: "09:00" },
      { kind: "day", days: 1, time: "18:30" },
      { kind: "day", days: 7, time: "07:15" },
    ] as const) {
      const saved = reminderPayload(choice, allDay);
      expect(reminderChoiceFrom(saved, allDay)).toEqual(choice);
    }
    const exact = { kind: "exact", date: "2026-12-05", time: "21:10" } as const;
    expect(reminderChoiceFrom(reminderPayload(exact, timed), timed)).toEqual(exact);
    expect(reminderChoiceFrom({ reminderAt: null }, timed)).toEqual({ kind: "none" });
  });

  it("проверяет значения и делит интервал на единицы", () => {
    expect(reminderProblem({ kind: "before", minutes: -1 })).toBe("minutes");
    expect(reminderProblem({ kind: "before", minutes: 20000 })).toBe("minutes");
    expect(reminderProblem({ kind: "before", minutes: 10 })).toBeNull();
    expect(reminderProblem({ kind: "exact", date: "", time: "10:00" })).toBe("time");
    expect(splitMinutes(120)).toEqual({ amount: 2, unit: "hours" });
    expect(splitMinutes(2880)).toEqual({ amount: 2, unit: "days" });
    expect(splitMinutes(45)).toEqual({ amount: 45, unit: "minutes" });
  });
});

describe("перенос события с напоминанием", () => {
  const hhmmOf = (iso?: string) => { const d = new Date(iso as string); return `${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const base = { start_day: "2026-12-10", start_time: "14:30", repeat: "none" };

  it("без напоминания ничего не меняет", () => {
    expect(shiftReminder({ ...base, reminder_at: null }, 2)).toBeUndefined();
  });

  it("пересчитывает по сдвигу от нового начала", () => {
    const at = new Date("2026-12-10T14:00:00").toISOString();
    expect(hhmmOf(shiftReminder({ ...base, reminder_at: at, reminder_offset_minutes: 30 }, 2))).toBe("12-12 14:00");
    expect(hhmmOf(shiftReminder({ ...base, reminder_at: at, reminder_offset_minutes: 30 }, 0, "16:00"))).toBe("12-10 15:30");
  });

  it("точное время и повторы просто сдвигаются вместе с событием", () => {
    const at = new Date("2026-12-09T20:00:00").toISOString();
    expect(hhmmOf(shiftReminder({ ...base, reminder_at: at, reminder_offset_minutes: null }, 1))).toBe("12-10 20:00");
    expect(hhmmOf(shiftReminder({ ...base, repeat: "weekly", reminder_at: at, reminder_offset_minutes: 60 }, 1))).toBe("12-10 20:00");
  });
});
