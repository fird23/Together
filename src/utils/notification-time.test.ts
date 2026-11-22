import { describe, expect, it } from "vitest";
import { inQuietHours, isPaused, nextLocalHour, pauseLabel, pauseUntil } from "@/utils/notification-time";

describe("тихие часы", () => {
  it("окно внутри суток", () => {
    expect(inQuietHours(13, 13, 15)).toBe(true);
    expect(inQuietHours(15, 13, 15)).toBe(false);
    expect(inQuietHours(12, 13, 15)).toBe(false);
  });
  it("окно через полночь: с 23 до 8", () => {
    expect(inQuietHours(23, 23, 8)).toBe(true);
    expect(inQuietHours(0, 23, 8)).toBe(true);
    expect(inQuietHours(7, 23, 8)).toBe(true);
    expect(inQuietHours(8, 23, 8)).toBe(false);
    expect(inQuietHours(22, 23, 8)).toBe(false);
  });
  it("одинаковые границы: тихих часов нет", () => {
    expect(inQuietHours(5, 8, 8)).toBe(false);
  });
});

describe("пауза", () => {
  // 19 ноября 2026, 21:30 по Амстердаму (UTC+1) = 20:30 UTC
  const evening = new Date("2026-11-19T20:30:00Z");
  it("на час и на сутки", () => {
    expect(pauseUntil("hour", evening, "Europe/Amsterdam").toISOString()).toBe("2026-11-19T21:30:00.000Z");
    expect(pauseUntil("day", evening, "Europe/Amsterdam").toISOString()).toBe("2026-11-20T20:30:00.000Z");
  });
  it("до утра вечером: завтра в 8:00 по местному времени", () => {
    expect(pauseUntil("morning", evening, "Europe/Amsterdam").toISOString()).toBe("2026-11-20T07:00:00.000Z");
  });
  it("до утра ночью: сегодня в 8:00", () => {
    const night = new Date("2026-11-19T23:30:00Z"); // 00:30 по Амстердаму уже 20 ноября
    expect(nextLocalHour(night, "Europe/Amsterdam", 8).toISOString()).toBe("2026-11-20T07:00:00.000Z");
  });
  it("часовой пояс с другой стороны света", () => {
    // 21:30 в Лос-Анджелесе (UTC-8) = 05:30 UTC следующего дня; 8:00 там = 16:00 UTC
    expect(nextLocalHour(new Date("2026-11-20T05:30:00Z"), "America/Los_Angeles", 8).toISOString()).toBe("2026-11-20T16:00:00.000Z");
  });
  it("переход на летнее время не сдвигает 8:00", () => {
    // 28 марта 2026 вечером в Амстердаме ещё зима (UTC+1), 29 марта в 8:00 уже лето (UTC+2) = 06:00 UTC
    expect(nextLocalHour(new Date("2026-03-28T22:00:00Z"), "Europe/Amsterdam", 8).toISOString()).toBe("2026-03-29T06:00:00.000Z");
  });
});

describe("состояние паузы", () => {
  const now = new Date("2026-11-19T20:30:00Z");
  it("действует, пока не наступил момент окончания", () => {
    expect(isPaused("2026-11-19T21:00:00Z", now)).toBe(true);
    expect(isPaused("2026-11-19T20:00:00Z", now)).toBe(false);
    expect(isPaused(null, now)).toBe(false);
  });
  it("подпись: сегодня, завтра и позже", () => {
    expect(pauseLabel("2026-11-19T21:30:00Z", now, "Europe/Amsterdam")).toBe("до 22:30");
    expect(pauseLabel("2026-11-20T07:00:00Z", now, "Europe/Amsterdam")).toBe("до завтра, 08:00");
    expect(pauseLabel("2026-11-22T07:00:00Z", now, "Europe/Amsterdam")).toContain("22 ноября");
  });
});
