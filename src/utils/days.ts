
import { tr, currentLang, currentLocale } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
/**
 * Всё про даты отношений. Работаем с датами формата "YYYY-MM-DD" (без времени).
 * «Сегодня» берётся по часовому поясу пользователя, поэтому счётчик
 * меняется ровно в его полночь.
 * Счётчик ВСЕГДА вычисляется из даты начала, в базе число дней не хранится.
 */

const MS_PER_DAY = 86_400_000;

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m, d];
}

function toUtc(iso: string): number {
  const [y, m, d] = parts(iso);
  return Date.UTC(y, m - 1, d);
}

/** Сегодняшняя дата пользователя (по его часовому поясу) в формате YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Сколько полных дней прошло с даты начала. Не бывает меньше нуля. */
export function daysTogether(startISO: string, now: Date = new Date()): number {
  const diff = Math.floor((toUtc(todayISO(now)) - toUtc(startISO)) / MS_PER_DAY);
  return Math.max(0, diff);
}

/** Разбивка на годы, месяцы и дни (по календарю). */
export function breakdown(startISO: string, now: Date = new Date()) {
  if (daysTogether(startISO, now) === 0) return { years: 0, months: 0, days: 0 };
  const [sy, sm, sd] = parts(startISO);
  const [ey, em, ed] = parts(todayISO(now));
  let years = ey - sy;
  let months = em - sm;
  let days = ed - sd;
  if (days < 0) {
    months -= 1;
    days += new Date(Date.UTC(ey, em - 1, 0)).getUTCDate(); // дней в прошлом месяце
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years, months, days };
}

/** Множественное число для английского: day → days, entry → entries. */
function pluralEn(word: string): string {
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(s|x|ch|sh)$/i.test(word)) return `${word}es`;
  return `${word}s`;
}

/** Склонение: pluralRu(5, ["день","дня","дней"]) → "дней". */
export function pluralRu(n: number, forms: [string, string, string]): string {
  if (currentLang() === "en") return n === 1 ? forms[0] : pluralEn(forms[0]);
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return forms[0];
  if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return forms[1];
  return forms[2];
}

export const DAYS_FORMS: [string, string, string] = lazyI18n(() => ([tr("dashboard-view.4"), tr("dashboard-view.5"), tr("dashboard-view.6")]));
const YEARS_FORMS: [string, string, string] = lazyI18n(() => ([tr("couple-hero.2"), tr("couple-hero.3"), tr("couple-hero.4")]));
const MONTHS_FORMS: [string, string, string] = lazyI18n(() => ([tr("days.1"), tr("days.2"), tr("days.3")]));

/** "1 год, 8 месяцев и 20 дней" */
export function describeBreakdown(startISO: string, now: Date = new Date()): string {
  const { years, months, days } = breakdown(startISO, now);
  const chunks: string[] = [];
  if (years) chunks.push(`${years} ${pluralRu(years, YEARS_FORMS)}`);
  if (months) chunks.push(`${months} ${pluralRu(months, MONTHS_FORMS)}`);
  if (days || chunks.length === 0) chunks.push(`${days} ${pluralRu(days, DAYS_FORMS)}`);
  if (chunks.length === 1) return chunks[0];
  return tr("days.4", { v: chunks.slice(0, -1).join(", "), v2: chunks[chunks.length - 1] });
}

/**
 * Ближайшая «красивая» дата: кратная 100 дням или годовщина.
 * Возвращает и предыдущую отметку — для полоски прогресса.
 */
export function nextMilestone(days: number) {
  const nextHundred = (Math.floor(days / 100) + 1) * 100;
  const nextYear = (Math.floor(days / 365) + 1) * 365;
  const prevHundred = Math.floor(days / 100) * 100;
  const prevYear = Math.floor(days / 365) * 365;
  const target = Math.min(nextHundred, nextYear);
  const previous = Math.max(prevHundred, prevYear);
  const years = target % 365 === 0 ? target / 365 : null;
  const label = years ? `${years} ${pluralRu(years, YEARS_FORMS)}` : `${target} ${pluralRu(target, DAYS_FORMS)}`;
  return { target, previous, remaining: target - days, label };
}

/** "14 февраля 2024" */
export function formatDateRu(iso: string): string {
  return new Intl.DateTimeFormat(currentLocale(), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
    .format(new Date(toUtc(iso)))
    .replace(/\s?г\.$/, "");
}

/** "14 февраля 2024" или "February 14, 2024" — по языку интерфейса. */
export function formatDate(iso: string, lang: "ru" | "en"): string {
  if (lang === "ru") return formatDateRu(iso);
  return new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(toUtc(iso)));
}

/* ===== Ближайшие важные даты ===== */

const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  return isoOf(toUtc(iso) + days * MS_PER_DAY);
}

/** Прибавляет месяцы по календарю; 31 января + 1 месяц = 28/29 февраля, а не 3 марта. */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = parts(iso);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return isoOf(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d, lastDay)));
}

export const addYears = (iso: string, years: number) => addMonths(iso, years * 12);

export type KeyDate = {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** сколько дней осталось (0 — сегодня) */
  inDays: number;
  kind: "days" | "anniversary";
};

const DAY_MARKS = [
  100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 9000, 10000,
];

const formatNumber = (n: number) => new Intl.NumberFormat(currentLocale()).format(n);

/**
 * Ближайшие памятные даты пары: круглые числа дней, полгода и годовщины.
 * Считается из даты начала отношений, в базе ничего не хранится.
 */
export function upcomingDates(startISO: string, now: Date = new Date(), count = 4): KeyDate[] {
  const today = todayISO(now);
  const todayMs = toUtc(today);
  const all: Omit<KeyDate, "inDays">[] = [];

  for (const n of DAY_MARKS) {
    all.push({ id: `d${n}`, kind: "days", title: tr("days.5", { v: formatNumber(n), v2: pluralRu(n, DAYS_FORMS) }), date: addDays(startISO, n) });
  }
  all.push({ id: "m6", kind: "days", title: tr("days.6"), date: addMonths(startISO, 6) });
  for (let y = 1; y <= 60; y++) {
    all.push({
      id: `y${y}`,
      kind: "anniversary",
      title: y === 1 ? tr("days.7") : tr("days.8", { y, v: pluralRu(y, YEARS_FORMS) }),
      date: addYears(startISO, y),
    });
  }

  return all
    .filter((item) => item.date >= today)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .slice(0, count)
    .map((item) => ({ ...item, inDays: Math.round((toUtc(item.date) - todayMs) / MS_PER_DAY) }));
}

/** Сводка «вашего пути»: недели, полные месяцы, часы. */
export function togetherStats(startISO: string, now: Date = new Date()) {
  const days = daysTogether(startISO, now);
  const { years, months } = breakdown(startISO, now);
  return { days, weeks: Math.floor(days / 7), months: years * 12 + months, hours: days * 24 };
}

export const WEEKS_FORMS: [string, string, string] = lazyI18n(() => ([tr("habit-detail.1"), tr("habit-detail.2"), tr("habit-detail.3")]));
export const MONTHS_FORMS_PUBLIC: [string, string, string] = lazyI18n(() => ([tr("days.1"), tr("days.2"), tr("days.3")]));
export const HOURS_FORMS: [string, string, string] = lazyI18n(() => ([tr("days.9"), tr("days.10"), tr("days.11")]));
