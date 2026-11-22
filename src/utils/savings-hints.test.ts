import { describe, expect, it } from "vitest";
import { goalHints, type HintInput } from "@/utils/savings-hints";

const base: HintInput = { price: 10000, saved: 6500, deadline: null, planAmount: null, planPeriod: null, contributions: [], today: "2026-11-20" };
const clean = (lines: string[]) => lines.map((l) => l.replace(/[\u00A0\u202F]/g, " "));

describe("подсказки по цели", () => {
  it("достигнутая цель", () => {
    expect(goalHints({ ...base, saved: 10000 })).toEqual(["Цель достигнута."]);
  });
  it("без срока, плана и взносов подсказок нет", () => {
    expect(goalHints({ ...base })).toEqual([]);
  });
  it("срок: сколько откладывать в неделю", () => {
    expect(clean(goalHints({ ...base, deadline: "2026-12-18" }))).toEqual(["Чтобы успеть к 18 декабря 2026 г., нужно откладывать по 875 ₽ в неделю."]);
  });
  it("срок уже прошёл", () => {
    expect(clean(goalHints({ ...base, deadline: "2026-11-01" }))[0]).toContain("прошёл, осталось накопить 3 500 ₽");
  });
  it("план в неделю: дата достижения, и пометка, если это позже срока", () => {
    const lines = clean(goalHints({ ...base, planAmount: 500, planPeriod: "week", deadline: "2026-12-01" }));
    expect(lines.some((l) => l.includes("По плану (500 ₽ в неделю) накопите к"))).toBe(true);
    expect(lines.some((l) => l.endsWith("Это позже срока."))).toBe(true);
  });
  it("без плана берётся темп за последние 4 недели", () => {
    const lines = clean(goalHints({ ...base, contributions: [{ amount: 2800, day: "2026-11-10" }] }));
    expect(lines[0]).toContain("При вашем темпе (около 700 ₽ в неделю) накопите к");
  });
});
