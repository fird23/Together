import { describe, expect, it } from "vitest";
import { copyForTarget, copyToSlot, pasteInput } from "@/utils/calendar-copy";
import type { CalendarEvent } from "@/types";

const ev = (over: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: "e1", couple_id: "c1", created_by: null, title: "Ужин", note: "в 19:00", color: "rose",
  start_day: "2026-11-20", end_day: "2026-11-20", repeat: "none", ...over,
});
const timed = (over: Partial<CalendarEvent> = {}) => ev({ start_time: "19:00", end_time: "20:30", ...over });

describe("быстрые копии", () => {
  it("на завтра, через неделю и через месяц сохраняют время и заметку", () => {
    expect(copyForTarget(timed(), "tomorrow")).toMatchObject({ start: "2026-11-21", end: "2026-11-21", startTime: "19:00", endTime: "20:30", title: "Ужин", note: "в 19:00" });
    expect(copyForTarget(timed(), "week").start).toBe("2026-11-27");
    expect(copyForTarget(timed(), "month").start).toBe("2026-12-20");
  });
  it("через месяц: 31-е в коротком месяце попадает на последний день", () => {
    expect(copyForTarget(ev({ start_day: "2026-01-31", end_day: "2026-01-31" }), "month").start).toBe("2026-02-28");
  });
  it("многодневное событие сохраняет длину", () => {
    const input = copyForTarget(ev({ start_day: "2026-11-10", end_day: "2026-11-12" }), "week");
    expect(input.start).toBe("2026-11-17");
    expect(input.end).toBe("2026-11-19");
  });
  it("событие на весь день остаётся без времени", () => {
    const input = copyForTarget(ev(), "tomorrow");
    expect(input.startTime).toBeUndefined();
    expect(input.endTime).toBeUndefined();
  });
  it("копия повторяющегося события — одиночная, берёт даты повторения", () => {
    const occurrence = timed({ repeat: "weekly", start_day: "2026-12-04", end_day: "2026-12-04", series_start: "2026-11-20", series_end: "2026-11-20" });
    const input = copyForTarget(occurrence, "tomorrow");
    expect(input.repeat).toBe("none");
    expect(input.start).toBe("2026-12-05");
  });
});

describe("вставка", () => {
  it("в выбранный день и час с прежней длительностью", () => {
    expect(pasteInput(timed(), "2026-11-25", 9 * 60)).toMatchObject({ start: "2026-11-25", startTime: "09:00", endTime: "10:30" });
  });
  it("час прижимается к сетке 15 минут и не выходит за сутки", () => {
    expect(pasteInput(timed(), "2026-11-25", 9 * 60 + 7).startTime).toBe("09:00");
    expect(pasteInput(timed(), "2026-11-25", 23 * 60 + 30).endTime).toBe("23:59");
    expect(pasteInput(timed(), "2026-11-25", 23 * 60 + 30).startTime).toBe("22:30"); // 90 минут до конца суток
  });
  it("без часа остаётся своё время; весь день времени не получает", () => {
    expect(pasteInput(timed(), "2026-11-25")).toMatchObject({ startTime: "19:00", endTime: "20:30" });
    expect(pasteInput(ev(), "2026-11-25", 600).startTime).toBeUndefined();
  });
});

describe("копия перетаскиванием", () => {
  it("ставит на новое место с новым временем, один день", () => {
    expect(copyToSlot(timed(), "2026-11-22", 600, 660)).toMatchObject({ start: "2026-11-22", end: "2026-11-22", startTime: "10:00", endTime: "11:00", repeat: "none" });
  });
});
