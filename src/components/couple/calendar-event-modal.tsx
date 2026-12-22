"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { CalendarDays, Check, Clock, Repeat, Trash2, Type } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { genericError } from "@/lib/errors";
import { EVENT_COLORS, REPEAT_LABELS, timeToMin } from "@/utils/calendar";
import { daysTogether } from "@/utils/days";
import { EventReminderField } from "@/components/couple/event-reminder-field";
import { getDefaultReminder, reminderChoiceFrom, reminderPayload, reminderProblem, type ReminderChoice } from "@/utils/event-reminder";
import type { EventColor, EventRepeat } from "@/types";
import type { EventInput } from "@/services/calendar";

import { tr } from "@/lib/i18n/tr";
import { useConfirm } from "@/hooks/use-confirm";
export type EventDraft = {
  id?: string; title: string; note: string; color: EventColor; start: string; end: string; repeat: EventRepeat;
  /** Пометка на весь день (по умолчанию) или событие со временем, которое видно блоком в недельном виде. */
  allDay?: boolean; startTime?: string; endTime?: string;
  /** Сохранённое напоминание (при изменении события). */
  reminderAt?: string | null; reminderOffsetMinutes?: number | null;
  /** Кто создал пометку (показывается при изменении). */
  by?: string;
};

const dayCount = (a: string, b: string) => daysTogether(a, new Date(`${b}T12:00:00`)) + 1;

/** Диалог создания и изменения пометки. Форма монтируется заново при каждом открытии. */
export function CalendarEventModal({
  draft,
  onClose,
  onSave,
  onDelete,
}: {
  draft: EventDraft | null;
  onClose: () => void;
  onSave: (input: EventInput, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const editing = Boolean(draft?.id);
  return (
    <Modal
      open={draft !== null}
      onClose={onClose}
      title={editing ? tr("calendar-event-modal.1") : tr("calendar-context-menu.3")}
      description={`${tr("calendar-event-modal.2")}${draft?.id && draft.by ? tr("calendar-event-modal.3", { by: draft.by }) : ""}`}
    >
      {draft && <EventForm draft={draft} onClose={onClose} onSave={onSave} onDelete={onDelete} />}
    </Modal>
  );
}

function EventForm({
  draft,
  onClose,
  onSave,
  onDelete,
}: {
  draft: EventDraft;
  onClose: () => void;
  onSave: (input: EventInput, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const { confirm, confirmDialog } = useConfirm();
  const [title, setTitle] = useState(draft.title);
  const [note, setNote] = useState(draft.note);
  const [color, setColor] = useState<EventColor>(draft.color);
  const [start, setStart] = useState(draft.start);
  const [end, setEnd] = useState(draft.end);
  const [repeat, setRepeat] = useState<EventRepeat>(draft.repeat);
  const [allDay, setAllDay] = useState(draft.allDay ?? true);
  const [startTime, setStartTime] = useState(draft.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(draft.endTime ?? "10:00");
  const [reminder, setReminder] = useState<ReminderChoice>(() => {
    const target = { start: draft.start, startTime: draft.startTime ?? null, allDay: draft.allDay ?? true };
    if (draft.id || draft.reminderAt) return reminderChoiceFrom({ reminderAt: draft.reminderAt, reminderOffsetMinutes: draft.reminderOffsetMinutes }, target);
    const preset = getDefaultReminder();
    return !target.allDay && preset !== null ? { kind: "before", minutes: preset } : { kind: "none" };
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  // При смене вида события (на весь день / со временем) варианты напоминания другие, поэтому начинаем с нуля
  const changeAllDay = (checked: boolean) => {
    setAllDay(checked);
    setReminder((prev) => {
      if (prev.kind === "exact") return prev;
      const preset = getDefaultReminder();
      return !draft.id && !checked && preset !== null ? { kind: "before", minutes: preset } : { kind: "none" };
    });
  };
  const changeRepeat = (next: EventRepeat) => {
    setRepeat(next);
    if (next !== "none") setReminder((prev) => (prev.kind === "exact" ? { kind: "none" } : prev)); // точное время не подходит повторам
  };
  const reminderTarget = { start, startTime: allDay ? null : startTime, allDay };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return setError(tr("calendar-event-modal.4"));
    if (!start || !end) return setError(tr("calendar-event-modal.5"));
    if (!allDay) {
      if (!startTime || !endTime) return setError(tr("calendar-event-modal.6"));
      if (timeToMin(endTime) <= timeToMin(startTime)) return setError(tr("calendar-event-modal.7"));
    } else if (end < start) return setError(tr("calendar-event-modal.8"));
    const problem = reminderProblem(reminder);
    if (problem) return setError(tr(problem === "minutes" ? "reminder.errMinutes" : "reminder.errTime"));
    const { reminderAt, reminderOffsetMinutes } = reminderPayload(reminder, reminderTarget);
    setPending(true); setError("");
    try {
      const wasTimed = Boolean(draft.id && draft.startTime && draft.allDay === false);
      await onSave(
        allDay
          ? { title, note, color, start, end, repeat, clearTime: wasTimed, reminderAt, reminderOffsetMinutes }
          : { title, note, color, start, end: start, repeat, startTime, endTime, reminderAt, reminderOffsetMinutes },
        draft.id,
      );
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : genericError());
      setPending(false);
    }
  }

  async function remove() {
    if (!draft.id || !(await confirm({ title: tr("calendar-event-modal.9", { title: draft.title }) }))) return;
    setPending(true); setError("");
    try {
      await onDelete(draft.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : genericError());
      setPending(false);
    }
  }

  return (
    <>
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField label={tr("calendar-event-modal.10")} icon={Type} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={tr("calendar-event-modal.11")} autoFocus disabled={pending} />
      <div>
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={allDay} onChange={(e) => changeAllDay(e.target.checked)} disabled={pending} className="size-5 shrink-0 accent-[var(--c-accent-600)]" />
          {tr("calendar-event-modal.12")}
        </label>
        <p className="mt-1 text-xs text-ink-faint">{allDay ? tr("calendar-event-modal.13") : tr("calendar-event-modal.14")}</p>
      </div>
      {allDay ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TextField label={tr("calendar-event-modal.15")} type="date" icon={CalendarDays} value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }} disabled={pending} />
            <TextField label={tr("calendar-event-modal.16")} type="date" icon={CalendarDays} value={end} min={start} onChange={(e) => setEnd(e.target.value)} disabled={pending} />
          </div>
          {start && end && end >= start && <p className="-mt-2 text-sm text-ink-soft">{dayCount(start, end) === 1 ? tr("calendar-event-modal.17") : tr("calendar-event-modal.18", { v: dayCount(start, end) })}</p>}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><TextField label={tr("birthday-form.17")} type="date" icon={CalendarDays} value={start} onChange={(e) => { setStart(e.target.value); setEnd(e.target.value); }} disabled={pending} /></div>
          <TextField label={tr("calendar-event-modal.19")} type="time" step={900} icon={Clock} value={startTime} onChange={(e) => setStartTime(e.target.value)} disabled={pending} />
          <TextField label={tr("calendar-event-modal.20")} type="time" step={900} icon={Clock} value={endTime} onChange={(e) => setEndTime(e.target.value)} disabled={pending} />
        </div>
      )}

      <div>
        <label htmlFor="event-repeat" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium"><Repeat className="size-4 text-ink-faint" aria-hidden /> {tr("calendar-event-modal.21")}</label>
        <select id="event-repeat" value={repeat} onChange={(e) => changeRepeat(e.target.value as EventRepeat)} disabled={pending} className="h-11 w-full rounded-control border border-sand-300 bg-paper px-3 text-ink">
          {(Object.keys(REPEAT_LABELS) as EventRepeat[]).map((key) => <option key={key} value={key}>{REPEAT_LABELS[key]}</option>)}
        </select>
        {draft.id && draft.repeat !== "none" && <p className="mt-1.5 text-xs text-ink-faint">{tr("calendar-event-modal.22")}</p>}
      </div>

      <EventReminderField key={allDay ? "day" : "time"} value={reminder} onChange={setReminder} target={reminderTarget} repeating={repeat !== "none"} disabled={pending} />

      <fieldset>
        <legend className="mb-2 text-sm font-medium">{tr("calendar-context-menu.17")}</legend>
        <div className="flex flex-wrap gap-2.5">
          {EVENT_COLORS.map((c) => (
            <label key={c.id} className="relative cursor-pointer" title={c.label}>
              <input type="radio" name="color" value={c.id} checked={color === c.id} onChange={() => setColor(c.id)} className="peer sr-only" />
              <span className="grid size-8 place-items-center rounded-full text-white ring-offset-2 ring-offset-paper transition peer-checked:ring-2 peer-focus-visible:ring-2" style={{ background: c.hex, ["--tw-ring-color" as string]: c.hex }}>
                {color === c.id && <Check className="size-4" aria-hidden />}
              </span>
              <span className="sr-only">{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="event-note" className="mb-1.5 block text-sm font-medium">{tr("calendar-event-modal.23")} <span className="font-normal text-ink-faint">{tr("calendar-event-modal.24")}</span></label>
        <textarea id="event-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={240} rows={3} disabled={pending} className="cal-textarea" placeholder={tr("calendar-event-modal.25")} />
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        {draft.id ? (
          <Button variant="danger" onClick={remove} disabled={pending}><Trash2 className="size-4" aria-hidden /> {tr("avatar-picker.4")}</Button>
        ) : <span />}
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button variant="secondary" onClick={onClose} disabled={pending}>{tr("avatar-picker.8")}</Button>
          <Button type="submit" loading={pending}>{tr("calendar-event-modal.26")}</Button>
        </div>
      </div>
    </form>
    {confirmDialog}
    </>
  );
}
