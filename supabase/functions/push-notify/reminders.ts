// Чистые функции для напоминаний календаря: без Deno и без базы, поэтому их проверяют обычные тесты
// (src/utils/calendar-reminders.test.ts). Здесь же считается следующий повтор напоминания.

const DAY = 86_400_000;
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isoOf = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => isoOf(ms(iso) + n * DAY);
export function addMonths(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return isoOf(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last)));
}

function safeZone(tz: string): string {
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return tz; } catch { return "UTC"; }
}

/** На сколько минут местное время в часовом поясе tz опережает UTC в момент t. */
function zoneOffsetMinutes(t: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeZone(tz), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(t));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(t / 1000) * 1000) / 60_000);
}

/** Момент (мс), когда на часах в часовом поясе tz была дата date и время time (ЧЧ:ММ). */
export function wallToInstant(date: string, time: string, tz: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const naive = Date.UTC(y, m - 1, d, h, mi);
  let t = naive - zoneOffsetMinutes(naive, tz) * 60_000;
  t = naive - zoneOffsetMinutes(t, tz) * 60_000; // второй проход нужен около перехода на летнее время
  return t;
}

export type ReminderEvent = { start_day: string; start_time: string | null; repeat: string | null; reminder_offset_minutes: number | null };

/** День k-го повтора события (k = 0 — само событие). */
export function occurrenceDay(ev: Pick<ReminderEvent, "start_day" | "repeat">, k: number): string {
  if (ev.repeat === "daily") return addDays(ev.start_day, k);
  if (ev.repeat === "weekly") return addDays(ev.start_day, 7 * k);
  if (ev.repeat === "monthly") return addMonths(ev.start_day, k);
  if (ev.repeat === "yearly") return addMonths(ev.start_day, 12 * k);
  return ev.start_day;
}

const reminderTime = (ev: ReminderEvent, day: string, tz: string) =>
  wallToInstant(day, (ev.start_time ?? "00:00").slice(0, 5), tz) - (ev.reminder_offset_minutes ?? 0) * 60_000;

/** Момент следующего напоминания повторяющегося события строго после afterMs. null: событие не повторяется или сдвига нет. */
export function nextReminderAt(ev: ReminderEvent, afterMs: number, tz: string): number | null {
  if (!ev.repeat || ev.repeat === "none" || ev.reminder_offset_minutes == null) return null;
  for (let k = 0; k < 800; k++) {
    const at = reminderTime(ev, occurrenceDay(ev, k), tz);
    if (at > afterMs) return at;
  }
  return null;
}

/** День повтора, к которому относится сработавшее напоминание (для текста «сегодня / завтра»). */
export function reminderDay(ev: ReminderEvent, firedAtMs: number, tz: string): string {
  if (!ev.repeat || ev.repeat === "none" || ev.reminder_offset_minutes == null) return ev.start_day;
  for (let k = 0; k < 800; k++) {
    const day = occurrenceDay(ev, k);
    if (reminderTime(ev, day, tz) >= firedAtMs - 60_000) return day;
  }
  return ev.start_day;
}

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

/** «Сегодня в 14:30», «Завтра», «8 декабря в 19:00». today: сегодняшняя дата получателя. */
export function whenLabel(day: string, startTime: string | null, today: string): string {
  const diff = Math.round((ms(day) - ms(today)) / DAY);
  const [, m, d] = day.split("-").map(Number);
  const base = diff === 0 ? "Сегодня" : diff === 1 ? "Завтра" : diff === 2 ? "Послезавтра" : `${d} ${MONTHS[m - 1]}`;
  return startTime ? `${base} в ${startTime.slice(0, 5)}` : base;
}
