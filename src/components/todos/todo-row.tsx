"use client";

import { CalendarDays, Check, ChevronDown, ChevronUp, MessageSquare, Pencil, Trash2 } from "lucide-react";
import { RowMenu } from "@/components/ui/row-menu";
import { SortableLi } from "@/components/todos/sortable-li";
import { cn } from "@/utils/cn";
import { colorHex } from "@/utils/calendar";
import { parseTodoTitle } from "@/utils/todo-title";
import type { EventColor, Todo } from "@/types";

import { tr } from "@/lib/i18n/tr";
type Props = {
  todo: Todo;
  today: string;
  /** Можно ли перетаскивать строку (включено только на вкладке «Нужно сделать»). */
  canReorder: boolean;
  expanded: boolean;
  nameOf: (id: string | null) => string;
  dueLabel: (iso: string) => string;
  onToggle: (todo: Todo) => void;
  onToggleSubtask: (todo: Todo, subtaskId: string) => void;
  onToggleExpand: (id: string) => void;
  onEdit: (todo: Todo) => void;
  onRemove: (todo: Todo) => void;
};

/** Одно дело в списке: отметка, название, кто и срок, подпункты, комментарий и меню. */
export function TodoRow({ todo: t, today, canReorder, expanded: isExpanded, nameOf, dueLabel, onToggle, onToggleSubtask, onToggleExpand, onEdit, onRemove }: Props) {
  const { cleanTitle, comment: itemComment, subtasks: itemSubtasks } = parseTodoTitle(t.title);
  const overdue = !t.done_at && t.due_day !== null && t.due_day < today;
  const completedSubtasks = itemSubtasks.filter((s) => s.done).length;
  const hasDetails = Boolean(itemComment || itemSubtasks.length > 0);

  return (
      <SortableLi id={t.id} enabled={canReorder} style={t.color ? ({ "--hc": colorHex(t.color) } as React.CSSProperties) : undefined} className={cn("group flex flex-col rounded-2xl bg-paper px-4 py-3 shadow-soft ring-1 ring-sand-200", t.color && "todo-colored", t.done_at && "opacity-70")}>
        {(grip) => (<>
        <div className="flex items-center gap-3.5">
          {grip}
          <button type="button" onClick={() => onToggle(t)} aria-pressed={Boolean(t.done_at)} aria-label={t.done_at ? tr("todo-row.1", { cleanTitle }) : tr("todo-row.2", { cleanTitle })} className={cn("hb-check", t.done_at && "checked")}>
            {t.done_at && <Check size={14} />}
          </button>
          <div className="min-w-0 flex-1">
            <p className={cn("[overflow-wrap:anywhere] font-medium", t.done_at && "text-ink-faint line-through")}>{cleanTitle}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="rounded-full bg-accent-50 px-2 py-0.5 font-semibold text-accent-700">{nameOf(t.assignee_id)}</span>
              {t.due_day && <span className={cn("inline-flex items-center gap-1", overdue ? "font-semibold text-danger" : "text-ink-faint")}><CalendarDays className="size-3" aria-hidden />{overdue ? tr("todo-row.3") : ""}{dueLabel(t.due_day)}</span>}
              {itemSubtasks.length > 0 && (
                <span className="rounded-md bg-sand-100 px-1.5 py-0.5 text-[11px] font-medium text-ink-soft">
                  {tr("todo-row.4", { completedSubtasks, length: itemSubtasks.length })}
                </span>
              )}
              {itemComment && <span className="inline-flex items-center gap-1 text-ink-faint"><MessageSquare className="size-3" />{tr("goal-detail.23")}</span>}
              {t.done_at && t.done_by && <span className="text-ink-faint">{tr("todo-row.5", { v: nameOf(t.done_by) })}</span>}
            </p>
          </div>
          
          {hasDetails && (
            <button type="button" onClick={() => onToggleExpand(t.id)} className="text-ink-faint hover:text-ink">
              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          )}

          <span className="hb-actions">
            <button type="button" aria-label={tr("todo-row.6", { cleanTitle })} onClick={() => onEdit(t)}><Pencil size={15} /></button>
            <button type="button" className="danger" aria-label={tr("todo-row.7", { cleanTitle })} onClick={() => onRemove(t)}><Trash2 size={15} /></button>
          </span>
          <RowMenu label={cleanTitle} items={[{ label: tr("calendar-context-menu.10"), icon: Pencil, onClick: () => onEdit(t) }, { label: tr("avatar-picker.4"), icon: Trash2, danger: true, onClick: () => onRemove(t) }]} />
        </div>

        {hasDetails && isExpanded && (
          <div className="mt-3 border-t border-sand-100 pt-2.5 pl-8 space-y-2">
            {itemComment && (
              <p className="text-xs text-ink-soft bg-sand-50/70 p-2 rounded-lg italic">
                {itemComment}
              </p>
            )}
            {itemSubtasks.length > 0 && (
              <div className="space-y-1.5">
                {itemSubtasks.map((st) => (
                  <div key={st.id} className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onToggleSubtask(t, st.id)}
                      className={cn("size-4 rounded border flex items-center justify-center transition-colors", st.done ? "bg-accent-600 border-accent-600 text-white" : "border-sand-300 hover:border-accent-600")}
                    >
                      {st.done && <Check size={11} />}
                    </button>
                    {st.color && <i className="st-dot st-dot-sm" style={{ background: colorHex(st.color as EventColor) }} aria-hidden="true" />}
                    <span className={cn(st.done && "line-through text-ink-faint")}>{st.title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </>)}
      </SortableLi>
    
  );
}
