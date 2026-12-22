// Чистые функции для уведомлений «партнёр что-то сделал»: кто действовал, кому сообщить и что написать.
// Без Deno и без базы, поэтому их проверяют обычные тесты (src/utils/partner-events.test.ts).

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
export type Change = { type: string; table: string; record: Row; old_record?: Row | null };

/** Настройка получателя, которая может выключить такое уведомление. */
export type PrefKey = "partner_talk" | "partner_todos" | "partner_gratitude" | "partner_wishes" | "partner_album" | "partner_calendar" | "partner_cards" | "partner_boards";
/** Функция пары, при выключенной функции уведомлений нет. */
export type FeatureKey = "talk" | "todos" | "gratitude" | "wishlist" | "watchlist" | "album" | "cards" | "activity";

export type Route = { actor: string; coupleId: string; /** Получатель, если это не «партнёр автора». */ to?: string };
export type Message = { pref: PrefKey; feature?: FeatureKey; title: string; body: string; url: string; tag: string; /** Не чаще раза в столько минут (пачка загруженных фото не должна давать десяток уведомлений). */ throttleMinutes?: number };

const cut = (text: unknown, max: number) => {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
const dm = (iso: unknown) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? "")); return m ? `${m[3]}.${m[2]}` : ""; };

/**
 * Кто сделал и в какой паре. null: это событие не считается (правка, а не новое; дело для себя; открытка себе и т. п.).
 * Уведомление получает партнёр автора, а у открытки адресат указан прямо.
 */
export function routeOf(c: Change): Route | null {
  const r = c.record;
  const insert = c.type === "INSERT";
  switch (c.table) {
    case "talk_threads": case "talk_replies":
      return insert && r.author_id && r.couple_id ? { actor: r.author_id, coupleId: r.couple_id } : null;
    case "todos":
      if (insert) return r.created_by && r.couple_id && r.assignee_id !== r.created_by ? { actor: r.created_by, coupleId: r.couple_id } : null;
      // Выполнено: дата выполнения появилась (а не была и раньше)
      return c.type === "UPDATE" && r.done_at && !c.old_record?.done_at && r.done_by && r.couple_id ? { actor: r.done_by, coupleId: r.couple_id } : null;
    case "gratitude_notes":
      return insert && r.user_id && r.couple_id ? { actor: r.user_id, coupleId: r.couple_id } : null;
    case "wishlist_items":
      return insert && r.owner_id && r.couple_id ? { actor: r.owner_id, coupleId: r.couple_id } : null;
    case "watchlist_items":
      return insert && r.added_by && r.couple_id ? { actor: r.added_by, coupleId: r.couple_id } : null;
    case "album_photos":
      return insert && r.uploaded_by && r.couple_id ? { actor: r.uploaded_by, coupleId: r.couple_id } : null;
    case "calendar_events":
      return insert && r.created_by && r.couple_id ? { actor: r.created_by, coupleId: r.couple_id } : null;
    case "boards":
      return insert && r.created_by && r.couple_id ? { actor: r.created_by, coupleId: r.couple_id } : null;
    case "postcards":
      // Получатель открыл подарок: сообщаем автору
      if (c.type === "UPDATE") return r.opened_at && !c.old_record?.opened_at && r.to_id && r.author_id && r.couple_id ? { actor: r.to_id, coupleId: r.couple_id, to: r.author_id } : null;
      return insert && r.author_id && r.to_id && r.to_id !== r.author_id && r.couple_id ? { actor: r.author_id, coupleId: r.couple_id, to: r.to_id } : null;
    default:
      return null;
  }
}

const TALK: Record<string, (name: string, text: string) => string> = {
  complain: (name) => `${name} хочет поделиться тем, что беспокоит`,
  say: (name, text) => `${name} хочет вам сказать: «${text}»`,
  ask: (name, text) => `${name} спрашивает: «${text}»`,
  suggest: (name, text) => `${name} предлагает: «${text}»`,
};

/** Текст уведомления. `name`: как получатель называет автора. Жалобу в тексте не показываем: она не должна светиться на экране блокировки. */
export function messageOf(c: Change, name: string): Message | null {
  const r = c.record;
  switch (c.table) {
    case "talk_threads":
      return { pref: "partner_talk", feature: "talk", title: "Разговоры", body: (TALK[r.kind] ?? TALK.say)(name, cut(r.body, 90)), url: "/talk", tag: "talk" };
    case "talk_replies":
      return { pref: "partner_talk", feature: "talk", title: "Разговоры", body: `${name} ответил(а): «${cut(r.body, 90)}»`, url: "/talk", tag: "talk" };
    case "todos":
      return c.type === "INSERT"
        ? { pref: "partner_todos", feature: "todos", title: "Дела", body: `${name} добавил(а) дело: ${cut(r.title, 90)}`, url: "/todos", tag: "todos" }
        : { pref: "partner_todos", feature: "todos", title: "Дела", body: `${name} выполнил(а): ${cut(r.title, 90)}`, url: "/todos", tag: "todos" };
    case "gratitude_notes":
      return { pref: "partner_gratitude", feature: "gratitude", title: "Благодарность", body: `${name}: «${cut(r.text, 100)}»`, url: "/dashboard", tag: "gratitude" };
    case "wishlist_items":
      return { pref: "partner_wishes", feature: "wishlist", title: "Желания", body: `${name} добавил(а) желание: ${cut(r.title, 90)}`, url: "/wishlist", tag: "wishes" };
    case "watchlist_items":
      return { pref: "partner_wishes", feature: "watchlist", title: r.kind === "read" ? "Хотим почитать" : "Хотим посмотреть", body: `${name} добавил(а): ${cut(r.title, 90)}`, url: r.kind === "read" ? "/wishlist#read" : "/wishlist#watch", tag: "watchlist" };
    case "album_photos":
      return { pref: "partner_album", feature: "album", title: "Альбом", body: `${name} добавил(а) фото или видео`, url: "/album", tag: "album", throttleMinutes: 10 };
    case "calendar_events": {
      const start = dm(r.start_day), end = dm(r.end_day);
      return { pref: "partner_calendar", title: "Календарь", body: `${name} добавил(а) событие: ${cut(r.title, 70)}${start ? `, ${start}${end && end !== start ? `–${end}` : ""}` : ""}`, url: "/calendar", tag: "calendar-new" };
    }
    case "boards":
      return { pref: "partner_boards", feature: "activity", title: "Холст", body: `${name} создал(а) холст «${cut(r.title, 60)}»`, url: r.id ? `/activity#board-${r.id}` : "/activity", tag: "board" };
    case "postcards":
      if (c.type === "UPDATE") return { pref: "partner_cards", feature: "cards", title: "Открытка", body: `${name} открыл(а) вашу открытку 💌`, url: "/album#cards", tag: "postcard-opened" };
      return { pref: "partner_cards", feature: "cards", title: "Открытка", body: `${name} подарил(а) вам открытку 💌`, url: "/album#cards", tag: "postcard" };
    default:
      return null;
  }
}
