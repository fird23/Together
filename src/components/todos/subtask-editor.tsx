"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { ColorPicker } from "@/components/ui/color-picker";
import { colorHex } from "@/utils/calendar";
import type { EventColor } from "@/types";
import type { Subtask } from "@/utils/todo-title";

import { tr } from "@/lib/i18n/tr";
export type SubtaskDraft = { title: string; color: EventColor | null };
export const EMPTY_DRAFT: SubtaskDraft = { title: "", color: null };

/** Подпункты дела: список с цветом у каждого и строка добавления нового. Цвет выбирается нажатием на кружок. */
export function SubtaskEditor({ subtasks, onChange, draft, onDraft, addLabel = tr("album-preview.4") }: {
  subtasks: Subtask[]; onChange: (next: Subtask[]) => void; draft: SubtaskDraft; onDraft: (next: SubtaskDraft) => void; addLabel?: string;
}) {
  const [colorFor, setColorFor] = useState<string | null>(null); // id подпункта или "new"

  const add = () => {
    const title = draft.title.trim();
    if (!title) return;
    onChange([...subtasks, { id: Date.now().toString(), title, done: false, ...(draft.color ? { color: draft.color } : {}) }]);
    onDraft({ title: "", color: draft.color }); // цвет остаётся, чтобы раскрасить несколько подпунктов подряд
  };
  const recolor = (id: string, color: EventColor | null) => {
    onChange(subtasks.map((s) => (s.id === id ? { ...s, color: color ?? undefined } : s)));
    setColorFor(null);
  };
  const dot = (color?: string | null) => ({ background: color ? colorHex(color as EventColor) : "transparent" });

  return (
    <div className="space-y-2">
      {subtasks.map((st) => (
        <div key={st.id} className="rounded-lg bg-sand-50 px-2.5 py-1.5">
          <div className="flex items-center gap-2 text-sm">
            <button type="button" className="st-dot" style={dot(st.color)} onClick={() => setColorFor(colorFor === st.id ? null : st.id)} aria-label={tr("subtask-editor.1", { title: st.title })} aria-expanded={colorFor === st.id} />
            <span className="flex-1 font-medium [overflow-wrap:anywhere]">{st.title}</span>
            <button type="button" onClick={() => onChange(subtasks.filter((s) => s.id !== st.id))} className="grid size-8 place-items-center text-ink-faint hover:text-danger" aria-label={tr("subtask-editor.2", { title: st.title })}><X size={15} /></button>
          </div>
          {colorFor === st.id && <div className="mt-2 pb-1"><ColorPicker value={(st.color as EventColor | undefined) ?? null} onChange={(c) => recolor(st.id, c)} label={tr("subtask-editor.3")} /></div>}
        </div>
      ))}

      <div className="flex gap-2">
        <button type="button" className="st-dot st-dot-lg" style={dot(draft.color)} onClick={() => setColorFor(colorFor === "new" ? null : "new")} aria-label={tr("subtask-editor.4")} aria-expanded={colorFor === "new"} />
        <input
          value={draft.title} onChange={(e) => onDraft({ ...draft, title: e.target.value })}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={tr("subtask-editor.5")} className="hb-input flex-1 text-xs" aria-label={tr("subtask-editor.6")}
        />
        <button type="button" onClick={add} className="hb-button bg-secondary px-3 py-1 text-xs hover:bg-secondary/80">{addLabel}</button>
      </div>
      {colorFor === "new" && <ColorPicker value={draft.color} onChange={(c) => { onDraft({ ...draft, color: c }); setColorFor(null); }} label={tr("subtask-editor.4")} />}
    </div>
  );
}
