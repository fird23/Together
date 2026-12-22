import { describe, expect, it } from "vitest";
import { weekStartOf, weekdayIndex, weekdayLabels } from "@/utils/calendar-format";
import { monthGrid } from "@/utils/date-grid";

describe("начало недели в календаре", () => {
  // 2026-12-23 это среда
  it("с понедельника и с воскресенья", () => {
    expect(weekStartOf("2026-12-23", false)).toBe("2026-12-21");
    expect(weekStartOf("2026-12-23", true)).toBe("2026-12-20");
    expect(weekStartOf("2026-12-20", true)).toBe("2026-12-20");
    expect(weekStartOf("2026-12-20", false)).toBe("2026-12-14");
  });
  it("номер дня в неделе", () => {
    expect(weekdayIndex("2026-12-21", false)).toBe(0);
    expect(weekdayIndex("2026-12-20", false)).toBe(6);
    expect(weekdayIndex("2026-12-20", true)).toBe(0);
    expect(weekdayIndex("2026-12-26", true)).toBe(6);
  });
  it("подписи начинаются с нужного дня", () => {
    const mon = weekdayLabels(false), sun = weekdayLabels(true);
    expect(sun[0]).toBe(mon[6]);
    expect(sun[1]).toBe(mon[0]);
    expect(new Set(sun).size).toBe(7);
  });
  it("сетка месяца: первая клетка это нужный день недели", () => {
    for (const sundayFirst of [false, true]) {
      const grid = monthGrid(2026, 11, sundayFirst); // декабрь 2026
      expect(new Date(`${grid[0].iso}T12:00:00Z`).getUTCDay()).toBe(sundayFirst ? 0 : 1);
      expect(grid).toHaveLength(42);
      expect(grid.filter((d) => d.inMonth)).toHaveLength(31);
    }
  });
});
