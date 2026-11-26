import { describe, expect, it } from "vitest";
import { MOODS, MOOD_GROUPS, defaultMood, moodsOfGroup } from "@/lib/moods";

describe("каталог настроений", () => {
  it("у каждого настроения есть свой эмодзи, повторов нет", () => {
    const emojis = MOODS.map((m) => m.emoji);
    expect(emojis.every((e) => e.trim().length > 0)).toBe(true);
    expect(new Set(emojis).size).toBe(emojis.length);
  });
  it("идентификаторы и названия не повторяются", () => {
    expect(new Set(MOODS.map((m) => m.id)).size).toBe(MOODS.length);
    expect(new Set(MOODS.map((m) => m.label)).size).toBe(MOODS.length);
  });
  it("в каждой группе есть настроения, а выбор по умолчанию лежит в своей группе", () => {
    for (const group of MOOD_GROUPS) {
      expect(moodsOfGroup(group.id).length).toBeGreaterThan(5);
      expect(defaultMood(group.id).group).toBe(group.id);
    }
  });
});
