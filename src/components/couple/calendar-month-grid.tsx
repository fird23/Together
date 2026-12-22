"use client";

import type { DragEvent, KeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, TouchEvent } from "react";
import { cleanTodoTitle } from "@/utils/todo-title";
import { colorHex, eventsOnDay } from "@/utils/calendar";
import type { EventAuthor } from "@/utils/calendar";
import { evStyle, longDate, rangeLabel, weekdayLabels } from "@/utils/calendar-format";
import { isSundayFirst } from "@/lib/clock-prefs";
import type { CalendarEvent, Todo } from "@/types";

import { tr } from "@/lib/i18n/tr";
const MAX_CHIPS = 3;

type Props = {
  year: number;
  month: number;
  monthName: string;
  slide: "next" | "prev" | null;
  cells: string[];
  events: CalendarEvent[];
  todos: Todo[];
  today: string;
  selStart: string;
  selEnd: string;
  dropDay: string | null;
  onSwipeStart: (e: TouchEvent) => void;
  onSwipeEnd: (e: TouchEvent) => void;
  onDayPointerDown: (e: ReactPointerEvent, iso: string) => void;
  onDayPointerUp: (e: ReactPointerEvent, iso: string) => void;
  onDayPointerMove: (e: ReactPointerEvent) => void;
  onDayEnter: (iso: string) => void;
  onDayContext: (e: ReactMouseEvent, iso: string) => void;
  onDayOpenNew: (iso: string) => void;
  onDayKeyDown: (e: KeyboardEvent, iso: string) => void;
  onDayDragOver: (e: DragEvent, iso: string) => void;
  onDayDrop: (e: DragEvent, iso: string) => void;
  cancelPress: () => void;
  onChipDragStart: (e: DragEvent, ev: CalendarEvent, from: string) => void;
  onChipDragEnd: () => void;
  onChipContext: (e: ReactMouseEvent, event: CalendarEvent) => void;
  onChipHover: (event: CalendarEvent | null) => void;
  onEdit: (event: CalendarEvent) => void;
  onOpenTodos: () => void;
  authorOf: (event: CalendarEvent) => EventAuthor | null;
  /** Выбранные события (режим выбора нескольких). */
  picked?: ReadonlySet<string>;
};

/** Сетка месяца: 42 дня с пометками, делами и точками. Вся логика выбора и перетаскивания остаётся на странице. */
export function CalendarMonthGrid({
  year, month, monthName, slide, cells, events, todos, today, selStart, selEnd, dropDay,
  onSwipeStart, onSwipeEnd, onDayPointerDown, onDayPointerUp, onDayPointerMove, onDayEnter, onDayContext, onDayOpenNew, onDayKeyDown,
  onDayDragOver, onDayDrop, cancelPress, onChipDragStart, onChipDragEnd, onChipContext, onChipHover, onEdit, onOpenTodos, authorOf, picked,
}: Props) {
  const todosOnDay = (iso: string) => todos.filter((t) => t.due_day === iso);
  return (
    <div key={`${year}-${month}`} className={`calendar-full-grid ${slide ? `cal-slide-${slide}` : ""}`} role="group" aria-label={monthName} onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd}>
      {weekdayLabels(isSundayFirst()).map((x) => <div className="calendar-full-weekday" key={x}>{x}</div>)}
      {cells.map((iso) => {
        const dayEvents = eventsOnDay(events, iso);
        const dayTodos = todosOnDay(iso);
        const room = Math.max(0, MAX_CHIPS - dayEvents.length);
        const extra = Math.max(0, dayEvents.length - MAX_CHIPS) + Math.max(0, dayTodos.length - room);
        const inRange = iso >= selStart && iso <= selEnd;
        const cls = ["cal-day", iso === today && "is-today", dropDay === iso && "drop-target", inRange && "in-range", inRange && iso === selStart && "range-start", inRange && iso === selEnd && "range-end", Number(iso.slice(5, 7)) !== month + 1 && "is-other"].filter(Boolean).join(" ");
        return (
          <div
            key={iso}
            tabIndex={0}
            aria-selected={inRange}
            aria-label={longDate(iso)}
            className={cls}
            onPointerDown={(e) => onDayPointerDown(e, iso)}
            onDragOver={(e) => onDayDragOver(e, iso)}
            onDrop={(e) => onDayDrop(e, iso)}
            onPointerEnter={() => onDayEnter(iso)}
            onPointerUp={(e) => onDayPointerUp(e, iso)}
            onPointerMove={onDayPointerMove}
            onPointerCancel={cancelPress}
            onContextMenu={(e) => onDayContext(e, iso)}
            onDoubleClick={() => onDayOpenNew(iso)}
            onKeyDown={(e) => onDayKeyDown(e, iso)}
          >
            <span className="cal-num">{Number(iso.slice(8))}</span>
            <span className="cal-chips">
              {dayEvents.slice(0, MAX_CHIPS).map((ev) => (
                <div key={`${ev.id}:${ev.start_day}`} role="button" tabIndex={0} draggable className={picked?.has(ev.id) ? "cal-chip is-picked" : "cal-chip"} style={evStyle(colorHex(ev.color))}
                  title={`${ev.title}${ev.start_day !== ev.end_day ? ` (${rangeLabel(ev.start_day, ev.end_day)})` : ""}${ev.repeat && ev.repeat !== "none" ? tr("calendar-month-grid.2") : ""}${tr("calendar-month-grid.1")}`}
                  onDragStart={(e) => onChipDragStart(e, ev, iso)}
                  onDragEnd={onChipDragEnd}
                  onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onEdit(ev); }} onContextMenu={(e) => onChipContext(e, ev)} onPointerEnter={() => onChipHover(ev)} onPointerLeave={() => onChipHover(null)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEdit(ev); } }}>
                  {(() => { const a = authorOf(ev); return a ? <i className={`cal-by${a.mine ? " is-mine" : ""}`} title={tr("calendar-month-grid.3", { name: a.name })} aria-hidden="true">{a.initial}</i> : null; })()}{ev.repeat && ev.repeat !== "none" ? "↻ " : ""}{ev.start_time ? `${ev.start_time} ` : ""}{ev.title}
                </div>
              ))}
              {dayTodos.slice(0, room).map((t) => (
                <div key={t.id} role="button" tabIndex={0} className={`cal-chip cal-chip-todo ${t.done_at ? "is-done" : ""}`} style={evStyle(colorHex(t.color ?? "gray"))}
                  title={`${tr("calendar-month-grid.4")} ${cleanTodoTitle(t.title)}${t.done_at ? tr("calendar-month-grid.5") : ""}`}
                  onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onOpenTodos(); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onOpenTodos(); } }}>
                  {t.done_at ? "✓ " : "☐ "}{cleanTodoTitle(t.title)}
                </div>
              ))}
              {extra > 0 && <span className="cal-more">+{tr("calendar-month-grid.6", { extra })}</span>}
            </span>
            {dayEvents.length + dayTodos.length > 0 && (
              <span className="cal-dots" aria-hidden="true">
                {dayEvents.slice(0, 4).map((ev) => <i key={`${ev.id}:${ev.start_day}`} style={evStyle(colorHex(ev.color))} />)}
                {dayTodos.slice(0, Math.max(0, 4 - dayEvents.length)).map((t) => <i key={t.id} className="is-todo" style={evStyle(colorHex(t.color ?? "gray"))} />)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
