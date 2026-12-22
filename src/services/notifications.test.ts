import { beforeEach, describe, expect, it, vi } from "vitest";

const upsert = vi.fn();
vi.mock("@/lib/supabase", () => ({ db: () => ({ from: () => ({ upsert }) }) }));

import { savePrefs, defaultPrefs } from "@/services/notifications";

const missing = (column: string) => ({ code: "PGRST204", message: `Could not find the '${column}' column of 'notification_prefs' in the schema cache` });

describe("сохранение настроек уведомлений", () => {
  beforeEach(() => upsert.mockReset());

  it("всё сохраняется, когда база полностью обновлена", async () => {
    upsert.mockResolvedValue({ error: null });
    expect(await savePrefs("u1", defaultPrefs())).toEqual({ unsaved: [] });
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("если нет одной колонки, остальное сохраняется, а колонка названа в ответе", async () => {
    upsert.mockResolvedValueOnce({ error: missing("event_reminders") }).mockResolvedValueOnce({ error: null });
    const result = await savePrefs("u1", defaultPrefs());
    expect(result.unsaved).toEqual(["event_reminders"]);
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert.mock.calls[1][0]).not.toHaveProperty("event_reminders");
    expect(upsert.mock.calls[1][0]).toHaveProperty("quiet_enabled");
  });

  it("несколько отсутствующих колонок собираются по очереди", async () => {
    upsert.mockResolvedValueOnce({ error: missing("savings") }).mockResolvedValueOnce({ error: missing("event_reminders") }).mockResolvedValueOnce({ error: null });
    expect((await savePrefs("u1", defaultPrefs())).unsaved).toEqual(["savings", "event_reminders"]);
  });

  it("обрыв связи не выдаётся за отсутствие миграции", async () => {
    upsert.mockResolvedValue({ error: { message: "TypeError: Failed to fetch" } });
    const error = await savePrefs("u1", defaultPrefs()).catch((e) => e);
    expect(error.message).not.toMatch(/миграц|migration|039|013/i);
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("отказ в доступе тоже не объясняется миграцией", async () => {
    upsert.mockResolvedValue({ error: { code: "42501", message: "new row violates row-level security policy" } });
    const error = await savePrefs("u1", defaultPrefs()).catch((e) => e);
    expect(error.message).not.toMatch(/миграц|migration/i);
  });

  it("если нет самой таблицы, подсказка про миграцию уместна", async () => {
    upsert.mockResolvedValue({ error: { code: "42P01", message: 'relation "public.notification_prefs" does not exist' } });
    const error = await savePrefs("u1", defaultPrefs()).catch((e) => e);
    expect(error.message).toMatch(/013/);
  });
});
