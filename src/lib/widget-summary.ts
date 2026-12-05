import { listEvents } from "@/services/calendar";
import { loadHabitData } from "@/services/habits";
import { loadWeekData } from "@/services/insights";
import { listTodos } from "@/services/todos";
import { loadMoodsForDay, loadMoodsSince } from "@/services/moods";
import { moodOf } from "@/lib/moods";
import { expandEvents } from "@/utils/calendar";
import { addDays, todayISO } from "@/utils/days";
import { dueToday } from "@/utils/habit-stats";
import { overallStreak, pairOverallStreak } from "@/utils/habit-overview";
import { parseTodoTitle } from "@/utils/todo-title";
import { featureOn } from "@/utils/features";
import type { Couple, Profile } from "@/types";

import { tr } from "@/lib/i18n/tr";
export type WidgetMood = { emoji: string; label: string };
export type WidgetSummary = {
  names: string;
  start: string;
  /** «Мы вместе»: привычки на сегодня и ближайшее событие. */
  habits: { date: string; left: number; total: number } | null;
  event: { date: string; title: string } | null;
  /** «Огонёк»: общая серия дней с отметками привычек. */
  streak: { date: string; days: number; doneToday: boolean } | null;
  /** «Дела»: невыполненные, ваши и общие, ближайшие по сроку первыми. */
  todos: { date: string; open: number; items: { title: string; due: string | null }[] } | null;
  /** «Календарь»: ближайшие события (время null — на весь день). */
  events: { date: string; time: string | null; title: string }[];
  /** «Настроение»: отметки на сегодня. */
  mood: { date: string; partnerName: string; me: WidgetMood | null; partner: WidgetMood | null } | null;
  /** «Итоги недели» за последние 7 дней (ваши цифры). */
  week: { date: string; habitsMe: number | null; habitsPartner: number | null; todosDone: number; moods: number; gratitude: number } | null;
};

const MAX_ROWS = 6;

/** Часть сводки не должна ломать остальные: если что-то не загрузилось, виджет просто покажет прошлое или пустоту. */
async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try { return await fn(); } catch { return null; }
}

const asMood = (id: string | undefined): WidgetMood | null => {
  const m = moodOf(id);
  return m ? { emoji: m.emoji, label: m.label } : null;
};

/** Сводка для виджетов на главном экране. Считается на телефоне при открытии приложения и при изменениях у пары. */
export async function buildWidgetSummary(couple: Couple, me: Profile, partner: Profile | null): Promise<WidgetSummary> {
  const today = todayISO();
  const summary: WidgetSummary = {
    names: partner ? `${me.display_name} ♥ ${partner.display_name}` : me.display_name,
    start: couple.start_date,
    habits: null, event: null, streak: null, todos: null, events: [], mood: null, week: null,
  };

  const habitsOn = featureOn(couple, "habits");
  const todosOn = featureOn(couple, "todos");

  await Promise.all([
    // Привычки на сегодня и общая серия
    safe(async () => {
      if (!habitsOn) return;
      const data = await loadHabitData(couple.id);
      if (data.failed || data.marksFailed) return;
      const setOf = (habitId: string, uid: string) => new Set(data.checkins.filter((c) => c.habit_id === habitId && c.user_id === uid).map((c) => c.day));
      let total = 0, left = 0;
      for (const h of data.habits.filter((x) => x.scope === "shared" || x.owner_id === me.id)) {
        const mine = setOf(h.id, me.id);
        if (!dueToday(h, mine, today).due) continue;
        total++;
        if (!mine.has(today)) left++;
      }
      summary.habits = { date: today, left, total };
      const myDays = new Set(data.checkins.filter((c) => c.user_id === me.id).map((c) => c.day));
      const partnerDays = partner ? new Set(data.checkins.filter((c) => c.user_id === partner.id).map((c) => c.day)) : null;
      const days = partnerDays ? pairOverallStreak(myDays, partnerDays, today) : overallStreak(myDays, today).current;
      summary.streak = { date: today, days, doneToday: myDays.has(today) };
    }),

    // Дела
    safe(async () => {
      if (!todosOn) return;
      const open = (await listTodos(couple.id))
        .filter((t) => !t.done_at && (t.assignee_id === null || t.assignee_id === me.id))
        .sort((a, b) => (a.due_day ?? "9999").localeCompare(b.due_day ?? "9999") || (a.sort_order ?? 0) - (b.sort_order ?? 0));
      summary.todos = { date: today, open: open.length, items: open.slice(0, MAX_ROWS).map((t) => ({ title: parseTodoTitle(t.title).cleanTitle || t.title, due: t.due_day })) };
    }),

    // Календарь на две недели вперёд
    safe(async () => {
      const to = addDays(today, 14);
      const list = expandEvents(await listEvents(couple.id, today, to), today, to)
        .filter((e) => e.end_day >= today)
        .map((e) => ({ date: e.start_day < today ? today : e.start_day, time: e.start_day < today ? null : e.start_time ?? null, title: e.title }))
        .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
      summary.events = list.slice(0, MAX_ROWS);
      if (list[0]) summary.event = { date: list[0].date, title: list[0].title };
    }),

    // Настроение сегодня
    safe(async () => {
      const rows = await loadMoodsForDay(couple.id, today);
      if (!rows) return;
      summary.mood = {
        date: today,
        partnerName: partner?.display_name ?? tr("couple-hero.7"),
        me: asMood(rows.find((r) => r.user_id === me.id)?.mood),
        partner: partner ? asMood(rows.find((r) => r.user_id === partner.id)?.mood) : null,
      };
    }),

    // Итоги недели
    safe(async () => {
      const from = addDays(today, -6);
      const [week, moodRows] = await Promise.all([loadWeekData(couple.id, from), loadMoodsSince(couple.id, from)]);
      const planOf = (h: { week_days?: number[] | null; per_week?: number | null }) => (h.per_week ? h.per_week : h.week_days?.length ? h.week_days.length : 7);
      const pct = (uid: string | undefined) => {
        if (!uid) return null;
        const mine = week.habits.filter((h) => h.scope === "shared" || h.owner_id === uid);
        if (!mine.length) return null;
        let planned = 0, made = 0;
        for (const h of mine) {
          const plan = planOf(h);
          const doneDays = new Set(week.marks.filter((m) => m.user_id === uid && m.habit_id === h.id).map((m) => m.day)).size;
          planned += plan; made += Math.min(plan, doneDays);
        }
        return Math.round((made / planned) * 100);
      };
      summary.week = {
        date: today,
        habitsMe: habitsOn ? pct(me.id) : null,
        habitsPartner: habitsOn ? pct(partner?.id) : null,
        todosDone: week.todos.filter((t) => t.done_by === me.id).length,
        moods: moodRows.filter((m) => m.user_id === me.id).length,
        gratitude: week.gratitude.filter((g) => g.user_id === me.id).length,
      };
    }),
  ]);

  return summary;
}
