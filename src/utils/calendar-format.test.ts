import { describe, expect, it } from "vitest";
import { formatMonthTitle, formatWeekTitle, mondayOf, rangeLabel, shortDate } from "@/utils/calendar-format";

describe("форматирование дат календаря", () => {
  it("понедельник недели", () => {
    expect(mondayOf("2026-11-18")).toBe("2026-11-16");
    expect(mondayOf("2026-11-22")).toBe("2026-11-16");
    expect(mondayOf("2026-11-16")).toBe("2026-11-16");
  });
  it("заголовок недели в одном месяце и на стыке месяцев", () => {
    expect(formatWeekTitle("2026-11-16")).toBe("16 — 22 ноября 2026");
    expect(formatWeekTitle("2026-11-30")).toBe("30 ноября — 6 декабря 2026");
  });
  it("заголовок месяца с большой буквы и без «г.»", () => {
    expect(formatMonthTitle(new Date(2026, 10, 18))).toBe("Ноябрь 2026");
  });
  it("подпись периода", () => {
    expect(rangeLabel("2026-11-18", "2026-11-18")).toBe(shortDate("2026-11-18"));
    expect(rangeLabel("2026-11-18", "2026-11-20")).toContain("—");
  });
});
