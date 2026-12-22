import { describe, expect, it } from "vitest";
import { formatClock, formatHour } from "@/lib/clock-prefs";

describe("формат времени", () => {
  it("24 часа оставляют время как есть", () => {
    expect(formatClock("14:30", "24")).toBe("14:30");
    expect(formatClock("9:05", "24")).toBe("09:05");
  });
  it("12 часов: полночь, полдень и день", () => {
    expect(formatClock("00:15", "12")).toBe("12:15 AM");
    expect(formatClock("12:00", "12")).toBe("12:00 PM");
    expect(formatClock("14:30", "12")).toBe("2:30 PM");
    expect(formatClock("09:05", "12")).toBe("9:05 AM");
  });
  it("секунды отбрасываются, незнакомая строка не ломается", () => {
    expect(formatClock("14:30:00", "12")).toBe("2:30 PM");
    expect(formatClock("позже", "12")).toBe("позже");
  });
  it("подписи часов на шкале", () => {
    expect(formatHour(0, "24")).toBe("00:00");
    expect(formatHour(15, "24")).toBe("15:00");
    expect(formatHour(0, "12")).toBe("12 AM");
    expect(formatHour(15, "12")).toBe("3 PM");
  });
});
