/** Сколько дней после запроса на удаление можно восстановить профиль (то же число в миграции 043). */
export const GRACE_DAYS = 100;
const DAY_MS = 86_400_000;

/** Дата окончательного удаления. */
export function purgeDate(requestedAt: string): Date {
  return new Date(new Date(requestedAt).getTime() + GRACE_DAYS * DAY_MS);
}

/** Сколько полных дней осталось до окончательного удаления (не меньше 0). */
export function daysLeft(requestedAt: string, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((purgeDate(requestedAt).getTime() - now.getTime()) / DAY_MS));
}
