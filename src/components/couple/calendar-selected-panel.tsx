"use client";

import type { MouseEvent as ReactMouseEvent } from "react";
import { Check, ChevronRight, ListChecks, Pencil, Plus, Trash2, User } from "lucide-react";
import { Illustration } from "@/components/ui/illustrations";
import { cleanTodoTitle } from "@/utils/todo-title";
import { colorHex, timeRange } from "@/utils/calendar";
import { pluralRu } from "@/utils/days";
import { DAY_FORMS, evStyle, longDate, rangeLabel } from "@/utils/calendar-format";
import { useWorkspace } from "@/components/providers/workspace-provider";
import type { CalendarEvent, Todo } from "@/types";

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
};

export function CalendarSelectedPanel({ selStart, selEnd, selCount, events: selectedEvents, todos: selectedTodos, onAdd, onEdit, onRemove, onToggleTodo, onOpenTodos, onEventContext }: Props) {
  const { profile, partner } = useWorkspace();

  const getAuthorName = (createdBy?: string) => {
    if (!createdBy) return null;
    if (profile && createdBy === profile.id) return "Вы";
    if (partner && createdBy === partner.id) return partner.display_name || "Партнёр";
    return null;
  };

  return (
    <section className="dashboard-card cal-selected">
      <div className="cal-selected-head">
        <div>
          <p className="cal-selected-title">{selCount === 1 ? longDate(selStart) : `${rangeLabel(selStart, selEnd)}`}</p>
          {selCount > 1 && <p className="cal-selected-sub">Выбрано {selCount} {pluralRu(selCount, DAY_FORMS)}</p>}
        </div>
        <button type="button" className="cal-add" onClick={() => onAdd()}><Plus size={15} /> Добавить пометку</button>
      </div>
      {selectedEvents.length === 0 && selectedTodos.length === 0 ? (
        <div className="cal-empty"><Illustration kind="calendar" className="mx-auto h-20 w-28" /><p>На {selCount === 1 ? "этот день" : "эти дни"} пока ничего нет.</p></div>
      ) : (
        <ul className="cal-list">
          {selectedEvents.map((e) => {
            const author = getAuthorName(e.created_by);
            return (
              <li key={`ev-${e.id}`} className="cal-item" style={evStyle(colorHex(e.color))} onContextMenu={(evt) => onEventContext(evt, e)}>
                <span className="cal-item-dot" />
                <div className="cal-item-content">
                  <div className="flex items-center gap-2">
                    <p className="cal-item-title">{e.title}</p>
                    {author && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-normal text-ink-muted bg-sand-100/80 px-1.5 py-0.5 rounded-md">
                        <User size={10} /> {author}
                      </span>
                    )}
                  </div>
                  {e.note && <p className="cal-item-note">{e.note}</p>}
                  {e.start_time && <p className="cal-item-time">{timeRange(e.start_time, e.end_time)}</p>}
                </div>
                <div className="cal-item-actions">
                  <button type="button" title="Изменить" onClick={() => onEdit(e)}><Pencil size={14} /></button>
                  <button type="button" title="Удалить" onClick={() => onRemove(e)}><Trash2 size={14} /></button>
                </div>
              </li>
            );
          })}
          {selectedTodos.map((t) => (
            <li key={`todo-${t.id}`} className="cal-item cal-item-todo">
              <button type="button" className={`cal-todo-check ${t.done_at ? "done" : ""}`} onClick={() => onToggleTodo(t)}>
                {t.done_at && <Check size={12} />}
              </button>
              <div className="cal-item-content" onClick={onOpenTodos}>
                <p className={`cal-item-title ${t.done_at ? "line-through text-ink-muted" : ""}`}>{cleanTodoTitle(t.title)}</p>
                <p className="cal-item-sub font-medium text-accent-700">Из списка дел</p>
              </div>
              <button type="button" className="cal-item-link" onClick={onOpenTodos} title="Открыть в Делах"><ChevronRight size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}