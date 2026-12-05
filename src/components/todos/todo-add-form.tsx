"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { MessageSquare, Plus } from "lucide-react";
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
};

/** Форма «Новое дело…»: название, для кого, срок, цвет, комментарий и подпункты. Все поля хранит сама. */
export function TodoAddForm({ hasPartner, partnerName, onAdd }: Props) {
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [draft, setDraft] = useState<SubtaskDraft>(EMPTY_DRAFT);
  const [showDetails, setShowDetails] = useState(false);
  const [who, setWho] = useState<Who>("both");
  const [due, setDue] = useState("");
  const [color, setColor] = useState<EventColor | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  // /todos#new (кнопка «+» на телефоне) сразу ставит курсор в поле названия
  useEffect(() => { if (window.location.hash === "#new") titleRef.current?.focus(); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const fullSubtasks = [...subtasks];
    if (draft.title.trim()) fullSubtasks.push({ id: Date.now().toString(), title: draft.title.trim(), done: false, ...(draft.color ? { color: draft.color } : {}) });
    const saved = await onAdd({ title, comment, subtasks: fullSubtasks, who, due, color });
    if (saved) { setTitle(""); setComment(""); setSubtasks([]); setDraft(EMPTY_DRAFT); setDue(""); setColor(null); setShowDetails(false); }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-card bg-paper p-4 shadow-soft ring-1 ring-sand-200 sm:p-5 space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input 
          ref={titleRef} 
          value={title} 
          onChange={(e) => setTitle(e.target.value)} 
          maxLength={120} 
          placeholder={tr("todo-add-form.1")} 
          aria-label={tr("quick-actions.4")} 
          className="hb-input todo-title-input sm:flex-1" 
        />
        <button disabled={!title.trim() || busy} className="hb-submit mt-0! sm:w-auto! sm:px-6">
          <Plus className="mr-1.5 inline size-4" aria-hidden />{tr("album-preview.4")}
        </button>
      </div>

      {/* Настройки (Кто, Срок, Цвет) и переключатель деталей в одной аккуратной строке */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <div className="hb-segment mt-0!" role="radiogroup" aria-label={tr("todo-add-form.2")}>
            {([["both", tr("habit-detail.4")], ["me", tr("todo-add-form.3")], ...(hasPartner ? [["partner", partnerName]] : [])] as [Who, string][]).map(([id, label]) => (
              <button type="button" key={id} role="radio" aria-checked={who === id} className={cn("px-2.5 py-1 text-xs", who === id && "active")} onClick={() => setWho(id)}>{label}</button>
            ))}
          </div>
          <DueDateButton value={due} onChange={setDue} />
          <ColorPicker value={color} onChange={setColor} label={tr("todo-add-form.4")} />
        </div>

        <button
          type="button"
          onClick={() => setShowDetails(!showDetails)}
          className="text-xs font-medium text-accent-700 hover:underline flex items-center gap-1"
        >
          <MessageSquare size={13} />
          {showDetails ? tr("todo-add-form.5") : tr("todo-add-form.6")}
        </button>
      </div>

      {/* Выдвигающийся блок деталей (комментарий и подпункты) */}
      {showDetails && (
        <div className="space-y-3 pt-3 border-t border-sand-200 animate-fadeIn">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={tr("todo-add-form.7")}
            className="hb-input text-xs"
          />

          <SubtaskEditor subtasks={subtasks} onChange={setSubtasks} draft={draft} onDraft={setDraft} addLabel={tr("todo-add-form.8")} />
        </div>
      )}
    </form>
  );
}
