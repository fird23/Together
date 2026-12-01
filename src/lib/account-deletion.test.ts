import { describe, expect, it } from "vitest";
import { GRACE_DAYS, daysLeft, purgeDate } from "@/lib/account-deletion";

describe("срок восстановления профиля", () => {
  const requested = "2026-12-01T10:00:00Z";
  it("удаление наступает через 100 дней после запроса", () => {
    expect(GRACE_DAYS).toBe(100);
    expect(purgeDate(requested).toISOString()).toBe("2027-03-11T10:00:00.000Z");
  });
  it("считает оставшиеся дни и не уходит в минус", () => {
    expect(daysLeft(requested, new Date("2026-12-01T10:00:00Z"))).toBe(100);
    expect(daysLeft(requested, new Date("2026-12-31T10:00:00Z"))).toBe(70);
    expect(daysLeft(requested, new Date("2027-03-11T09:00:00Z"))).toBe(1);
    expect(daysLeft(requested, new Date("2027-06-01T00:00:00Z"))).toBe(0);
  });
});
