import { describe, expect, it } from "vitest";
import { nextReminderAt, reminderDay, wallToInstant, whenLabel } from "../../supabase/functions/push-notify/reminders";

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

describe("напоминания календаря на сервере", () => {
  it("переводит местное время в момент с учётом часового пояса и перехода на летнее время", () => {
    expect(iso(wallToInstant("2026-12-10", "14:30", "Europe/Amsterdam"))).toBe("2026-12-10T13:30:00.000Z");
    expect(iso(wallToInstant("2026-07-10", "14:30", "Europe/Amsterdam"))).toBe("2026-07-10T12:30:00.000Z");
    expect(iso(wallToInstant("2026-03-29", "12:00", "Europe/Amsterdam"))).toBe("2026-03-29T10:00:00.000Z");
    expect(iso(wallToInstant("2026-12-10", "09:00", "Not/AZone"))).toBe("2026-12-10T09:00:00.000Z");
  });

  const weekly = { start_day: "2026-12-10", start_time: "14:30", repeat: "weekly", reminder_offset_minutes: 30 };

  it("после срабатывания переносит напоминание на следующий повтор", () => {
    const fired = Date.parse("2026-12-10T13:00:00Z");
    expect(iso(nextReminderAt(weekly, fired, "Europe/Amsterdam"))).toBe("2026-12-17T13:00:00.000Z");
  });

  it("держит местное время напоминания, когда меняется сезон", () => {
    const yearly = { start_day: "2026-03-20", start_time: "09:00", repeat: "yearly", reminder_offset_minutes: 60 };
    expect(iso(nextReminderAt(yearly, Date.parse("2026-03-20T07:00:00Z"), "Europe/Amsterdam"))).toBe("2027-03-20T07:00:00.000Z");
    const weeklyAcrossDst = { start_day: "2026-03-26", start_time: "12:00", repeat: "weekly", reminder_offset_minutes: 0 };
    // 2026-03-26 — зимнее время (11:00Z), 2026-04-02 — летнее (10:00Z)
    expect(iso(nextReminderAt(weeklyAcrossDst, Date.parse("2026-03-26T11:00:00Z"), "Europe/Amsterdam"))).toBe("2026-04-02T10:00:00.000Z");
  });

  it("не сдвигает конец месяца в «плавающие» даты", () => {
    const monthly = { start_day: "2026-01-31", start_time: null, repeat: "monthly", reminder_offset_minutes: 540 };
    const first = nextReminderAt(monthly, Date.parse("2026-01-30T00:00:00Z"), "UTC");
    expect(iso(first)).toBe("2026-01-30T15:00:00.000Z");
    expect(iso(nextReminderAt(monthly, first as number, "UTC"))).toBe("2026-02-27T15:00:00.000Z");
    expect(iso(nextReminderAt(monthly, Date.parse("2026-02-27T15:00:00Z"), "UTC"))).toBe("2026-03-30T15:00:00.000Z");
  });

  it("у обычных событий и у точного времени следующего напоминания нет", () => {
    expect(nextReminderAt({ ...weekly, repeat: "none" }, 0, "UTC")).toBeNull();
    expect(nextReminderAt({ ...weekly, reminder_offset_minutes: null }, 0, "UTC")).toBeNull();
  });

  it("называет день повтора, к которому относится напоминание", () => {
    expect(reminderDay(weekly, Date.parse("2026-12-17T13:00:00Z"), "Europe/Amsterdam")).toBe("2026-12-17");
    expect(reminderDay({ ...weekly, repeat: "none" }, 0, "UTC")).toBe("2026-12-10");
  });

  it("подписывает, когда событие", () => {
    expect(whenLabel("2026-12-10", "14:30:00", "2026-12-10")).toBe("Сегодня в 14:30");
    expect(whenLabel("2026-12-11", null, "2026-12-10")).toBe("Завтра");
    expect(whenLabel("2026-12-12", "09:00", "2026-12-10")).toBe("Послезавтра в 09:00");
    expect(whenLabel("2026-12-20", null, "2026-12-10")).toBe("20 декабря");
  });
});

describe("напоминания при повторе «каждый день»", () => {
  const daily = { start_day: "2026-12-10", start_time: "09:00", repeat: "daily", reminder_offset_minutes: 15 };
  it("переносит напоминание на следующий день", () => {
    expect(iso(nextReminderAt(daily, Date.parse("2026-12-10T08:45:00Z"), "UTC"))).toBe("2026-12-11T08:45:00.000Z");
    expect(reminderDay(daily, Date.parse("2026-12-12T08:45:00Z"), "UTC")).toBe("2026-12-12");
  });
});
