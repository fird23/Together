import { describe, expect, it } from "vitest";
import { MOODS, MOOD_WHEEL, moodOf, wheelCategoryOf } from "@/lib/moods";
import { CENTER, RING, VIEW, baseAngle, baseRange, centroid, pop, sectorPath, subRange, subWidth, wheelDragStep } from "@/utils/mood-wheel";

describe("круг эмоций: состав", () => {
  it("все эмоции круга существуют и не повторяются", () => {
    const all = MOOD_WHEEL.flatMap((c) => c.moods);
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(MOODS.some((m) => m.id === id), id).toBe(true);
    for (const c of MOOD_WHEEL) expect(moodOf(c.face), c.face).toBeDefined();
  });
  it("восемь базовых эмоций, у каждой от 3 до 6 оттенков", () => {
    expect(MOOD_WHEEL).toHaveLength(8);
    for (const c of MOOD_WHEEL) { expect(c.moods.length).toBeGreaterThanOrEqual(3); expect(c.moods.length).toBeLessThanOrEqual(6); }
  });
  it("находит категорию по эмоции", () => {
    expect(wheelCategoryOf("tender")?.id).toBe("love");
    expect(wheelCategoryOf("joyful")).toBeUndefined(); // старая отметка вне круга
  });
});

describe("круг эмоций: геометрия", () => {
  it("базовые эмоции идут по кругу, первая сверху, секторы не пересекаются", () => {
    expect(baseAngle(0, 8)).toBe(0);
    expect(baseAngle(2, 8)).toBe(90);
    for (let i = 1; i < 8; i++) expect(baseRange(i, 8)[0]).toBeGreaterThan(baseRange(i - 1, 8)[1]);
  });
  it("оттенки раскладываются веером вокруг своей базовой эмоции", () => {
    for (const c of MOOD_WHEEL) {
      const first = subRange(90, 0, c.moods.length), last = subRange(90, c.moods.length - 1, c.moods.length);
      expect((first[0] + last[1]) / 2).toBeCloseTo(90);
      expect(last[1] - first[0]).toBeLessThanOrEqual(170 + 1e-9);
    }
  });
  it("сектор оттенка не уже 18 градусов, значит палец попадает (≥ 55 единиц дуги)", () => {
    for (const c of MOOD_WHEEL) expect((subWidth(c.moods.length) * Math.PI / 180) * (RING.subIn + RING.subOut) / 2).toBeGreaterThan(55);
  });
  it("контур сектора корректен, а значок стоит внутри квадрата", () => {
    expect(sectorPath(0, 45, 70, 130)).toMatch(/^M[\d.]+ [\d.]+A130 130 0 0 1 /);
    const top = centroid(-1, 1, RING.baseIn, RING.baseOut);
    expect(top.x).toBeCloseTo(50, 0);
    expect(top.y).toBeLessThan(50);
    expect(VIEW).toBe(CENTER * 2);
  });
  it("выступающий сектор сдвигается наружу вдоль своего луча", () => {
    expect(pop(0, 6)).toEqual({ x: 0, y: -6 });
    expect(pop(90, 6).x).toBeCloseTo(6);
  });
});

describe("жест по кругу эмоций", () => {
  it("над другой категорией раскрывается она, а подсветка оттенка пропадает", () => {
    expect(wheelDragStep("joy", { cat: "sad" })).toEqual({ open: "sad", preview: null, over: null, moved: false });
  });
  it("над оттенком он подсвечивается и будет выбран при отпускании", () => {
    expect(wheelDragStep("joy", { mood: "happy", cat: null })).toEqual({ open: "joy", preview: "happy", over: "happy", moved: true });
  });
  it("над пустым местом категория остаётся, выбор снимается", () => {
    expect(wheelDragStep("joy", null)).toEqual({ open: "joy", preview: null, over: null, moved: false });
    expect(wheelDragStep(null, {})).toEqual({ open: null, preview: null, over: null, moved: false });
  });
  it("палец можно вести от категории к категории и затем к оттенку", () => {
    let open: string | null = "joy";
    for (const cat of ["calm", "sad", "anger"]) open = wheelDragStep(open, { cat }).open;
    expect(open).toBe("anger");
    expect(wheelDragStep(open, { mood: "irritated" }).over).toBe("irritated");
  });
});

