import { describe, expect, it } from "vitest";
import { clampOffset, minScale, normalizeView, rotateQuarter, scaleOf, START_VIEW, toRad, zoomAbout } from "@/lib/image-crop";

const img = { w: 400, h: 200 };
const frame = { w: 100, h: 100 };

describe("обрезка фото", () => {
  it("минимальный масштаб закрывает рамку без пустых краёв", () => {
    expect(minScale(img, frame, 0)).toBeCloseTo(0.5);
    expect(minScale({ w: 100, h: 100 }, frame, toRad(45))).toBeCloseTo(Math.SQRT2);
    expect(minScale(img, frame, toRad(90))).toBeCloseTo(0.5);
  });

  it("не даёт фото уехать от рамки", () => {
    const s = 0.5; // фото 200×100: по ширине есть запас по 50, по высоте нет
    expect(clampOffset({ x: 500, y: 40 }, s, img, frame, 0)).toEqual({ x: 50, y: 0 });
    expect(clampOffset({ x: -20, y: 0 }, s, img, frame, 0)).toEqual({ x: -20, y: 0 });
    const turned = clampOffset({ x: 40, y: 500 }, s, img, frame, toRad(90));
    expect(turned.x).toBeCloseTo(0);
    expect(turned.y).toBeCloseTo(50);
  });

  it("при увеличении точка под пальцем остаётся на месте", () => {
    const start = { ...START_VIEW, ox: 20, oy: 0 };
    const about = { x: 30, y: 10 };
    const sBefore = scaleOf(start, img, frame);
    // точка фото под пальцем до увеличения (в координатах фото)
    const px = (about.x - start.ox) / sBefore, py = (about.y - start.oy) / sBefore;
    const next = zoomAbout(start, 2, about, img, frame);
    const sAfter = scaleOf(next, img, frame);
    // после увеличения та же точка фото должна быть там же (если сдвиг не упёрся в границы)
    expect(about.x - px * sAfter).toBeCloseTo(next.ox, 5);
    expect(about.y - py * sAfter).toBeCloseTo(next.oy, 5);
  });

  it("масштаб ограничен, поворот на 90° держит фото в рамке", () => {
    expect(normalizeView({ ...START_VIEW, zoom: 99 }, img, frame).zoom).toBe(6);
    expect(normalizeView({ ...START_VIEW, zoom: 0.2 }, img, frame).zoom).toBe(1);
    const turned = rotateQuarter({ ...START_VIEW, ox: 30 }, 1, img, frame);
    expect(turned.quarter).toBe(1);
    expect(rotateQuarter(turned, -1, img, frame).quarter).toBe(0);
    expect(rotateQuarter({ ...START_VIEW, quarter: 0 }, -1, img, frame).quarter).toBe(3);
  });
});
