import { describe, expect, it } from "vitest";
import { diagnoseDb, explainDb } from "@/lib/errors";

describe("диагностика ошибок базы", () => {
  it("узнаёт отсутствие колонки, таблицы и функции", () => {
    expect(diagnoseDb({ code: "PGRST204", message: "Could not find the 'event_reminders' column of 'notification_prefs' in the schema cache" })).toEqual({ problem: "schema", column: "event_reminders" });
    expect(diagnoseDb({ code: "42703", message: 'column "reminder_at" does not exist' })).toEqual({ problem: "schema", column: "reminder_at" });
    expect(diagnoseDb({ code: "42P01", message: 'relation "public.savings_goals" does not exist' }).problem).toBe("schema");
    expect(diagnoseDb({ code: "PGRST202", message: "Could not find the function public.admin_users in the schema cache" }).problem).toBe("schema");
  });

  it("не принимает обрыв связи и отказ в доступе за отсутствие миграции", () => {
    expect(diagnoseDb({ message: "TypeError: Failed to fetch" }).problem).toBe("offline");
    expect(diagnoseDb({ code: "42501", message: "new row violates row-level security policy" }).problem).toBe("denied");
    expect(diagnoseDb({ status: 403, message: "forbidden" }).problem).toBe("denied");
    expect(diagnoseDb({ code: "23505", message: "duplicate key value" }).problem).toBe("other");
  });

  it("подсказку про миграцию показывает только при настоящей нехватке", () => {
    const hint = "Примените миграцию 013";
    expect(explainDb({ code: "42P01", message: 'relation "x" does not exist' }, hint).message).toBe(hint);
    expect(explainDb({ message: "Failed to fetch" }, hint).message).not.toBe(hint);
    expect(explainDb({ code: "42501", message: "permission denied" }, hint).message).not.toBe(hint);
    expect(explainDb({ code: "23514", message: "check constraint" }, hint).message).not.toBe(hint);
  });
});
