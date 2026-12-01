import { describe, expect, it } from "vitest";
import { MOODS, MOOD_WHEEL, wheelCategoryOf } from "@/lib/moods";
import { WHEEL, baseAngle, polar, variantAngles } from "@/utils/mood-wheel";

describe("круг эмоций: состав", () => {
  it("каждая эмоция входит ровно в одну категорию и все они существуют", () => {
    const all = MOOD_WHEEL.flatMap((c) => c.moods);
    expect(all.length).toBe(MOODS.length);
    expect(new Set(all).size).toBe(all.length);
    for (const m of MOODS) expect(wheelCategoryOf(m.id), m.id).toBeDefined();
    for (const id of all) expect(MOODS.some((m) => m.id === id), id).toBe(true);
  });
  it("лицо категории входит в её оттенки", () => {
    for (const c of MOOD_WHEEL) expect(c.moods).toContain(c.face);
  });
});

describe("круг эмоций: геометрия", () => {
  it("категории стоят по кругу, первая сверху", () => {
    expect(baseAngle(0, 7)).toBe(0);
    expect(baseAngle(7, 7)).toBe(360);
    const top = polar(0, 30), right = polar(90, 30);
    expect(top.x).toBeCloseTo(50); expect(top.y).toBeCloseTo(20);
    expect(right.x).toBeCloseTo(80); expect(right.y).toBeCloseTo(50);
  });
  it("оттенки идут веером вокруг категории и не шире допустимого", () => {
    expect(variantAngles(0, 1)).toEqual([0]);
    expect(variantAngles(0, 3)).toEqual([-WHEEL.maxStep, 0, WHEEL.maxStep]);
    const ten = variantAngles(100, 10);
    expect(ten[9] - ten[0]).toBeLessThanOrEqual(WHEEL.maxSpan + 1e-9);
    expect((ten[0] + ten[9]) / 2).toBeCloseTo(100);
  });
  it("соседние оттенки не слипаются: расстояние больше их размера", () => {
    for (const c of MOOD_WHEEL) {
      const pts = variantAngles(0, c.moods.length).map((a) => polar(a, WHEEL.variantRadius));
      for (let i = 1; i < pts.length; i++) expect(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)).toBeGreaterThan(WHEEL.variantSize * 0.98);
    }
  });
});
