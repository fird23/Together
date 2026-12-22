import { describe, expect, it } from "vitest";
import { crossedMilestones, finishDate, formatMoney, goalProgress, parseMoney, planPerWeek, requiredPerWeek, weeklyPace, weeksLeft } from "@/utils/savings";

const TODAY = "2026-11-20";
const nbsp = (s: string) => s.replace(/[\u00A0\u202F]/g, " ");

describe("formatMoney", () => {
  it("целые суммы без копеек, с пробелами и знаком рубля", () => {
    expect(nbsp(formatMoney(11500))).toBe("11 500 ₽");
    expect(nbsp(formatMoney(0))).toBe("0 ₽");
  });
  it("копейки показываются, если они есть", () => {
    expect(nbsp(formatMoney(11499.9))).toBe("11 499,90 ₽");
  });
});

describe("parseMoney", () => {
  it.each([["11500", 11500], ["11 500", 11500], ["11 500 ₽", 11500], ["11500,5", 11500.5], ["11500.50", 11500.5], ["11.500", 11500], ["11.500,25", 11500.25], ["  300 р.", 300]])("%s → %s", (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });
  it.each([[""], ["abc"], ["12,345"], ["-5"], ["1e3"], ["12.3.4"]])("«%s» — не сумма", (input) => {
    expect(parseMoney(input)).toBeNull();
  });
});

describe("goalProgress", () => {
  it("остаток и процент", () => {
    expect(goalProgress(10000, 2500)).toEqual({ saved: 2500, left: 7500, percent: 25, done: false });
  });
  it("99 процентов не округляется до 100, пока цель не достигнута", () => {
    expect(goalProgress(10000, 9999)).toMatchObject({ percent: 99, done: false });
    expect(goalProgress(10000, 10000)).toMatchObject({ percent: 100, done: true, left: 0 });
    expect(goalProgress(10000, 12000)).toMatchObject({ percent: 100, done: true, left: 0 });
  });
  it("цена выросла: цель снова не достигнута, остаток пересчитан", () => {
    expect(goalProgress(11500, 11500).done).toBe(true);
    expect(goalProgress(12000, 11500)).toEqual({ saved: 11500, left: 500, percent: 95, done: false });
  });
  it("нулевая цена не даёт деления на ноль", () => {
    expect(goalProgress(0, 0)).toEqual({ saved: 0, left: 0, percent: 0, done: false });
  });
});

describe("вехи", () => {
  it("находит пересечённые вехи", () => {
    expect(crossedMilestones(20, 55)).toEqual([25, 50]);
    expect(crossedMilestones(99, 100)).toEqual([100]);
    expect(crossedMilestones(30, 40)).toEqual([]);
    expect(crossedMilestones(50, 50)).toEqual([]);
  });
});

describe("срок и прогноз", () => {
  it("недели до срока", () => {
    expect(weeksLeft("2026-12-04", TODAY)).toBe(2);
    expect(weeksLeft("2026-11-21", TODAY)).toBe(1);
    expect(weeksLeft("2026-11-19", TODAY)).toBeNull();
    expect(weeksLeft(null, TODAY)).toBeNull();
  });
  it("сколько откладывать в неделю", () => {
    expect(requiredPerWeek(3500, "2026-12-18", TODAY)).toBe(875); // 4 недели
    expect(requiredPerWeek(0, "2026-12-18", TODAY)).toBeNull();
    expect(requiredPerWeek(3500, null, TODAY)).toBeNull();
  });
  it("темп за последние 4 недели считается по календарю", () => {
    const rows = [{ amount: 2800, day: "2026-11-10" }, { amount: 1000, day: "2026-09-01" }];
    expect(weeklyPace(rows, TODAY)).toBe(700); // 2800 за 28 дней = 700 в неделю, старый взнос не учитывается
  });
  it("дата достижения цели", () => {
    expect(finishDate(3500, 1000, TODAY)).toBe("2026-12-15"); // 3,5 недели = 25 дней
    expect(finishDate(3500, 0, TODAY)).toBeNull();
    expect(finishDate(0, 1000, TODAY)).toBeNull();
  });
  it("план в месяц переводится в неделю", () => {
    expect(planPerWeek(1000, "week")).toBe(1000);
    expect(planPerWeek(5200, "month")).toBeCloseTo(1200, 5);
    expect(planPerWeek(null, null)).toBe(0);
  });
});
