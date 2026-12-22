import { describe, expect, it } from "vitest";
import { isValidPin, shouldLock, waitSeconds } from "@/lib/app-lock";

describe("блокировка кодом: правила", () => {
  it("код это 4–6 цифр", () => {
    for (const ok of ["1234", "12345", "123456", "0000"]) expect(isValidPin(ok)).toBe(true);
    for (const bad of ["", "123", "1234567", "12a4", "12 34", "١٢٣٤"]) expect(isValidPin(bad)).toBe(false);
  });
  it("просит код сразу или через заданное время после ухода из приложения", () => {
    const now = 1_000_000_000;
    expect(shouldLock(null, now, 0)).toBe(false);
    expect(shouldLock(now - 1, now, 0)).toBe(true);
    expect(shouldLock(now - 30_000, now, 1)).toBe(false);
    expect(shouldLock(now - 60_000, now, 1)).toBe(true);
    expect(shouldLock(now - 4 * 60_000, now, 5)).toBe(false);
    expect(shouldLock(now - 15 * 60_000, now, 15)).toBe(true);
  });
  it("пауза после неверных кодов растёт", () => {
    expect([0, 3, 4].map(waitSeconds)).toEqual([0, 0, 0]);
    expect(waitSeconds(5)).toBe(30);
    expect(waitSeconds(7)).toBe(30);
    expect(waitSeconds(8)).toBe(300);
    expect(waitSeconds(10)).toBe(900);
    expect(waitSeconds(50)).toBe(900);
  });
});
