"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { AutoTextarea } from "@/components/ui/auto-textarea";
import { ColorPicker } from "@/components/ui/color-picker";
import { DueDateButton } from "@/components/todos/due-date-button";
import { EMPTY_DRAFT, SubtaskEditor, type SubtaskDraft } from "@/components/todos/subtask-editor";
import type { Who } from "@/components/todos/todo-edit-form";
import { cn } from "@/utils/cn";
import type { Subtask } from "@/utils/todo-title";
import type { EventColor } from "@/types";

import { tr } from "@/lib/i18n/tr";
export type NewTodoValues = { title: string; comment: string; subtasks: Subtask[]; who: Who; due: string; color: EventColor | null };

type Props = {
  hasPartner: boolean;
  partnerName: string;
  /** Сохраняет дело. Возвращает true, если получилось: тогда форма очищается. */
  onAdd: (values: NewTodoValues) => Promise<boolean>;
  /** Форма сейчас открыта: тогда курсор встаёт в поле названия. */
  open?: boolean;
  /** Дело добавлено (на телефоне форма сворачивается). */
  onAdded?: () => void;
  /** Свернуть форму (кнопка в заголовке, только на телефоне). */
  onClose?: () => void;
};

/**
 * Форма «Новое дело». Компактная: название, комментарий и подпункты без лишних подписей,
 * а «для кого», срок и цвет собраны в одну строку прямо перед кнопкой «Добавить».
 */
export function TodoAddForm({ hasPartner, partnerName, onAdd, open, onAdded, onClose }: Props) {
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [draft, setDraft] = useState<SubtaskDraft>(EMPTY_DRAFT);
  const [who, setWho] = useState<Who>("both");
  const [due, setDue] = useState("");
  const [color, setColor] = useState<EventColor | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  // Когда форму открывают, курсор сразу встаёт в поле названия
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => titleRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const fullSubtasks = [...subtasks];
    if (draft.title.trim()) fullSubtasks.push({ id: Date.now().toString(), title: draft.title.trim(), done: false, ...(draft.color ? { color: draft.color } : {}) });
    const saved = await onAdd({ title, comment, subtasks: fullSubtasks, who, due, color });
    if (saved) { setTitle(""); setComment(""); setSubtasks([]); setDraft(EMPTY_DRAFT); setDue(""); setColor(null); onAdded?.(); }
    setBusy(false);
  }

  const people: [Who, string][] = [["both", tr("habit-detail.4")], ["me", tr("todo-add-form.3")], ...(hasPartner ? ([["partner", partnerName]] as [Who, string][]) : [])];

  return (
    <form onSubmit={submit} className="todo-new mb-5 space-y-2.5 rounded-card bg-paper p-3 shadow-soft ring-1 ring-sand-200 sm:p-4">
      <div className="flex items-center justify-between">
        <p className="font-serif text-lg font-semibold tracking-tight">{tr("todo.new.heading")}</p>
        {onClose && <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full text-ink-faint hover:bg-sand-100 hover:text-ink" aria-label={tr("todo.new.close")} title={tr("todo.new.close")}><X className="size-5" aria-hidden /></button>}
      </div>

      <input
        ref={titleRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
        placeholder={tr("todo.new.placeholder")}
        aria-label={tr("quick-actions.4")}
        className="hb-input todo-title-input"
      />

      <AutoTextarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={1}
        maxHeight={140}
        placeholder={tr("todo-add-form.7")}
        aria-label={tr("todo.new.comment")}
        className="hb-input todo-comment-input"
      />

      <SubtaskEditor subtasks={subtasks} onChange={setSubtasks} draft={draft} onDraft={setDraft} addLabel={tr("todo-add-form.8")} />

      <div className="todo-new-options">
        <div className="hb-segment" role="radiogroup" aria-label={tr("todo.new.who")}>
          {people.map(([id, label]) => (
            <button type="button" key={id} role="radio" aria-checked={who === id} className={cn("min-w-0 truncate", who === id && "active")} onClick={() => setWho(id)}>{label}</button>
          ))}
        </div>
        <DueDateButton value={due} onChange={setDue} />
        <div className="todo-new-colors"><ColorPicker value={color} onChange={setColor} label={tr("todo.new.color")} /></div>
        <button disabled={!title.trim() || busy} className="todo-new-submit">
          <Plus className="size-4" aria-hidden />{tr("todo.new.submit")}
        </button>
      </div>
    </form>
  );
}
