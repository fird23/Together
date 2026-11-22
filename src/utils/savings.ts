/** Расчёты копилки (рубли). Чистая логика без доступа к базе. */
import { addDays } from "@/utils/days";

const rubWhole = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const rubCents = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** «11 500 ₽», «11 499,90 ₽». Пробел между разрядами неразрывный. */
export function formatRub(amount: number): string {
  const value = Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  return Number.isInteger(value) ? rubWhole.format(value) : rubCents.format(value);
}

/**
 * Разбирает сумму, которую человек ввёл руками: «11 500», «11500,50», «11 500 ₽», «11.500,5».
 * Возвращает рубли с точностью до копеек или null, если это не сумма.
 */
export function parseRub(input: string): number | null {
  const cleaned = input.replace(/[\s\u00A0\u202F₽рРrR.]*$/u, "").replace(/[\s\u00A0\u202F]/g, "");
  if (!cleaned || /[^\d.,]/.test(cleaned)) return null;
  // Запятая — десятичный разделитель. Точка — разделитель разрядов, если после неё ровно три цифры, иначе десятичный.
  let text = cleaned;
  if (text.includes(",")) text = text.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(text)) text = text.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

export type Progress = { saved: number; left: number; percent: number; done: boolean };

/** Сколько накоплено, сколько осталось и процент (0–100, без округления вверх до 100 раньше времени). */
export function goalProgress(price: number, saved: number): Progress {
  const left = Math.max(0, Math.round((price - saved) * 100) / 100);
  const done = price > 0 && saved >= price;
  const percent = price <= 0 ? 0 : done ? 100 : Math.min(99, Math.floor((saved / price) * 100));
  return { saved, left, percent, done };
}

/** Какие вехи (25, 50, 75, 100) пересечены при смене процента. */
export function crossedMilestones(before: number, after: number): number[] {
  return [25, 50, 75, 100].filter((m) => before < m && after >= m);
}

/** Целых недель до срока (не меньше 1), либо null, если срока нет или он прошёл. */
export function weeksLeft(deadline: string | null, today: string): number | null {
  if (!deadline || deadline < today) return null;
  const days = Math.round((Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return Math.max(1, Math.ceil(days / 7));
}

/** Сколько откладывать в неделю, чтобы успеть к сроку (округление вверх до рубля). */
export function requiredPerWeek(left: number, deadline: string | null, today: string): number | null {
  const weeks = weeksLeft(deadline, today);
  if (weeks === null || left <= 0) return null;
  return Math.ceil(left / weeks);
}

export type Contribution = { amount: number; day: string };

/** Средний взнос в неделю за последние `days` дней (по календарю, а не по числу взносов). */
export function weeklyPace(contributions: Contribution[], today: string, days = 28): number {
  const from = addDays(today, -(days - 1));
  const sum = contributions.filter((c) => c.day >= from && c.day <= today).reduce((s, c) => s + c.amount, 0);
  return (sum / days) * 7;
}

/** Дата, когда цель будет достигнута при темпе perWeek (рублей в неделю). null, если темп нулевой или цель достигнута. */
export function finishDate(left: number, perWeek: number, today: string): string | null {
  if (left <= 0 || perWeek <= 0) return null;
  return addDays(today, Math.ceil((left / perWeek) * 7));
}

/** Сколько рублей в неделю даёт план «по N ₽ в неделю или в месяц». */
export function planPerWeek(amount: number | null, period: "week" | "month" | null): number {
  if (!amount || !period) return 0;
  return period === "week" ? amount : (amount * 12) / 52;
}
