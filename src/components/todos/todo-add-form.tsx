"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { MessageSquare, Plus, X } from "lucide-react";
import { ColorPicker } from "@/components/ui/color-picker";
import { DueDateButton } from "@/components/todos/due-date-button";
import type { Who } from "@/components/todos/todo-edit-form";
import { cn } from "@/utils/cn";
import type { Subtask } from "@/utils/todo-title";
import type { EventColor } from "@/types";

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
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [who, setWho] = useState<Who>("both");
  const [due, setDue] = useState("");
  const [color, setColor] = useState<EventColor | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  // /todos#new (кнопка «+» на телефоне) сразу ставит курсор в поле названия
  useEffect(() => { if (window.location.hash === "#new") titleRef.current?.focus(); }, []);

  const addSubtaskToForm = () => {
    if (!newSubtaskTitle.trim()) return;
    setSubtasks([...subtasks, { id: Date.now().toString(), title: newSubtaskTitle.trim(), done: false }]);
    setNewSubtaskTitle("");
  };
  const removeSubtaskFromForm = (id: string) => setSubtasks(subtasks.filter((s) => s.id !== id));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const fullSubtasks = [...subtasks];
    if (newSubtaskTitle.trim()) fullSubtasks.push({ id: Date.now().toString(), title: newSubtaskTitle.trim(), done: false });
    const saved = await onAdd({ title, comment, subtasks: fullSubtasks, who, due, color });
    if (saved) { setTitle(""); setComment(""); setSubtasks([]); setNewSubtaskTitle(""); setDue(""); setColor(null); setShowDetails(false); }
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
          placeholder="Новое дело…" 
          aria-label="Новое дело" 
          className="hb-input flex-1 text-sm" 
        />
        <button disabled={!title.trim() || busy} className="hb-submit mt-0! sm:w-auto! sm:px-6">
          <Plus className="mr-1.5 inline size-4" aria-hidden />Добавить
        </button>
      </div>

      {/* Настройки (Кто, Срок, Цвет) и переключатель деталей в одной аккуратной строке */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <div className="hb-segment mt-0!" role="radiogroup" aria-label="Для кого дело">
            {([["both", "Вместе"], ["me", "Я"], ...(hasPartner ? [["partner", partnerName]] : [])] as [Who, string][]).map(([id, label]) => (
              <button type="button" key={id} role="radio" aria-checked={who === id} className={cn("px-2.5 py-1 text-xs", who === id && "active")} onClick={() => setWho(id)}>{label}</button>
            ))}
          </div>
          <DueDateButton value={due} onChange={setDue} />
          <ColorPicker value={color} onChange={setColor} label="Цвет дела" />
        </div>

        <button
          type="button"
          onClick={() => setShowDetails(!showDetails)}
          className="text-xs font-medium text-accent-700 hover:underline flex items-center gap-1"
        >
          <MessageSquare size={13} />
          {showDetails ? "Скрыть детали" : "+ Комментарий и подпункты"}
        </button>
      </div>

      {/* Выдвигающийся блок деталей (комментарий и подпункты) */}
      {showDetails && (
        <div className="space-y-3 pt-3 border-t border-sand-200 animate-fadeIn">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Комментарий к делу…"
            className="hb-input text-xs"
          />

          <div className="space-y-2">
            {subtasks.map((st) => (
              <div key={st.id} className="flex items-center gap-2 text-xs bg-sand-50 px-2.5 py-1.5 rounded-lg">
                <span className="flex-1 font-medium">{st.title}</span>
                <button type="button" onClick={() => removeSubtaskFromForm(st.id)} className="text-ink-faint hover:text-danger">
                  <X size={14} />
                </button>
              </div>
            ))}

            <div className="flex gap-2">
              <input
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSubtaskToForm(); } }}
                placeholder="Добавить подпункт…"
                className="hb-input flex-1 text-xs"
              />
              <button type="button" onClick={addSubtaskToForm} className="hb-button text-xs px-3 py-1 bg-secondary hover:bg-secondary/80">
                + Подпункт
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
