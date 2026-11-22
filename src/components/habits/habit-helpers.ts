/** Дни, в которые человек отметил привычку (из общего списка отметок). */
export const setOf = (rows: { habit_id: string; user_id: string; day: string }[], habitId: string, uid: string) =>
  new Set(rows.filter((r) => r.habit_id === habitId && r.user_id === uid).map((r) => r.day));

/** Первая буква имени для маленького значка. */
export const initial = (name?: string) => (name?.trim()[0] ?? "?").toUpperCase();
