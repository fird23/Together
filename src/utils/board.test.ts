import { describe, expect, it } from "vitest";
import { cleanData, fitView, hitItem, itemBox, moveData, pickItem, thinPoints, toWorld, zoomAt, type BoardItem } from "@/utils/board";

const make = (kind: BoardItem["kind"], raw: Record<string, unknown>): BoardItem => ({ id: String(Math.random()), kind, data: cleanData(kind, raw), created_by: "u", created_at: "2026-12-20T10:00:00Z" });

describe("холст: данные объектов", () => {
  it("мусор превращается в допустимый объект", () => {
    const d = cleanData("sticky", { x: "5", w: 99999, c: "nope", text: "а".repeat(900), fs: 3 });
    expect(d.x).toBe(0);
    expect(d.w).toBe(4000);
    expect(d.c).toBe("yellow");
    expect(d.text).toHaveLength(500);
    expect(d.fs).toBe(14);
  });
  it("у рисунка лишняя координата отбрасывается, а длина ограничена", () => {
    expect(cleanData("pen", { pts: [1, 2, 3] }).pts).toEqual([1, 2]);
    expect(cleanData("pen", { pts: Array.from({ length: 5000 }, (_, i) => i) }).pts.length).toBeLessThanOrEqual(1200);
  });
});

describe("холст: геометрия", () => {
  it("границы рисунка и стрелки учитывают толщину линии", () => {
    const pen = make("pen", { pts: [10, 10, 110, 60], sw: 10 });
    expect(itemBox(pen)).toEqual({ x: 5, y: 5, w: 110, h: 60 });
    const arrow = make("arrow", { x: 0, y: 0, x2: 100, y2: 50, sw: 4 });
    const b = itemBox(arrow);
    expect(b.x).toBeLessThan(0);
    expect(b.w).toBeGreaterThan(100);
  });
  it("попадание в прямоугольник и овал", () => {
    const rect = make("rect", { x: 100, y: 100, w: 200, h: 100 });
    expect(hitItem(rect, 150, 150, 0)).toBe(true);
    expect(hitItem(rect, 90, 150, 0)).toBe(false);
    expect(hitItem(rect, 95, 150, 10)).toBe(true);
    const oval = make("ellipse", { x: 0, y: 0, w: 200, h: 100 });
    expect(hitItem(oval, 100, 50, 0)).toBe(true);
    expect(hitItem(oval, 5, 5, 0)).toBe(false);
  });
  it("попадание в линию рисунка и в стрелку идёт по линии, а не по рамке", () => {
    const pen = make("pen", { pts: [0, 0, 200, 0], sw: 6 });
    expect(hitItem(pen, 100, 2, 0)).toBe(true);
    expect(hitItem(pen, 100, 40, 0)).toBe(false);
    const arrow = make("arrow", { x: 0, y: 0, x2: 200, y2: 200 });
    expect(hitItem(arrow, 100, 100, 0)).toBe(true);
    expect(hitItem(arrow, 190, 20, 0)).toBe(false);
  });
  it("выбирается верхний объект", () => {
    const a = make("rect", { x: 0, y: 0, w: 100, h: 100 });
    const b = make("sticky", { x: 50, y: 50, w: 100, h: 100 });
    expect(pickItem([a, b], 75, 75, 0)).toBe(b);
    expect(pickItem([a, b], 10, 10, 0)).toBe(a);
    expect(pickItem([a, b], 500, 500, 0)).toBeNull();
  });
  it("сдвиг двигает все точки рисунка и оба конца стрелки", () => {
    expect(moveData("pen", cleanData("pen", { pts: [0, 0, 10, 10] }), 5, -5).pts).toEqual([5, -5, 15, 5]);
    const arrow = moveData("arrow", cleanData("arrow", { x: 0, y: 0, x2: 10, y2: 10 }), 1, 2);
    expect([arrow.x, arrow.y, arrow.x2, arrow.y2]).toEqual([1, 2, 11, 12]);
  });
  it("прореживание оставляет первую и последнюю точки", () => {
    const thin = thinPoints([0, 0, 1, 0, 2, 0, 50, 0, 51, 0, 100, 0], 10);
    expect(thin.slice(0, 2)).toEqual([0, 0]);
    expect(thin.slice(-2)).toEqual([100, 0]);
    expect(thin.length).toBeLessThan(12);
  });
});

describe("холст: вид", () => {
  it("масштаб с центром в точке оставляет эту точку на месте", () => {
    const v = { tx: 40, ty: 20, k: 1 };
    const before = toWorld(v, 300, 200);
    const after = toWorld(zoomAt(v, 300, 200, 2), 300, 200);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });
  it("масштаб не выходит за границы", () => {
    expect(zoomAt({ tx: 0, ty: 0, k: 1 }, 0, 0, 100).k).toBe(3);
    expect(zoomAt({ tx: 0, ty: 0, k: 1 }, 0, 0, 0.0001).k).toBe(0.15);
  });
  it("вид «показать всё» помещает объекты в экран", () => {
    const v = fitView([{ x: 0, y: 0, w: 2000, h: 1000 }], 800, 600);
    expect(v.k).toBeLessThan(1);
    expect(2000 * v.k + v.tx).toBeLessThanOrEqual(800);
    expect(v.tx).toBeGreaterThanOrEqual(0);
  });
  it("пустой холст центрируется", () => {
    expect(fitView([], 800, 600)).toEqual({ tx: 400, ty: 300, k: 1 });
  });
});
