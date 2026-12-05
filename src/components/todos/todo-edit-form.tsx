"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { DueDateButton } from "@/components/todos/due-date-button";
import { EMPTY_DRAFT, SubtaskEditor, type SubtaskDraft } from "@/components/todos/subtask-editor";
import { cn } from "@/utils/cn";
import { parseTodoTitle, type Subtask } from "@/utils/todo-title";
import type { EventColor, Todo } from "@/types";

import { tr } from "@/lib/i18n/tr";
export type Who = "both" | "me" | "partner";

export function EditForm({ todo, who: initialWho, partnerName, hasPartner, onCancel, onSave }: {
  todo: Todo; who: Who; partnerName: string; hasPartner: boolean; onCancel: () => void; onSave: (v: { title: string; comment: string; subtasks: Subtask[]; who: Who; due: string; color: EventColor | null }) => Promise<void>;
}) {
  const initialData = parseTodoTitle(todo.title);
  const [title, setTitle] = useState(initialData.cleanTitle);
  const [comment, setComment] = useState(initialData.comment);
  const [subtasks, setSubtasks] = useState<Subtask[]>(initialData.subtasks);
  const [draft, setDraft] = useState<SubtaskDraft>(EMPTY_DRAFT);
  
  const [who, setWho] = useState<Who>(initialWho);
  const [due, setDue] = useState(todo.due_day ?? "");
  const [color, setColor] = useState<EventColor | null>(todo.color ?? null);
  const [pending, setPending] = useState(false);

  return (
    <form className="space-y-4" onSubmit={async (e) => { 
      e.preventDefault(); 
      if (!title.trim()) return; 
      setPending(true); 
      const fullSubtasks = [...subtasks];
      if (draft.title.trim()) {
        fullSubtasks.push({ id: Date.now().toString(), title: draft.title.trim(), done: false, ...(draft.color ? { color: draft.color } : {}) });
      }
      await onSave({ title, comment, subtasks: fullSubtasks, who, due, color }); 
    }}>
      <div>
        <label className="text-xs font-medium text-ink-soft mb-1 block">{tr("todo-edit-form.1")}</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-label={tr("todo-edit-form.1")} className="hb-input todo-title-input" autoFocus />
      </div>

      <div>
        <label className="text-xs font-medium text-ink-soft mb-1 block">{tr("goal-detail.23")}</label>
        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder={tr("todo-edit-form.2")} className="hb-input text-xs" />
      </div>

      <div>
        <label className="text-xs font-medium text-ink-soft mb-1 block">{tr("todo-edit-form.3")}</label>
        <SubtaskEditor subtasks={subtasks} onChange={setSubtasks} draft={draft} onDraft={setDraft} />
      </div>

      <div className="hb-segment mt-0!" role="radiogroup" aria-label={tr("todo-add-form.2")}>
        {([["both", tr("habit-detail.4")], ["me", tr("todo-add-form.3")], ...(hasPartner ? [["partner", partnerName]] : [])] as [Who, string][]).map(([id, label]) => (
          <button type="button" key={id} role="radio" aria-checked={who === id} className={cn("px-3", who === id && "active")} onClick={() => setWho(id)}>{label}</button>
        ))}
      </div>
      <DueDateButton value={due} onChange={setDue} />
      <ColorPicker value={color} onChange={setColor} label={tr("todo-add-form.4")} />
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel} disabled={pending}>{tr("avatar-picker.8")}</Button>
        <Button type="submit" loading={pending}>{tr("calendar-event-modal.26")}</Button>
      </div>
    </form>
  );
}