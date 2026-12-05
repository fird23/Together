
import { tr, currentLocale } from "@/lib/i18n/tr";
/** Чистая логика пауз и тихих часов уведомлений (то же правило использует функция push-notify). */

/** Попадает ли час в тихие часы. Окно может переходить через полночь (например, с 23 до 8). */
export function inQuietHours(hour: number, from: number, to: number): boolean {
  if (from === to) return false; // пустое окно
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

/** Сдвиг часового пояса относительно UTC в миллисекундах на указанный момент. */
export function zoneOffsetMs(timeZone: string, at: number): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(at));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** Ближайший момент, когда в часовом поясе наступит указанный час (минуты и секунды нулевые). */
export function nextLocalHour(now: Date, timeZone: string, hour: number): Date {
  const offset = zoneOffsetMs(timeZone, now.getTime());
  const local = new Date(now.getTime() + offset);
  let target = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hour);
  if (target <= local.getTime()) target += 86_400_000;
  // Переводим местное время обратно в UTC с поправкой на сдвиг пояса именно в тот момент (учитывает переход на летнее время)
  let utc = target - offset;
  utc = target - zoneOffsetMs(timeZone, utc);
  return new Date(utc);
}

export type PauseKind = "hour" | "morning" | "day";

/** До какого момента ставим паузу. «До утра» — до 8:00 по местному времени. */
export function pauseUntil(kind: PauseKind, now: Date, timeZone: string): Date {
  if (kind === "hour") return new Date(now.getTime() + 3_600_000);
  if (kind === "day") return new Date(now.getTime() + 86_400_000);
  return nextLocalHour(now, timeZone, 8);
}

/** Действует ли пауза сейчас. */
export function isPaused(pausedUntil: string | null | undefined, now: Date = new Date()): boolean {
  return Boolean(pausedUntil) && Date.parse(pausedUntil as string) > now.getTime();
}

/** «до 08:00» или «до завтра, 08:00», «до 21 ноября, 08:00» — по местному времени пользователя. */
export function pauseLabel(pausedUntil: string, now: Date, timeZone: string): string {
  const until = new Date(pausedUntil);
  const time = new Intl.DateTimeFormat(currentLocale(), { timeZone, hour: "2-digit", minute: "2-digit" }).format(until);
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
  const today = day(now), target = day(until), tomorrow = day(new Date(now.getTime() + 86_400_000));
  if (target === today) return tr("notification-time.1", { time });
  if (target === tomorrow) return tr("notification-time.2", { time });
  const date = new Intl.DateTimeFormat(currentLocale(), { timeZone, day: "numeric", month: "long" }).format(until);
  return tr("notification-time.3", { date, time });
}
