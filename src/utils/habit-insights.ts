import { addDays } from "@/utils/days";
import { lazyI18n } from "@/lib/i18n/lazy";
import { tr } from "@/lib/i18n/tr";
import { MILESTONES } from "@/utils/habit-overview";
import { completionRate, diffDays, isScheduled, isoWeekday, scheduleKind, weekStart, type Schedule } from "@/utils/habit-stats";

/**
 * Выводы по привычке: не «сколько всего отметок», а как идут дела, что изменилось и где провалы.
 * Все функции чистые и принимают день «сегодня», поэтому их легко проверять тестами.
 */

/** Названия дней недели в именительном падеже (пн = 0): для фраз «Лучше всего получается: пятница». */
export const WEEKDAY_NAMES = lazyI18n(() => [tr("habit-stats-panel.1"), tr("habit-stats-panel.2"), tr("habit-stats-panel.3"), tr("habit-stats-panel.4"), tr("habit-stats-panel.5"), tr("habit-stats-panel.6"), tr("habit-stats-panel.7")]);

/** С какого дня привычка существует для статистики: раньше из даты создания и первой отметки. */
export function startDay(createdAt: string | null | undefined, done: Set<string>): string | null {
  const first = [...done].sort()[0] ?? null;
  const created = createdAt ? createdAt.slice(0, 10) : null;
  if (first && created) return first < created ? first : created;
  return first ?? created;
}

export type Trend = { current: number; previous: number | null; delta: number | null };

/** Выполнение за последние `days` дней и за предыдущие `days` дней. Если привычке меньше полутора периодов, сравнения нет. */
export function periodTrend(s: Schedule, done: Set<string>, today: string, days: number, start: string | null): Trend {
  const current = completionRate(s, done, today, days);
  const prevEnd = addDays(today, -days);
  const enough = start !== null && start <= addDays(prevEnd, -Math.floor(days / 2));
  const previous = enough ? completionRate(s, done, prevEnd, days) : null;
  return { current, previous, delta: previous === null ? null : current - previous };
}

export type WeekdayStat = { planned: number; made: number; rate: number | null };

/** По каждому дню недели (пн = 0): сколько раз привычку нужно было выполнить и сколько раз выполнили. rate: null, если данных мало (меньше 3 раз). */
export function weekdayStats(s: Schedule, done: Set<string>, today: string, days: number, start: string | null): WeekdayStat[] {
  const out: WeekdayStat[] = Array.from({ length: 7 }, () => ({ planned: 0, made: 0, rate: null }));
  const kind = scheduleKind(s);
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    if (start && d < start) break;
    const wasDone = done.has(d);
    if (d === today && !wasDone) continue; // сегодняшний день ещё не закончился
    const slot = out[isoWeekday(d) - 1];
    if (kind === "count" || isScheduled(s, d) || wasDone) slot.planned++;
    if (wasDone) slot.made++;
  }
  return out.map((slot) => ({ ...slot, rate: slot.planned >= 3 ? Math.round((slot.made / slot.planned) * 100) : null }));
}

/** Самый удачный и самый слабый день недели. Слабый называем, только если он заметно хуже остальных. */
export function bestAndWeakest(stats: WeekdayStat[]): { best: number | null; weakest: number | null } {
  const rated = stats.map((st, i) => ({ i, rate: st.rate })).filter((x): x is { i: number; rate: number } => x.rate !== null);
  if (rated.length < 2) return { best: null, weakest: null };
  const best = rated.reduce((a, b) => (b.rate > a.rate ? b : a));
  const worst = rated.reduce((a, b) => (b.rate < a.rate ? b : a));
  return { best: best.rate > 0 ? best.i : null, weakest: worst.rate <= 70 && best.rate - worst.rate >= 20 ? worst.i : null };
}

export type WeekBar = { start: string; made: number; target: number; rate: number; lived: boolean };

/** Недели: сколько отметок и сколько нужно по расписанию. lived: привычка в эту неделю уже существовала. */
export function weekBars(s: Schedule, done: Set<string>, today: string, weeks: number, start: string | null): WeekBar[] {
  const kind = scheduleKind(s);
  const target = kind === "count" ? s.per_week ?? 1 : kind === "days" ? (s.week_days ?? []).length : 7;
  const firstWeek = addDays(weekStart(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, i) => {
    const from = addDays(firstWeek, i * 7);
    let made = 0;
    for (let k = 0; k < 7; k++) if (done.has(addDays(from, k))) made++;
    const lived = start !== null && addDays(from, 6) >= start;
    return { start: from, made, target, rate: target > 0 ? Math.min(100, Math.round((made / target) * 100)) : 0, lived };
  });
}

/** Сколько дней назад была последняя отметка (0 — сегодня). null: отметок нет. */
export function daysSinceLast(done: Set<string>, today: string): number | null {
  let last: string | null = null;
  for (const d of done) if (d <= today && (last === null || d > last)) last = d;
  return last === null ? null : diffDays(last, today);
}

/**
 * Среднее число отметок в неделю за последние `weeks` недель. Учитываются только недели, когда привычка уже была,
 * а текущая неделя не считается, пока она не закончилась (если есть полные недели).
 */
export function averagePerWeek(done: Set<string>, today: string, weeks: number, start: string | null): number {
  const lived = weekBars({}, done, today, weeks, start).filter((b) => b.lived);
  const bars = lived.length > 1 ? lived.filter((b) => b.start !== weekStart(today)) : lived;
  if (bars.length === 0) return 0;
  return Math.round((bars.reduce((a, b) => a + b.made, 0) / bars.length) * 10) / 10;
}

/** Сколько осталось до ближайшей медали серии. */
export function milestoneProgress(streak: number): { next: number; left: number; from: number; percent: number } | null {
  const next = MILESTONES.find((m) => m > streak);
  if (!next) return null;
  const from = [...MILESTONES].reverse().find((m) => m <= streak) ?? 0;
  return { next, left: next - streak, from, percent: Math.round(((streak - from) / (next - from)) * 100) };
}

export type NumberStats = { total: number; activeDays: number; average: number; record: { day: string; value: number } | null; hitDays: number };

/** Итоги по привычке с числами: сумма, в среднем за день с записью, рекорд и сколько раз достигнута норма. */
export function numberStats(values: { day: string; value: number }[], target: number | null | undefined): NumberStats {
  const rows = values.filter((v) => v.value > 0);
  const total = rows.reduce((a, v) => a + v.value, 0);
  const record = rows.reduce<NumberStats["record"]>((best, v) => (!best || v.value > best.value ? { day: v.day, value: v.value } : best), null);
  return {
    total,
    activeDays: rows.length,
    average: rows.length ? Math.round((total / rows.length) * 10) / 10 : 0,
    record,
    hitDays: target ? rows.filter((v) => v.value >= target).length : 0,
  };
}
