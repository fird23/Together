import { describe, expect, it } from "vitest";
import { BACKGROUNDS, MAX_STICKERS, MAX_TEXT, blankCard, cleanDesign, isCardEmpty, stickerAt, wrapLines } from "@/utils/postcard";

describe("открытка", () => {
  it("мусор превращается в пустую допустимую открытку", () => {
    for (const bad of [null, undefined, 5, "x", [], {}]) expect(cleanDesign(bad)).toEqual(blankCard());
  });

  it("лишнее отбрасывается, а числа зажимаются в границы", () => {
    const d = cleanDesign({
      bg: "nope", pattern: "stars", frame: "wat", font: "hand", color: "#FFAA00", text: "а".repeat(MAX_TEXT + 50),
      stickers: [{ k: "heart", x: 5, y: -2, s: 99, r: 400, c: "red" }, { k: "dragon", x: 0.5, y: 0.5, s: 1, r: 0, c: "#ffffff" }],
    });
    expect(d.bg).toBe(BACKGROUNDS[0].id);
    expect(d.pattern).toBe("stars");
    expect(d.frame).toBe(blankCard().frame);
    expect(d.color).toBe("#ffaa00");
    expect(d.text).toHaveLength(MAX_TEXT);
    expect(d.stickers).toEqual([{ k: "heart", x: 1, y: 0, s: 4, r: 180, c: "#e8647c" }]);
  });

  it("наклеек не больше предела", () => {
    const many = Array.from({ length: MAX_STICKERS + 10 }, () => ({ k: "star", x: 0.5, y: 0.5, s: 1, r: 0, c: "#ffffff" }));
    expect(cleanDesign({ stickers: many }).stickers).toHaveLength(MAX_STICKERS);
  });

  it("пустая открытка не отправляется, а с текстом или наклейкой отправляется", () => {
    expect(isCardEmpty(blankCard())).toBe(true);
    expect(isCardEmpty({ ...blankCard(), text: "  \n " })).toBe(true);
    expect(isCardEmpty({ ...blankCard(), text: "люблю" })).toBe(false);
    expect(isCardEmpty({ ...blankCard(), stickers: [{ k: "heart", x: 0.5, y: 0.5, s: 1, r: 0, c: "#ffffff" }] })).toBe(false);
  });

  it("переносит слова по ширине и сохраняет абзацы", () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapLines("раз два три четыре", 90, measure)).toEqual(["раз два", "три", "четыре"]);
    expect(wrapLines("a\n\nb", 100, measure)).toEqual(["a", "", "b"]);
  });

  it("слишком длинное слово переносится по буквам", () => {
    expect(wrapLines("абвгдеёжзи", 50, (s) => s.length * 10)).toEqual(["абвгд", "еёжзи"]);
  });

  it("выбирает верхнюю наклейку под пальцем", () => {
    const at = (x: number) => ({ k: "heart" as const, x, y: 0.5, s: 1, r: 0, c: "#ffffff" });
    const list = [at(0.5), at(0.52)];
    expect(stickerAt(list, 0.51, 0.5)).toBe(1);
    expect(stickerAt(list, 0.05, 0.05)).toBe(-1);
  });
});
