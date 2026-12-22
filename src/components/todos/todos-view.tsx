"use client";

import { useCallback, useState } from "react";
import { AddTrigger } from "@/components/ui/add-trigger";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { PageHeader } from "@/components/layout/page-header";
import { Illustration } from "@/components/ui/illustrations";
import { FeatureOff } from "@/components/ui/feature-off";
import { Modal } from "@/components/ui/modal";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useRealtime } from "@/hooks/use-realtime";
import { genericError } from "@/lib/errors";
import { addTodo, listTodos, removeTodo, setTodoDone, setTodoOrder, updateTodo } from "@/services/todos";
import { addDays, todayISO } from "@/utils/days";
import { TodoRow } from "@/components/todos/todo-row";
import { TodoAddForm, type NewTodoValues } from "@/components/todos/todo-add-form";
import { EditForm, type Who } from "@/components/todos/todo-edit-form";
import { parseTodoTitle, encodeTodoTitle } from "@/utils/todo-title";
import { featureOn } from "@/utils/features";
import type { Todo } from "@/types";
import { useLoad } from "@/hooks/use-load";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { LoadingState } from "@/components/ui/spinner";
import { useOpenOnHash } from "@/hooks/use-open-on-hash";
import { useConfirm } from "@/hooks/use-confirm";
type Filter = "all" | Who;

const shortDate = (iso: string) => 
  new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${iso}T00:00:00Z`))
    .replace(".", "");

export function TodosView() {
  const { couple, profile, partner } = useWorkspace();
  const { confirm, confirmDialog } = useConfirm();
  const [items, setItems] = useState<Todo[] | null>(null);
  
  const [tab, setTab] = useState<"active" | "done">("active");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Todo | null>(null);
  const [expandedTodoIds, setExpandedTodoIds] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  // На телефоне форма «Новое дело» спрятана за одной кнопкой; на компьютере она всегда на виду
  const [adding, setAdding] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const load = useCallback(async () => {
    if (!couple) return;
    try { setItems(await listTodos(couple.id)); setError(""); }
    catch (e) { setItems((prev) => prev ?? []); setError(e instanceof Error ? e.message : genericError()); }
  }, [couple]);
  useLoad(load);
  // /todos#new (кнопка «+» в нижней панели) сразу открывает форму
  useOpenOnHash("#new", useCallback(() => setAdding(true), []));
  useRealtime("todos", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });

  if (!couple || !profile) return null;
  if (!featureOn(couple, "todos")) return <FeatureOff kind="todos" title={tr("admin-overview.8")} />;

  const partnerName = partner?.display_name ?? tr("couple-hero.7");
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const nameOf = (id: string | null) => (id === null ? tr("habit-detail.4") : id === profile.id ? tr("memories-card.7") : partnerName);
  const dueLabel = (iso: string) => (iso === today ? tr("calendar-toolbar.3") : iso === tomorrow ? tr("upcoming-dates.1") : shortDate(iso));
  const whoOf = (t: Todo): Who => (t.assignee_id === null ? "both" : t.assignee_id === profile.id ? "me" : "partner");
  const assigneeId = (w: Who) => (w === "both" ? null : w === "me" ? profile.id : partner?.id ?? null);

  // Ручной порядок (sort_order, миграция 022); без него — новые сверху, как раньше.
  const defaultSorter = (a: Todo, b: Todo) =>
    a.sort_order !== undefined && b.sort_order !== undefined ? a.sort_order - b.sort_order : b.created_at.localeCompare(a.created_at);

  const all = (items ?? []).filter((t) => filter === "all" || whoOf(t) === filter);
  const active = all.filter((t) => !t.done_at).sort(defaultSorter);
  const done = all.filter((t) => t.done_at).sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""));
  const shown = tab === "active" ? active : done;
  const canReorder = tab === "active" && (items ?? []).some((t) => typeof t.sort_order === "number");

  /** Новое место дела: между соседями (среднее их значений). Если места почти не осталось, перенумеровываем весь список. */
  async function onDragEnd({ active: dragged, over }: DragEndEvent) {
    if (!over || dragged.id === over.id) return;
    const from = active.findIndex((t) => t.id === dragged.id), to = active.findIndex((t) => t.id === over.id);
    if (from < 0 || to < 0) return;
    const next = arrayMove(active, from, to);
    const moved = next[to], before = next[to - 1], after = next[to + 1];
    const b = before?.sort_order, a = after?.sort_order;
    const gapTooSmall = b !== undefined && a !== undefined && Math.abs(a - b) < 1e-6;
    setError("");
    try {
      if (gapTooSmall) {
        const full = (items ?? []).filter((t) => !t.done_at).sort(defaultSorter).filter((t) => t.id !== moved.id);
        const at = before ? full.findIndex((t) => t.id === before.id) + 1 : 0;
        full.splice(at, 0, moved);
        setItems((prev) => prev?.map((t) => { const i = full.findIndex((x) => x.id === t.id); return i >= 0 ? { ...t, sort_order: i * 1024 } : t; }) ?? prev);
        await Promise.all(full.map((t, i) => setTodoOrder(t.id, i * 1024)));
      } else {
        const value = b !== undefined && a !== undefined ? (a + b) / 2 : b !== undefined ? b + 1 : a !== undefined ? a - 1 : 0;
        setItems((prev) => prev?.map((t) => (t.id === moved.id ? { ...t, sort_order: value } : t)) ?? prev);
        await setTodoOrder(moved.id, value);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : genericError());
      await load();
    }
  }
  
  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: tr("calendar-toolbar.7") }, { id: "me", label: tr("calendar-toolbar.8") }, ...(partner ? [{ id: "partner" as Filter, label: partnerName }] : []), { id: "both", label: tr("habit-detail.4") },
  ];

  async function run(task: () => Promise<void>) {
    setError("");
    try { await task(); await load(); } catch (e) { setError(e instanceof Error ? e.message : genericError()); }
  }

  async function addNewTodo(v: NewTodoValues): Promise<boolean> {
    let saved = false;
    await run(async () => {
      await addTodo({ coupleId: couple!.id, userId: profile!.id, title: encodeTodoTitle(v.title, v.comment, v.subtasks), assigneeId: assigneeId(v.who), dueDay: v.due || null, color: v.color });
      saved = true;
    });
    return saved;
  }

  const toggle = (t: Todo) => {
    const nowDone = !t.done_at;
    setItems((old) => (old ?? []).map((x) => (x.id === t.id ? { ...x, done_at: nowDone ? new Date().toISOString() : null, done_by: nowDone ? profile!.id : null } : x)));
    void run(() => setTodoDone(t.id, profile!.id, nowDone));
  };

  const toggleSubtask = (todo: Todo, subtaskId: string) => {
    const { cleanTitle, comment: c, subtasks: s } = parseTodoTitle(todo.title);
    const updatedSubtasks = s.map((st) => (st.id === subtaskId ? { ...st, done: !st.done } : st));
    const newEncoded = encodeTodoTitle(cleanTitle, c, updatedSubtasks);

    setItems((old) => (old ?? []).map((x) => (x.id === todo.id ? { ...x, title: newEncoded } : x)));
    void run(() => updateTodo(todo.id, { title: newEncoded, assigneeId: todo.assignee_id, dueDay: todo.due_day, color: todo.color }));
  };

  const remove = async (t: Todo) => {
    const { cleanTitle } = parseTodoTitle(t.title);
    if (await confirm({ title: tr("todos-view.1", { cleanTitle }) })) void run(() => removeTodo(t.id));
  };
  
  const clearDone = async () => {
    if (!(await confirm({ title: tr("todos-view.2", { length: done.length }) }))) return;
    void run(async () => { await Promise.all(done.map((t) => removeTodo(t.id))); });
  };

  const toggleExpand = (id: string) => {
    setExpandedTodoIds((prev) => ({ ...prev, [id]: !prev[id] }))
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={tr("dashboard-view.16")} description={tr("todos-view.3")} />

      {!adding && <AddTrigger label={tr("todo.new.submit")} hint={tr("todo.new.placeholder")} onClick={() => setAdding(true)} />}
      {adding && (
        <div className="todo-add-panel">
          {/* На телефоне форма сворачивается после добавления, на компьютере остаётся открытой для следующего дела */}
          <TodoAddForm hasPartner={Boolean(partner)} partnerName={partnerName} onAdd={addNewTodo} open={adding} onAdded={() => { if (window.matchMedia("(max-width: 639px)").matches) setAdding(false); }} onClose={() => setAdding(false)} />
        </div>
      )}

      {/* Панель вкладок и фильтров */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:mt-8">
        <div className="wishlist-tabs mb-0" role="tablist">
          <button role="tab" aria-selected={tab === "active"} className={tab === "active" ? "active" : ""} onClick={() => setTab("active")}>{tr("todos-view.4")} <span>{active.length}</span></button>
          <button role="tab" aria-selected={tab === "done"} className={tab === "done" ? "active" : ""} onClick={() => setTab("done")}>{tr("dashboard-view.41")} <span>{done.length}</span></button>
        </div>

        <div className="todo-filters self-end sm:self-auto" role="group" aria-label={tr("todos-view.5")}>
          {filters.map((f) => <button type="button" key={f.id} aria-pressed={filter === f.id} className={filter === f.id ? "active" : ""} onClick={() => setFilter(f.id)}>{f.label}</button>)}
        </div>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      {items === null ? (
        <LoadingState />
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center rounded-card border border-dashed border-sand-300 px-5 py-10 text-center text-sm leading-relaxed text-ink-faint">
          <Illustration kind="todos" />
          <p className="mt-2">{filter !== "all" ? tr("todos-view.6") : tab === "active" ? tr("todos-preview.3") : tr("todos-view.7")}</p>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => void onDragEnd(e)}>
        <SortableContext items={shown.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2">
          {shown.map((t) => (
            <TodoRow
              key={t.id} todo={t} today={today} canReorder={canReorder} expanded={expandedTodoIds[t.id] ?? true}
              nameOf={nameOf} dueLabel={dueLabel}
              onToggle={toggle} onToggleSubtask={toggleSubtask} onToggleExpand={toggleExpand} onEdit={setEditing} onRemove={remove}
            />
          ))}
        </ul>
        </SortableContext>
        </DndContext>
      )}
      {tab === "done" && done.length > 0 && <button type="button" onClick={clearDone} className="mt-4 text-sm font-medium text-ink-soft underline underline-offset-4 hover:text-danger">{tr("todos-view.8")}</button>}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={tr("todos-view.9")}>
        {editing && <EditForm key={editing.id} todo={editing} who={whoOf(editing)} partnerName={partnerName} hasPartner={Boolean(partner)}
          onCancel={() => setEditing(null)}
          onSave={async (value) => { 
            const encodedTitle = encodeTodoTitle(value.title, value.comment, value.subtasks);
            await run(() => updateTodo(editing.id, { title: encodedTitle, assigneeId: assigneeId(value.who), dueDay: value.due || null, color: value.color })); 
            setEditing(null); 
          }} />}
      </Modal>
      {confirmDialog}
    </div>
  );
}
