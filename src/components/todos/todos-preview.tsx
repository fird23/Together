"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Check, Plus } from "lucide-react";
import { Illustration } from "@/components/ui/illustrations";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useRealtime } from "@/hooks/use-realtime";
import { genericError } from "@/lib/errors";
import { addTodo, listTodos, setTodoDone } from "@/services/todos";
import { addDays, todayISO } from "@/utils/days";
import { parseTodoTitle } from "@/utils/todo-title";
import { cn } from "@/utils/cn";
import { colorHex } from "@/utils/calendar";
import type { Todo } from "@/types";
import { useLoad } from "@/hooks/use-load";

import { tr, currentLocale } from "@/lib/i18n/tr";
const LIMIT = 5;

/** Короткий список дел для главной: ближайшие дела, быстрое добавление и ссылка на весь список. */
export function TodosPreview() {
  const { couple, profile, partner } = useWorkspace();
  const [items, setItems] = useState<Todo[] | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!couple) return;
    try { setItems(await listTodos(couple.id)); setError(""); }
    catch (e) { setItems((prev) => prev ?? []); setError(e instanceof Error ? e.message : genericError()); }
  }, [couple]);
  useLoad(load);
  useRealtime("todos", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });

  if (!couple || !profile) return null;
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const partnerName = partner?.display_name ?? tr("couple-hero.7");
  const active = (items ?? []).filter((t) => !t.done_at).sort((a, b) => (a.due_day ?? "9999").localeCompare(b.due_day ?? "9999") || b.created_at.localeCompare(a.created_at));
  const shown = active.slice(0, LIMIT);
  const who = (id: string | null) => (id === null ? tr("habit-detail.4") : id === profile.id ? tr("memories-card.7") : partnerName);

  async function run(task: () => Promise<void>) {
    setError("");
    try { await task(); await load(); } catch (e) { setError(e instanceof Error ? e.message : genericError()); }
  }
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !couple || !profile) return;
    const text = title;
    setTitle("");
    void run(() => addTodo({ coupleId: couple.id, userId: profile.id, title: text, assigneeId: null, dueDay: null }));
  };
  const complete = (t: Todo) => {
    setItems((old) => (old ?? []).map((x) => (x.id === t.id ? { ...x, done_at: new Date().toISOString(), done_by: profile!.id } : x)));
    void run(() => setTodoDone(t.id, profile!.id, true));
  };

  return (
    <section className="dashboard-card dash-preview">
      <form onSubmit={add} className="dash-quick-add">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={tr("todos-preview.1")} aria-label={tr("quick-actions.4")} className="hb-input" />
        <button disabled={!title.trim()} aria-label={tr("todos-preview.2")}><Plus size={18} /></button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {items === null ? (
        <p className="mt-3 text-sm text-ink-soft">{tr("hero-photo-settings.18")}</p>
      ) : shown.length === 0 ? (
        <div className="dash-preview-empty"><Illustration kind="todos" className="h-20 w-28" /><p>{tr("todos-preview.3")}</p></div>
      ) : (
        <ul className="dash-todo-list">
          {shown.map((t) => {
            const overdue = t.due_day !== null && t.due_day < today;
            return (
              <li key={t.id}>
                <button type="button" onClick={() => complete(t)} className="hb-check" aria-label={tr("todos-preview.4", { title: t.title })}><Check size={14} className="opacity-0" /></button>
                {t.color && <i className="dash-todo-dot" style={{ background: colorHex(t.color) }} aria-hidden="true" />}
                <span className="dash-todo-title">
                  <strong>{parseTodoTitle(t.title).cleanTitle}</strong>
                  {(parseTodoTitle(t.title).comment || parseTodoTitle(t.title).subtasks.length > 0) && (
                    <small className="dash-todo-details">
                      {parseTodoTitle(t.title).comment && <span>{tr("todos-preview.5", { comment: parseTodoTitle(t.title).comment })}</span>}
                      {parseTodoTitle(t.title).subtasks.length > 0 && <span>{tr("todos-preview.6", { length: parseTodoTitle(t.title).subtasks.filter((item) => item.done).length, length2: parseTodoTitle(t.title).subtasks.length })}</span>}
                    </small>
                  )}
                </span>
                <span className="dash-todo-meta">
                  <em>{who(t.assignee_id)}</em>
                  {t.due_day && <b className={cn(overdue && "overdue")}><CalendarDays size={11} />{t.due_day === today ? tr("calendar-toolbar.3") : t.due_day === tomorrow ? tr("upcoming-dates.1") : new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${t.due_day}T00:00:00Z`)).replace(".", "")}</b>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <Link href="/todos" className="calendar-open-link">{active.length > LIMIT ? tr("todos-preview.7", { v: active.length - LIMIT }) : tr("calendar-selected-panel.10")} <ArrowUpRight size={14} /></Link>
    </section>
  );
}
