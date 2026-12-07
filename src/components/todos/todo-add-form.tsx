"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { CalendarDays, ListChecks, MessageSquare, Palette, Plus, Users } from "lucide-react";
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
};

/** Подпись поля с иконкой: все настройки дела видны сразу, без раскрывающихся блоков. */
function Field({ icon: Icon, label, optional, children, className }: { icon: typeof Users; label: string; optional?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">
        <Icon className="size-3.5" aria-hidden /> {label}
        {optional && <span className="font-normal normal-case tracking-normal text-ink-faint/80">· {tr("todo.new.optional")}</span>}
      </p>
      {children}
    </div>
  );
}

/** Форма «Новое дело»: название, комментарий, подпункты, для кого, срок и цвет. Всё видно до кнопки «Добавить». */
export function TodoAddForm({ hasPartner, partnerName, onAdd }: Props) {
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [draft, setDraft] = useState<SubtaskDraft>(EMPTY_DRAFT);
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
    if (saved) { setTitle(""); setComment(""); setSubtasks([]); setDraft(EMPTY_DRAFT); setDue(""); setColor(null); }
    setBusy(false);
  }

  const people: [Who, string][] = [["both", tr("habit-detail.4")], ["me", tr("todo-add-form.3")], ...(hasPartner ? ([["partner", partnerName]] as [Who, string][]) : [])];

  return (
    <form onSubmit={submit} className="mb-6 space-y-5 rounded-card bg-paper p-4 shadow-soft ring-1 ring-sand-200 sm:p-6">
      <input
        ref={titleRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
        placeholder={tr("todo-add-form.1")}
        aria-label={tr("quick-actions.4")}
        className="hb-input todo-title-input"
      />

      <Field icon={MessageSquare} label={tr("todo.new.comment")} optional>
        <AutoTextarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
          maxHeight={160}
          placeholder={tr("todo-add-form.7")}
          aria-label={tr("todo.new.comment")}
          className="hb-input todo-comment-input"
        />
      </Field>

      <Field icon={ListChecks} label={tr("todo.new.subtasks")} optional>
        <SubtaskEditor subtasks={subtasks} onChange={setSubtasks} draft={draft} onDraft={setDraft} addLabel={tr("todo-add-form.8")} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field icon={Users} label={tr("todo.new.who")}>
          <div className="hb-segment mt-0!" role="radiogroup" aria-label={tr("todo-add-form.2")}>
            {people.map(([id, label]) => (
              <button type="button" key={id} role="radio" aria-checked={who === id} className={cn("min-w-0 truncate px-3", who === id && "active")} onClick={() => setWho(id)}>{label}</button>
            ))}
          </div>
        </Field>
        <Field icon={CalendarDays} label={tr("todo.new.due")} optional>
          <DueDateButton value={due} onChange={setDue} />
        </Field>
      </div>

      <Field icon={Palette} label={tr("todo.new.color")} optional>
        <ColorPicker value={color} onChange={setColor} label={tr("todo-add-form.4")} />
      </Field>

      <div className="flex flex-col gap-2 border-t border-sand-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-faint">{tr("todo.new.hint")}</p>
        <button disabled={!title.trim() || busy} className="hb-submit mt-0! flex items-center justify-center sm:w-auto! sm:px-7">
          <Plus className="mr-1.5 size-4" aria-hidden />{tr("todo.new.submit")}
        </button>
      </div>
    </form>
  );
}
