import { describe, expect, it } from "vitest";
import { FILTER_PRESETS, NO_ADJUST, applyAdjust, cssFilter, isNeutral } from "@/lib/image-adjust";

const px = (r: number, g: number, b: number) => new Uint8ClampedArray([r, g, b, 255]);

describe("цветокоррекция", () => {
  it("без изменений картинка остаётся прежней, а строка фильтра «none»", () => {
    const d = px(200, 100, 50); applyAdjust(d, NO_ADJUST);
    expect([...d]).toEqual([200, 100, 50, 255]);
    expect(cssFilter(NO_ADJUST)).toBe("none");
    expect(isNeutral(NO_ADJUST)).toBe(true);
  });

  it("строка CSS перечисляет только изменённые шаги в нужном порядке", () => {
    expect(cssFilter({ ...NO_ADJUST, contrast: 1.2, brightness: 1.1, hue: 20 })).toBe("brightness(1.1) contrast(1.2) hue-rotate(20deg)");
  });

  it("яркость и контраст считаются как в CSS", () => {
    const b = px(100, 100, 100); applyAdjust(b, { ...NO_ADJUST, brightness: 1.5 });
    expect([...b].slice(0, 3)).toEqual([150, 150, 150]);
    const c = px(51, 51, 51); applyAdjust(c, { ...NO_ADJUST, contrast: 2 }); // 0,2*0,2+(-0,5)... = 0
    expect(c[0]).toBe(0);
    const bright = px(200, 200, 200); applyAdjust(bright, { ...NO_ADJUST, brightness: 3 });
    expect(bright[0]).toBe(255);
  });

  it("чёрно-белый фильтр даёт одинаковые каналы с весами яркости", () => {
    const d = px(255, 0, 0); applyAdjust(d, { ...NO_ADJUST, grayscale: 1 });
    expect(d[0]).toBe(d[1]); expect(d[1]).toBe(d[2]);
    expect(d[0]).toBe(Math.round(0.2126 * 255));
  });

  it("насыщенность 0 убирает цвет, поворот оттенка на 0 ничего не меняет", () => {
    const d = px(10, 200, 90); applyAdjust(d, { ...NO_ADJUST, saturate: 0 });
    expect(d[0]).toBe(d[1]); expect(d[1]).toBe(d[2]);
    const h = px(10, 200, 90); applyAdjust(h, { ...NO_ADJUST, hue: 360 });
    expect(Math.abs(h[0] - 10) + Math.abs(h[1] - 200) + Math.abs(h[2] - 90)).toBeLessThanOrEqual(3);
  });

  it("у каждого готового образа есть название и значения в допустимых пределах", () => {
    expect(FILTER_PRESETS[0].id).toBe("original");
    for (const p of FILTER_PRESETS) {
      expect(p.adjust.brightness).toBeGreaterThan(0);
      expect(p.adjust.sepia).toBeGreaterThanOrEqual(0); expect(p.adjust.sepia).toBeLessThanOrEqual(1);
      expect(p.adjust.grayscale).toBeGreaterThanOrEqual(0); expect(p.adjust.grayscale).toBeLessThanOrEqual(1);
    }
  });
});
