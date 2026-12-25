import { describe, expect, it } from "vitest";
import { childPosition, itemsInsideFrame, resizeTable, shapeGeometry, tableCellAt, anchorPoint, boxFrom, cleanData, fitView, hitItem, itemBox, itemsInRect, moveData, pickItem, resolveArrows, stepFont, thinPoints, toWorld, unionBox, zoomAt, type BoardItem } from "@/utils/board";

const make = (kind: BoardItem["kind"], raw: Record<string, unknown>): BoardItem => ({ id: String(Math.random()), kind, data: cleanData(kind, raw), created_by: "u", created_at: "2026-12-20T10:00:00Z" });

describe("холст: данные объектов", () => {
  it("мусор превращается в допустимый объект", () => {
    const d = cleanData("sticky", { x: "5", w: 99999, c: "nope", text: "а".repeat(900), fs: 3 });
    expect(d.x).toBe(0);
    expect(d.w).toBe(4000);
    expect(d.c).toBe("yellow");
    expect(d.text).toHaveLength(500);
    expect(d.fs).toBe(12);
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

const withId = (id: string, item: BoardItem): BoardItem => ({ ...item, id });

describe("холст: стрелки между блоками", () => {
  it("конец стрелки упирается в границу прямоугольника, а не в центр", () => {
    const rect = make("rect", { x: 0, y: 0, w: 100, h: 100 });
    const p = anchorPoint(rect, { x: 300, y: 50 });
    expect(p.y).toBeCloseTo(50, 0);
    expect(p.x).toBeGreaterThan(100);
    expect(p.x).toBeLessThan(110);
  });
  it("на овале конец лежит на овале по диагонали", () => {
    const oval = make("ellipse", { x: 0, y: 0, w: 200, h: 100 });
    const p = anchorPoint(oval, { x: 400, y: 300 });
    const k = ((p.x - 100) / 100) ** 2 + ((p.y - 50) / 50) ** 2;
    expect(k).toBeGreaterThan(1);
    expect(k).toBeLessThan(1.35);
  });
  it("цель внутри объекта не вытягивает конец за пределы цели", () => {
    const rect = make("rect", { x: 0, y: 0, w: 100, h: 100 });
    expect(anchorPoint(rect, { x: 50, y: 50 })).toEqual({ x: 50, y: 50 });
  });
  it("привязанная стрелка идёт за объектами", () => {
    const a = withId("a", make("sticky", { x: 0, y: 0, w: 100, h: 100 }));
    const b = withId("b", make("rect", { x: 400, y: 0, w: 100, h: 100 }));
    const arrow = withId("r", make("arrow", { a: "a", b: "b", x: 9, y: 9, x2: 9, y2: 9 }));
    const [, , resolved] = resolveArrows([a, b, arrow]);
    expect(resolved.data.x).toBeGreaterThan(100);
    expect(resolved.data.x2).toBeLessThan(400);
    // сдвинули второй блок вниз: конец стрелки уехал вместе с ним
    const moved = withId("b", make("rect", { x: 400, y: 300, w: 100, h: 100 }));
    const [, , again] = resolveArrows([a, moved, arrow]);
    expect(again.data.y2).toBeGreaterThan(resolved.data.y2);
  });
  it("если объект удалён, конец остаётся свободным там, где был записан", () => {
    const a = withId("a", make("sticky", { x: 0, y: 0 }));
    const arrow = withId("r", make("arrow", { a: "a", b: "gone", x: 5, y: 5, x2: 300, y2: 40 }));
    const [, resolved] = resolveArrows([a, arrow]);
    expect([resolved.data.x2, resolved.data.y2]).toEqual([300, 40]);
  });
  it("стрелки без привязок возвращаются как есть", () => {
    const list = [make("arrow", { x: 0, y: 0, x2: 10, y2: 10 })];
    expect(resolveArrows(list)).toBe(list);
  });
});

describe("холст: рамка выделения и шрифт", () => {
  it("рамка выбирает всё, чего касается", () => {
    const items = [withId("a", make("rect", { x: 0, y: 0, w: 100, h: 100 })), withId("b", make("rect", { x: 500, y: 500, w: 100, h: 100 })), withId("c", make("pen", { pts: [90, 90, 160, 160], sw: 4 }))];
    expect(itemsInRect(items, boxFrom({ x: 80, y: 80 }, { x: 200, y: 200 }))).toEqual(["a", "c"]);
    expect(itemsInRect(items, boxFrom({ x: 1000, y: 1000 }, { x: 1100, y: 1100 }))).toEqual([]);
  });
  it("общий прямоугольник", () => {
    expect(unionBox([{ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 30, w: 10, h: 10 }])).toEqual({ x: 0, y: 0, w: 30, h: 40 });
    expect(unionBox([])).toBeNull();
  });
  it("размер шрифта идёт по ступеням и упирается в границы", () => {
    expect(stepFont(22, 1)).toBe(24);
    expect(stepFont(22, -1)).toBe(20);
    expect(stepFont(12, -1)).toBe(12);
    expect(stepFont(100, 1)).toBe(100);
  });
  it("у стрелки можно хранить, к чему она привязана", () => {
    const d = cleanData("arrow", { a: "x1", b: 5 });
    expect(d.a).toBe("x1");
    expect(d.b).toBe("");
  });
});

describe("холст: фигуры, таблица, рамка, ветки", () => {
  it("фигуры имеют многоугольник или путь нужного размера", () => {
    const box = { x: 0, y: 0, w: 100, h: 100 };
    expect(shapeGeometry("triangle", box)).toEqual({ kind: "poly", points: "50,0 100,100 0,100" });
    expect(shapeGeometry("star", box)).toMatchObject({ kind: "poly" });
    expect(shapeGeometry("heart", box)).toMatchObject({ kind: "path" });
    expect(shapeGeometry("circle", box)).toEqual({ kind: "ellipse" });
    expect(shapeGeometry("round", box)).toMatchObject({ kind: "rect" });
    expect(shapeGeometry("???", box)).toMatchObject({ kind: "rect" });
  });
  it("у таблицы размеры и ячейки приводятся в порядок", () => {
    const d = cleanData("table", { rows: 99, cols: 0, cells: ["a", 5, "b"] });
    expect(d.rows).toBe(20);
    expect(d.cols).toBe(1);
    expect(d.cells).toHaveLength(20);
    expect(d.cells.slice(0, 3)).toEqual(["a", "", "b"]);
    expect(cleanData("rect", {}).cells).toEqual([]);
  });
  it("ячейка под точкой", () => {
    const d = cleanData("table", { x: 0, y: 0, w: 300, h: 120, rows: 2, cols: 3 });
    expect(tableCellAt(d, 10, 10)).toBe(0);
    expect(tableCellAt(d, 250, 10)).toBe(2);
    expect(tableCellAt(d, 150, 100)).toBe(4);
    expect(tableCellAt(d, 500, 10)).toBe(-1);
  });
  it("строки и столбцы добавляются и убираются, тексты сохраняются, размер ячейки прежний", () => {
    let d = cleanData("table", { x: 0, y: 0, w: 300, h: 100, rows: 2, cols: 3, cells: ["a", "b", "c", "d", "e", "f"] });
    d = resizeTable(d, "row", 1);
    expect(d.rows).toBe(3);
    expect(d.h).toBe(150);
    expect(d.cells).toEqual(["a", "b", "c", "d", "e", "f", "", "", ""]);
    d = resizeTable(d, "col", -1);
    expect(d.cols).toBe(2);
    expect(d.w).toBe(200);
    expect(d.cells).toEqual(["a", "b", "d", "e", "", ""]);
    expect(resizeTable(cleanData("table", { rows: 1, cols: 1 }), "row", -1).rows).toBe(1);
  });
  it("рамка выбирается за заголовок и край, а не внутри", () => {
    const frame = make("frame", { x: 0, y: 100, w: 400, h: 300 });
    expect(hitItem(frame, 50, 80, 0)).toBe(true);
    expect(hitItem(frame, 200, 100, 0)).toBe(true);
    expect(hitItem(frame, 200, 250, 0)).toBe(false);
    expect(itemBox(frame).y).toBe(64);
  });
  it("новая ветка встаёт справа и ниже уже существующих", () => {
    const parent = { x: 0, y: 0, w: 200, h: 80 };
    expect(childPosition(parent, 0)).toEqual({ x: 310, y: 0 });
    expect(childPosition(parent, 2)).toEqual({ x: 310, y: 208 });
  });
  it("с рамкой едут только объекты целиком внутри неё", () => {
    const frame = withId("f", make("frame", { x: 0, y: 0, w: 400, h: 300 }));
    const inside = withId("a", make("sticky", { x: 20, y: 20, w: 100, h: 100 }));
    const half = withId("b", make("sticky", { x: 350, y: 20, w: 100, h: 100 }));
    expect(itemsInsideFrame(frame, [frame, inside, half])).toEqual(["a"]);
  });
});

