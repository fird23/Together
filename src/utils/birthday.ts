/**
 * День рождения хранится датой ГГГГ-ММ-ДД. Год 1904 (високосный) означает «год не указан»:
 * так можно показать день и месяц, не раскрывая возраст, и сохранить 29 февраля.
 */
export const UNKNOWN_YEAR = 1904;

export type BirthdayParts = { day: number; month: number; year: number | null };

export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Разбор строки из базы. Пустая или неверная дата даёт null. */
export function parseBirthday(iso: string | null | undefined): BirthdayParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!m) return null;
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { day, month, year: year === UNKNOWN_YEAR ? null : year };
}

/** Сборка строки для базы; день подгоняется под длину месяца (31 февраля превращается в последний день месяца). */
export function buildBirthday(day: number, month: number, year: number | null): string {
  const y = year ?? UNKNOWN_YEAR;
  const d = Math.min(day, daysInMonth(y, month));
  return `${String(y).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Ближайший день рождения от сегодняшней даты (включая сегодня) и сколько дней осталось. */
export function nextBirthday(iso: string, today: string): { date: string; inDays: number } | null {
  const b = parseBirthday(iso);
  if (!b) return null;
  const ty = Number(today.slice(0, 4));
  const at = (y: number) => buildBirthday(b.day, b.month, y);
  // 29 февраля в невисокосный год отмечаем 28 февраля
  const candidate = at(ty) >= today ? at(ty) : at(ty + 1);
  const days = Math.round((Date.parse(`${candidate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return { date: candidate, inDays: days };
}

/** Сколько лет исполнится в ближайший день рождения (null, если год не указан). */
export function turningAge(iso: string, today: string): number | null {
  const b = parseBirthday(iso);
  const next = nextBirthday(iso, today);
  if (!b || b.year === null || !next) return null;
  return Number(next.date.slice(0, 4)) - b.year;
}
