/** Логика списков «Хотим посмотреть» и «Хотим почитать»: статусы, оценки, порядок. Без обращений к базе, поэтому легко проверяется тестами. */
export type MediaKind = "watch" | "read";
export type MediaStatus = "want" | "doing" | "done";
export type MediaFormat = "movie" | "series" | "cartoon" | "book" | "comic";

export const MEDIA_STATUSES: MediaStatus[] = ["want", "doing", "done"];
export const FORMATS: Record<MediaKind, MediaFormat[]> = {
  watch: ["movie", "series", "cartoon"],
  read: ["book", "comic"],
};

type Dated = { status: MediaStatus; created_at: string; done_at: string | null };

/** Следующий шаг записи: хотим → начали → готово. У готовой следующего шага нет. */
export const nextStatus = (s: MediaStatus): MediaStatus | null => (s === "want" ? "doing" : s === "doing" ? "done" : null);

/** Оценки из базы: оставляет целые числа от 1 до 5 и выбрасывает всё остальное. */
export function cleanRatings(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [user, value] of Object.entries(raw as Record<string, unknown>)) {
    const n = Number(value);
    if (Number.isInteger(n) && n >= 1 && n <= 5) out[user] = n;
  }
  return out;
}

/** Оценки после того, как человек выбрал звёздочку. Повторное нажатие на ту же оценку снимает её. */
export function withRating(ratings: Record<string, number>, userId: string, value: number): Record<string, number> {
  const next = { ...ratings };
  if (next[userId] === value) delete next[userId];
  else next[userId] = Math.min(5, Math.max(1, Math.round(value)));
  return next;
}

export function countByStatus(items: { status: MediaStatus }[]): Record<MediaStatus, number> {
  const counts: Record<MediaStatus, number> = { want: 0, doing: 0, done: 0 };
  for (const item of items) counts[item.status] += 1;
  return counts;
}

/** Записи одного статуса: новые сверху, а готовые по дате завершения. */
export function visibleItems<T extends Dated>(items: T[], status: MediaStatus): T[] {
  const stamp = (x: T) => Date.parse(status === "done" ? (x.done_at ?? x.created_at) : x.created_at) || 0;
  return items.filter((x) => x.status === status).sort((a, b) => stamp(b) - stamp(a));
}
