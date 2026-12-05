"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Check } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { EVENT_COLORS } from "@/utils/calendar";
import { HABIT_ICONS } from "@/utils/habit-icons";
import { WEEKDAY_SHORT, scheduleKind, type ScheduleKind } from "@/utils/habit-stats";
import { cn } from "@/utils/cn";
import type { EventColor } from "@/types";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
export type HabitLike = {
  title: string;
  scope: "shared" | "personal";
  color?: EventColor | null;
  icon?: string | null;
  week_days?: number[] | null;
  per_week?: number | null;
  /** Числовая норма на день (5000 шагов); пусто — обычная привычка с галочкой. */
  target_value?: number | null;
  unit?: string | null;
};

export type HabitDraft = {
  title: string;
  scope: "shared" | "personal";
  color: EventColor | null;
  icon: string | null;
  mode: ScheduleKind;
  days: number[];
  perWeek: number;
  /** «check» — просто отметить, «number» — вписать число и достичь нормы. */
  kind: "check" | "number";
  target: string;
  unit: string;
};

export const emptyDraft = (): HabitDraft => ({ title: "", scope: "shared", color: null, icon: null, mode: "daily", days: [], perWeek: 3, kind: "check", target: "", unit: "" });
export const draftFromHabit = (h: HabitLike): HabitDraft => ({
  title: h.title, scope: h.scope, color: h.color ?? null, icon: h.icon ?? null,
  mode: scheduleKind(h), days: h.week_days ?? [], perWeek: h.per_week ?? 3,
  kind: h.target_value ? "number" : "check", target: h.target_value ? String(Number(h.target_value)) : "", unit: h.unit ?? "",
});

/** Число из поля ввода: допускает запятую и пробелы («5 000», «1,5»). */
export const parseAmount = (raw: string): number => {
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

/** Колонки базы для числовой нормы из черновика. */
export const targetColumns = (d: HabitDraft) => ({
  target_value: d.kind === "number" ? parseAmount(d.target) : null,
  unit: d.kind === "number" ? d.unit.trim() || null : null,
});

/** Колонки базы для расписания из черновика. */
export const scheduleColumns = (d: HabitDraft) => ({
  week_days: d.mode === "days" ? [...d.days].sort((a, b) => a - b) : null,
  per_week: d.mode === "count" ? d.perWeek : null,
});

export const validateDraft = (d: HabitDraft): string | null =>
  !d.title.trim() ? tr("habit-form.1")
    : d.mode === "days" && d.days.length === 0 ? tr("habit-form.2")
    : d.kind === "number" && !(parseAmount(d.target) > 0 && parseAmount(d.target) <= 1_000_000) ? tr("habit-form.3")
    : null;

const UNIT_PRESETS = lazyI18n(() => ([tr("habit-form.4"), tr("habit-form.5"), tr("habit-form.6"), tr("habit-form.7"), tr("habit-form.8"), tr("habit-form.9"), tr("habit-form.10")]));

/** Цвет, иконка и расписание привычки. Используется и при создании, и при изменении. */
export function HabitStyleFields({ draft, onChange, disabled }: { draft: HabitDraft; onChange: (patch: Partial<HabitDraft>) => void; disabled?: boolean }) {
  const toggleDay = (day: number) => onChange({ days: draft.days.includes(day) ? draft.days.filter((d) => d !== day) : [...draft.days, day] });
  return (
    <div className="hf-fields">
      <fieldset disabled={disabled}>
        <legend>{tr("habit-form.11")}</legend>
        <div className="hb-segment" role="radiogroup" aria-label={tr("habit-form.12")}>
          <button type="button" role="radio" aria-checked={draft.kind === "check"} className={draft.kind === "check" ? "active" : ""} onClick={() => onChange({ kind: "check" })}>{tr("habit-form.13")}</button>
          <button type="button" role="radio" aria-checked={draft.kind === "number"} className={draft.kind === "number" ? "active" : ""} onClick={() => onChange({ kind: "number" })}>{tr("habit-form.14")}</button>
        </div>
        {draft.kind === "number" && (
          <div className="hf-number">
            <div className="hf-number-row">
              <label>{tr("habit-form.15")}
                <input value={draft.target} onChange={(e) => onChange({ target: e.target.value })} inputMode="decimal" placeholder="5000" maxLength={9} aria-label={tr("habit-form.15")} />
              </label>
              <label>{tr("habit-form.16")}
                <input value={draft.unit} onChange={(e) => onChange({ unit: e.target.value })} placeholder={tr("habit-form.4")} maxLength={16} aria-label={tr("habit-form.17")} />
              </label>
            </div>
            <div className="hf-units" role="group" aria-label={tr("habit-form.18")}>
              {UNIT_PRESETS.map((u) => <button type="button" key={u} className={draft.unit === u ? "on" : ""} onClick={() => onChange({ unit: u })}>{u}</button>)}
            </div>
          </div>
        )}
        <p className="hb-muted hb-caption">
          {draft.kind === "number" ? tr("habit-form.19") : tr("habit-form.20")}
        </p>
      </fieldset>

      <fieldset disabled={disabled}>
        <legend>{tr("calendar-context-menu.17")}</legend>
        <div className="hf-colors" role="radiogroup" aria-label={tr("habit-form.21")}>
          <button type="button" role="radio" aria-checked={draft.color === null} className={cn("hf-swatch none", draft.color === null && "on")} onClick={() => onChange({ color: null })} title={tr("habit-form.22")}><Check size={13} aria-hidden="true" /></button>
          {EVENT_COLORS.map((c) => (
            <button type="button" key={c.id} role="radio" aria-checked={draft.color === c.id} className={cn("hf-swatch", draft.color === c.id && "on")} style={{ background: c.hex }} onClick={() => onChange({ color: c.id })} title={c.label}>
              {draft.color === c.id && <Check size={13} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={disabled}>
        <legend>{tr("habit-form.23")}</legend>
        <div className="hf-icons" role="radiogroup" aria-label={tr("habit-form.24")}>
          {HABIT_ICONS.map(({ id, label, icon: Icon }) => (
            <button type="button" key={id} role="radio" aria-checked={(draft.icon ?? "sparkles") === id} className={cn("hf-icon", (draft.icon ?? "sparkles") === id && "on")} onClick={() => onChange({ icon: id })} title={label} aria-label={label}>
              <Icon size={18} aria-hidden="true" />
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={disabled}>
        <legend>{tr("habit-form.25")}</legend>
        <div className="hb-segment" role="radiogroup" aria-label={tr("habit-form.26")}>
          {([["daily", tr("habit-form.27")], ["days", tr("habit-form.28")], ["count", tr("habit-form.29")]] as [ScheduleKind, string][]).map(([id, label]) => (
            <button type="button" key={id} role="radio" aria-checked={draft.mode === id} className={draft.mode === id ? "active" : ""} onClick={() => onChange({ mode: id })}>{label}</button>
          ))}
        </div>
        {draft.mode === "days" && (
          <div className="hf-days" role="group" aria-label={tr("habit-form.30")}>
            {WEEKDAY_SHORT.map((label, i) => <button type="button" key={label} aria-pressed={draft.days.includes(i + 1)} className={draft.days.includes(i + 1) ? "on" : ""} onClick={() => toggleDay(i + 1)}>{label}</button>)}
          </div>
        )}
        {draft.mode === "count" && (
          <label className="hf-count">{tr("habit-form.31")}
            <select value={draft.perWeek} onChange={(e) => onChange({ perWeek: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        )}
        <p className="hb-muted hb-caption">
          {draft.mode === "daily" ? tr("habit-form.32") : draft.mode === "days" ? tr("habit-form.33") : tr("habit-form.34")}
        </p>
      </fieldset>
    </div>
  );
}

/** Окно изменения привычки: название, цвет, иконка и расписание. */
export function HabitEditModal({ habit, onClose, onSave }: { habit: HabitLike | null; onClose: () => void; onSave: (draft: HabitDraft) => Promise<void> }) {
  return (
    <Modal open={habit !== null} onClose={onClose} title={tr("habit-form.35")}>
      {habit && <EditBody habit={habit} onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}

function EditBody({ habit, onClose, onSave }: { habit: HabitLike; onClose: () => void; onSave: (d: HabitDraft) => Promise<void> }) {
  const [draft, setDraft] = useState<HabitDraft>(() => draftFromHabit(habit));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validateDraft(draft);
    if (problem) return setError(problem);
    setPending(true); setError("");
    try { await onSave(draft); onClose(); } catch (err) {
      const message = err instanceof Error ? err.message : tr("habit-form.36");
      setError(tr("habit-form.37", { message }));
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={70} aria-label={tr("habit-form.38")} className="hb-input" autoFocus />
      <HabitStyleFields draft={draft} onChange={(patch) => setDraft({ ...draft, ...patch })} disabled={pending} />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={pending}>{tr("avatar-picker.8")}</Button>
        <Button type="submit" loading={pending}>{tr("calendar-event-modal.26")}</Button>
      </div>
    </form>
  );
}
