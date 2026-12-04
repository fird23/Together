import { describe, expect, it } from "vitest";
import { monthGrid, shiftMonth } from "@/utils/date-grid";

describe("сетка месяца", () => {
  it("состоит из 42 дней и начинается с понедельника", () => {
    const g = monthGrid(2026, 11); // декабрь 2026: 1 декабря вторник
    expect(g).toHaveLength(42);
    expect(g[0]).toEqual({ iso: "2026-11-30", day: 30, inMonth: false });
    expect(g[1]).toEqual({ iso: "2026-12-01", day: 1, inMonth: true });
    expect(new Date(`${g[0].iso}T00:00:00Z`).getUTCDay()).toBe(1);
  });
  it("месяц, начинающийся с понедельника, не сдвигается", () => {
    const g = monthGrid(2026, 5); // июнь 2026: 1 июня понедельник
    expect(g[0].iso).toBe("2026-06-01");
    expect(g.filter((d) => d.inMonth)).toHaveLength(30);
  });
  it("февраль високосного года содержит 29 дней", () => {
    expect(monthGrid(2028, 1).filter((d) => d.inMonth)).toHaveLength(29);
  });
  it("сдвиг месяца переходит через границу года", () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
    expect(shiftMonth(2026, 5, 0)).toEqual({ year: 2026, month: 5 });
  });
});
