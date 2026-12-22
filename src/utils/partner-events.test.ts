import { describe, expect, it } from "vitest";
import { messageOf, routeOf } from "../../supabase/functions/push-notify/partner-events";

const COUPLE = "c1";

describe("уведомления о действиях партнёра: кто и кому", () => {
  it("новая тема и ответ в «Разговорах» идут от автора", () => {
    expect(routeOf({ type: "INSERT", table: "talk_threads", record: { author_id: "a", couple_id: COUPLE } })).toEqual({ actor: "a", coupleId: COUPLE });
    expect(routeOf({ type: "INSERT", table: "talk_replies", record: { author_id: "b", couple_id: COUPLE } })).toEqual({ actor: "b", coupleId: COUPLE });
  });
  it("правка темы (например, «решено») уведомлением не считается", () => {
    expect(routeOf({ type: "UPDATE", table: "talk_threads", record: { author_id: "a", couple_id: COUPLE } })).toBeNull();
  });
  it("дело для себя не уведомляет, а общее и дело для партнёра уведомляют", () => {
    expect(routeOf({ type: "INSERT", table: "todos", record: { created_by: "a", assignee_id: "a", couple_id: COUPLE } })).toBeNull();
    expect(routeOf({ type: "INSERT", table: "todos", record: { created_by: "a", assignee_id: null, couple_id: COUPLE } })).not.toBeNull();
    expect(routeOf({ type: "INSERT", table: "todos", record: { created_by: "a", assignee_id: "b", couple_id: COUPLE } })).not.toBeNull();
  });
  it("выполнение дела уведомляет один раз: когда дата выполнения появилась", () => {
    const done = { id: "t", done_at: "2026-12-20T10:00:00Z", done_by: "b", couple_id: COUPLE };
    expect(routeOf({ type: "UPDATE", table: "todos", record: done, old_record: { ...done, done_at: null } })).toEqual({ actor: "b", coupleId: COUPLE });
    expect(routeOf({ type: "UPDATE", table: "todos", record: done, old_record: done })).toBeNull();
    expect(routeOf({ type: "UPDATE", table: "todos", record: { ...done, done_at: null }, old_record: done })).toBeNull();
  });
  it("открытка уведомляет адресата, а открытка себе нет", () => {
    expect(routeOf({ type: "INSERT", table: "postcards", record: { author_id: "a", to_id: "b", couple_id: COUPLE } })).toEqual({ actor: "a", coupleId: COUPLE, to: "b" });
    expect(routeOf({ type: "INSERT", table: "postcards", record: { author_id: "a", to_id: null, couple_id: COUPLE } })).toBeNull();
  });
  it("остальные новые записи идут от своего автора", () => {
    const cases: [string, Record<string, string>][] = [
      ["gratitude_notes", { user_id: "a" }], ["wishlist_items", { owner_id: "a" }], ["watchlist_items", { added_by: "a" }],
      ["album_photos", { uploaded_by: "a" }], ["calendar_events", { created_by: "a" }],
    ];
    for (const [table, who] of cases) expect(routeOf({ type: "INSERT", table, record: { ...who, couple_id: COUPLE } })).toEqual({ actor: "a", coupleId: COUPLE });
  });
  it("неизвестная таблица и неполные данные игнорируются", () => {
    expect(routeOf({ type: "INSERT", table: "something", record: {} })).toBeNull();
    expect(routeOf({ type: "INSERT", table: "talk_threads", record: { couple_id: COUPLE } })).toBeNull();
  });
});

describe("уведомления: холсты и открытые открытки", () => {
  it("новый холст уведомляет партнёра создателя и ведёт на него", () => {
    expect(routeOf({ type: "INSERT", table: "boards", record: { created_by: "a", couple_id: COUPLE } })).toEqual({ actor: "a", coupleId: COUPLE });
    const m = messageOf({ type: "INSERT", table: "boards", record: { id: "b1", title: "Планы на лето" } }, "Саша");
    expect(m?.body).toBe("Саша создал(а) холст «Планы на лето»");
    expect(m?.url).toBe("/activity#board-b1");
    expect(m?.pref).toBe("partner_boards");
    expect(m?.feature).toBe("activity");
  });
  it("когда открыли открытку, сообщаем её автору один раз", () => {
    const opened = { author_id: "a", to_id: "b", couple_id: COUPLE, opened_at: "2026-12-21T10:00:00Z" };
    expect(routeOf({ type: "UPDATE", table: "postcards", record: opened, old_record: { ...opened, opened_at: null } })).toEqual({ actor: "b", coupleId: COUPLE, to: "a" });
    expect(routeOf({ type: "UPDATE", table: "postcards", record: opened, old_record: opened })).toBeNull();
    expect(messageOf({ type: "UPDATE", table: "postcards", record: opened }, "Маша")?.body).toBe("Маша открыл(а) вашу открытку 💌");
  });
});

describe("уведомления о действиях партнёра: текст", () => {
  it("жалоба в «Разговорах» не показывает свой текст", () => {
    const m = messageOf({ type: "INSERT", table: "talk_threads", record: { kind: "complain", body: "ты опять забыл про ужин" } }, "Саша");
    expect(m?.body).toBe("Саша хочет поделиться тем, что беспокоит");
    expect(m?.body).not.toContain("ужин");
    expect(m?.pref).toBe("partner_talk");
    expect(m?.url).toBe("/talk");
  });
  it("вопрос, предложение и ответ показывают начало текста", () => {
    expect(messageOf({ type: "INSERT", table: "talk_threads", record: { kind: "ask", body: "что на ужин?" } }, "Маша")?.body).toBe("Маша спрашивает: «что на ужин?»");
    expect(messageOf({ type: "INSERT", table: "talk_replies", record: { body: "пасту" } }, "Маша")?.body).toBe("Маша ответил(а): «пасту»");
  });
  it("длинный текст обрезается", () => {
    const m = messageOf({ type: "INSERT", table: "talk_replies", record: { body: "а".repeat(300) } }, "Маша");
    expect((m?.body.length ?? 0)).toBeLessThan(130);
    expect(m?.body).toContain("…");
  });
  it("дело, благодарность, желание, фильм и книга", () => {
    expect(messageOf({ type: "INSERT", table: "todos", record: { title: "купить хлеб" } }, "Саша")?.body).toBe("Саша добавил(а) дело: купить хлеб");
    expect(messageOf({ type: "UPDATE", table: "todos", record: { title: "купить хлеб" } }, "Саша")?.body).toBe("Саша выполнил(а): купить хлеб");
    expect(messageOf({ type: "INSERT", table: "gratitude_notes", record: { text: "за завтрак" } }, "Саша")?.body).toBe("Саша: «за завтрак»");
    expect(messageOf({ type: "INSERT", table: "wishlist_items", record: { title: "кофемашина" } }, "Саша")?.url).toBe("/wishlist");
    expect(messageOf({ type: "INSERT", table: "watchlist_items", record: { kind: "read", title: "Дюна" } }, "Саша")?.url).toBe("/wishlist#read");
    expect(messageOf({ type: "INSERT", table: "watchlist_items", record: { kind: "watch", title: "Амели" } }, "Саша")?.title).toBe("Хотим посмотреть");
  });
  it("фото уведомляют не чаще раза в десять минут, а событие показывает даты", () => {
    expect(messageOf({ type: "INSERT", table: "album_photos", record: {} }, "Саша")?.throttleMinutes).toBe(10);
    expect(messageOf({ type: "INSERT", table: "calendar_events", record: { title: "Отпуск", start_day: "2026-12-24", end_day: "2026-12-31" } }, "Саша")?.body).toBe("Саша добавил(а) событие: Отпуск, 24.12–31.12");
    expect(messageOf({ type: "INSERT", table: "calendar_events", record: { title: "Кино", start_day: "2026-12-24", end_day: "2026-12-24" } }, "Саша")?.body).toBe("Саша добавил(а) событие: Кино, 24.12");
  });
  it("открытка не раскрывает текст", () => {
    const m = messageOf({ type: "INSERT", table: "postcards", record: { design: { text: "секрет" } } }, "Саша");
    expect(m?.body).not.toContain("секрет");
    expect(m?.url).toBe("/album#cards");
  });
  it("у каждого вида есть настройка, которой его можно выключить", () => {
    for (const table of ["talk_threads", "talk_replies", "todos", "gratitude_notes", "wishlist_items", "watchlist_items", "album_photos", "calendar_events", "postcards"]) {
      expect(messageOf({ type: "INSERT", table, record: {} }, "Н")?.pref).toMatch(/^partner_/);
    }
  });
});
