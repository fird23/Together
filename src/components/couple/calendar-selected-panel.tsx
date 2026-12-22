"use client";

import type { MouseEvent as ReactMouseEvent } from "react";
import { Check, ChevronRight, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { Illustration } from "@/components/ui/illustrations";
import { cleanTodoTitle } from "@/utils/todo-title";
import { colorHex, timeRange } from "@/utils/calendar";
import type { EventAuthor } from "@/utils/calendar";
import { pluralRu } from "@/utils/days";
import { DAY_FORMS, evStyle, longDate, rangeLabel, shortDate } from "@/utils/calendar-format";
import type { CalendarEvent, Todo } from "@/types";

import { tr } from "@/lib/i18n/tr";
type Props = {
  selStart: string;
  selEnd: string;
  selCount: number;
  events: CalendarEvent[];
  todos: Todo[];
  onAdd: () => void;
  onEdit: (event: CalendarEvent) => void;
  onRemove: (event: CalendarEvent) => void;
  onToggleTodo: (todo: Todo) => void;
  onOpenTodos: () => void;
  onEventContext: (e: ReactMouseEvent, event: CalendarEvent) => void;
  authorOf: (event: CalendarEvent) => EventAuthor | null;
  /** Выбранные события (режим выбора нескольких). */
  picked?: ReadonlySet<string>;
};

/** Список пометок и дел за выбранные дни под месячной сеткой. */
export function CalendarSelectedPanel({ selStart, selEnd, selCount, events: selectedEvents, todos: selectedTodos, onAdd, onEdit, onRemove, onToggleTodo, onOpenTodos, onEventContext, authorOf, picked }: Props) {
  return (
    <section className="dashboard-card cal-selected">
      <div className="cal-selected-head">
        <div>
          <p className="cal-selected-title">{selCount === 1 ? longDate(selStart) : `${rangeLabel(selStart, selEnd)}`}</p>
          {selCount > 1 && <p className="cal-selected-sub">{tr("calendar-selected-panel.1", { selCount, v: pluralRu(selCount, DAY_FORMS) })}</p>}
        </div>
        <button type="button" className="cal-add" onClick={() => onAdd()}><Plus size={15} /> {tr("calendar-selected-panel.2")}</button>
      </div>
      {selectedEvents.length === 0 && selectedTodos.length === 0 ? (
        <div className="cal-empty"><Illustration kind="calendar" className="mx-auto h-20 w-28" /><p>{selCount === 1 ? tr("calendar.emptyDay") : tr("calendar.emptyDays")}</p></div>
      ) : (
        <ul className="cal-list">
          {selectedTodos.map((t) => (
            <li key={`todo:${t.id}`} className={`cal-todo-row ${t.done_at ? "is-done" : ""}`} style={evStyle(colorHex(t.color ?? "gray"))}>
              <button type="button" className={`cal-todo-check ${t.done_at ? "checked" : ""}`} onClick={() => onToggleTodo(t)} aria-pressed={Boolean(t.done_at)} aria-label={t.done_at ? tr("calendar-selected-panel.7") : tr("calendar-selected-panel.8")}>{t.done_at ? <Check size={14} /> : null}</button>
              <div><strong>{cleanTodoTitle(t.title)}</strong><small><ListChecks size={11} className="inline" aria-hidden /> {tr("calendar-selected-panel.9", { v: shortDate(t.due_day!) })}</small></div>
              <span><button type="button" onClick={() => onOpenTodos()} aria-label={tr("calendar-selected-panel.10")}><ChevronRight size={15} /></button></span>
            </li>
          ))}
          {selectedEvents.map((ev) => (
            <li key={`${ev.id}:${ev.start_day}`} className={picked?.has(ev.id) ? "is-picked" : undefined} style={evStyle(colorHex(ev.color))} onContextMenu={(e) => onEventContext(e, ev)}>
              <i aria-hidden="true" />
              <div><strong>{ev.title}</strong><small>{ev.repeat && ev.repeat !== "none" ? "↻ " : ""}{rangeLabel(ev.start_day, ev.end_day)}{timeRange(ev) ? ` · ${timeRange(ev)}` : ""}{ev.note ? ` · ${ev.note}` : ""}{authorOf(ev) ? tr("calendar-selected-panel.11", { name: authorOf(ev)!.name }) : ""}</small></div>
              <span>
                <button type="button" onClick={() => onEdit(ev)} aria-label={tr("calendar-selected-panel.12", { title: ev.title })}><Pencil size={14} /></button>
                <button type="button" className="danger" onClick={() => onRemove(ev)} aria-label={tr("calendar-selected-panel.13", { title: ev.title })}><Trash2 size={14} /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
