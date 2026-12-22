import { describe, expect, it } from "vitest";
import { reorderTiles, type TileId } from "@/lib/weekly-layout-store";

const order: TileId[] = ["habits", "todos", "gratitude", "moods"];

describe("перетаскивание плиток итога недели", () => {
  it("переставляет плитку на место другой", () => {
    expect(reorderTiles(order, order, "moods", "habits")).toEqual(["moods", "habits", "todos", "gratitude"]);
    expect(reorderTiles(order, order, "habits", "gratitude")).toEqual(["todos", "gratitude", "habits", "moods"]);
  });

  it("не трогает скрытые плитки", () => {
    const visible: TileId[] = ["habits", "gratitude", "moods"]; // «дела» выключены
    expect(reorderTiles(order, visible, "moods", "habits")).toEqual(["moods", "todos", "habits", "gratitude"]);
  });

  it("ничего не меняет, если плитка осталась на месте", () => {
    expect(reorderTiles(order, order, "todos", "todos")).toBe(order);
  });
});
