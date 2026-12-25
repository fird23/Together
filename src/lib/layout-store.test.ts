import { describe, expect, it } from "vitest";
import { BLOCK_IDS, sanitize } from "@/lib/layout-store";

describe("настройка блоков главной", () => {
  it("пустое значение даёт порядок по умолчанию: верхние блоки первыми", () => {
    const layout = sanitize(null);
    expect(layout.order.slice(0, 3)).toEqual(["hero", "calendar", "mood"]);
    expect(layout.order).toHaveLength(BLOCK_IDS.length);
    expect(layout.collapsed).toEqual([]);
    expect(layout.hidden).toEqual([]);
  });
  it("старые сохранённые настройки без верхних блоков: те встают вверх, а не вниз", () => {
    const old = { order: ["wishlist", "habits", "todos"], collapsed: ["todos"] };
    const layout = sanitize(old);
    expect(layout.order.slice(0, 3)).toEqual(["hero", "calendar", "mood"]);
    expect(layout.order.slice(3, 6)).toEqual(["wishlist", "habits", "todos"]);
    expect(layout.order[layout.order.length - 1]).toBe("weekly"); // новые обычные блоки внизу
    expect(layout.collapsed).toEqual(["todos"]);
  });
  it("сохранённый порядок верхних блоков уважается", () => {
    const layout = sanitize({ order: ["mood", "habits", "hero", "calendar"], hidden: ["calendar"] });
    expect(layout.order.slice(0, 4)).toEqual(["mood", "habits", "hero", "calendar"]);
    expect(layout.hidden).toEqual(["calendar"]);
  });
  it("мусор отбрасывается, повторы убираются", () => {
    const layout = sanitize({ order: ["habits", "habits", "нет-такого", 5], collapsed: ["habits", "habits", "x"], hidden: "не массив" });
    expect(layout.order.filter((id) => id === "habits")).toHaveLength(1);
    expect(layout.order).toHaveLength(BLOCK_IDS.length);
    expect(layout.collapsed).toEqual(["habits"]);
    expect(layout.hidden).toEqual([]);
  });
  it("порядок блоков по умолчанию: дела выше вишлиста, активность после привычек, альбом после разговоров, копилка после благодарности", () => {
    const order = sanitize(null).order as string[];
    const at = (id: string) => order.indexOf(id);
    expect(at("todos")).toBeLessThan(at("wishlist"));
    expect(at("activity")).toBe(at("habits") + 1);
    expect(at("album")).toBe(at("talk") + 1);
    expect(at("savings")).toBe(at("gratitude") + 1);
  });
});
