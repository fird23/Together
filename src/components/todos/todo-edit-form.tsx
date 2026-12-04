"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { DueDateButton } from "@/components/todos/due-date-button";
import { EMPTY_DRAFT, SubtaskEditor, type SubtaskDraft } from "@/components/todos/subtask-editor";
import { cn } from "@/utils/cn";
import { parseTodoTitle, type Subtask } from "@/utils/todo-title";
import type { EventColor, Todo } from "@/types";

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
        <label className="text-xs font-medium text-ink-soft mb-1 block">Название дела</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-label="Название дела" className="hb-input todo-title-input" autoFocus />
      </div>

      <div>
        <label className="text-xs font-medium text-ink-soft mb-1 block">Комментарий</label>
        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Добавьте пояснение к делу…" className="hb-input text-xs" />
      </div>

      <div>
        <label className="text-xs font-medium text-ink-soft mb-1 block">Подпункты</label>
        <SubtaskEditor subtasks={subtasks} onChange={setSubtasks} draft={draft} onDraft={setDraft} />
      </div>

      <div className="hb-segment mt-0!" role="radiogroup" aria-label="Для кого дело">
        {([["both", "Вместе"], ["me", "Я"], ...(hasPartner ? [["partner", partnerName]] : [])] as [Who, string][]).map(([id, label]) => (
          <button type="button" key={id} role="radio" aria-checked={who === id} className={cn("px-3", who === id && "active")} onClick={() => setWho(id)}>{label}</button>
        ))}
      </div>
      <DueDateButton value={due} onChange={setDue} />
      <ColorPicker value={color} onChange={setColor} label="Цвет дела" />
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel} disabled={pending}>Отмена</Button>
        <Button type="submit" loading={pending}>Сохранить</Button>
      </div>
    </form>
  );
}