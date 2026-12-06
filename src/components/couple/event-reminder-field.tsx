"use client";

import { useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { TextField } from "@/components/ui/field";
import { cn } from "@/utils/cn";
import { tr, currentLocale } from "@/lib/i18n/tr";
import {
  BEFORE_PRESETS, DAY_PRESETS, DEFAULT_DAY_TIME, UNIT_MINUTES, reminderInstant, splitMinutes,
  type ReminderChoice, type ReminderTarget,
} from "@/utils/event-reminder";

type Unit = keyof typeof UNIT_MINUTES;

const chip = (active: boolean) =>
  cn(
    "inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-600 disabled:cursor-not-allowed disabled:opacity-50",
    active ? "bg-accent-600 text-on-accent ring-accent-600" : "bg-paper text-ink-soft ring-sand-300 hover:bg-sand-100 hover:text-ink",
  );

const beforeLabel = (minutes: number) => {
  if (minutes === 0) return tr("reminder.atStart");
  if (minutes < 60) return tr("reminder.beforeMin", { n: minutes });
  if (minutes < 1440) return tr("reminder.beforeHour", { n: minutes / 60 });
  return tr("reminder.beforeDay", { n: minutes / 1440 });
};
const dayLabel = (days: number) =>
  days === 0 ? tr("reminder.dayOf") : days === 1 ? tr("reminder.dayBefore1") : days === 2 ? tr("reminder.dayBefore2") : tr("reminder.weekBefore");

/** Когда придёт напоминание, в человеческом виде: «пн, 8 дек., 09:30». */
export function formatReminderWhen(instant: Date): string {
  return new Intl.DateTimeFormat(currentLocale(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(instant);
}

/**
 * Выбор напоминания у события: быстрые варианты одним нажатием, свой интервал и точное время.
 * Внизу всегда видно, когда именно придёт уведомление.
 */
export function EventReminderField({
  value, onChange, target, repeating, disabled,
}: {
  value: ReminderChoice;
  onChange: (next: ReminderChoice) => void;
  target: ReminderTarget;
  repeating: boolean;
  disabled?: boolean;
}) {
  const isPreset = (m: number) => (BEFORE_PRESETS as readonly number[]).includes(m);
  const [customOpen, setCustomOpen] = useState(value.kind === "before" && !isPreset(value.minutes));
  const initial = splitMinutes(value.kind === "before" && Number.isFinite(value.minutes) ? value.minutes : 45);
  const [amount, setAmount] = useState(String(initial.amount));
  const [unit, setUnit] = useState<Unit>(initial.unit);

  const [openedAt] = useState(() => Date.now()); // момент открытия формы: достаточно, чтобы заметить прошедшее время
  const instant = reminderInstant(value, target);
  const past = instant !== null && instant.getTime() < openedAt - 60_000;

  const pickCustom = (nextAmount: string, nextUnit: Unit) => {
    setAmount(nextAmount);
    setUnit(nextUnit);
    onChange({ kind: "before", minutes: nextAmount.trim() === "" ? Number.NaN : Number(nextAmount) * UNIT_MINUTES[nextUnit] });
  };

  const none = () => { setCustomOpen(false); onChange({ kind: "none" }); };
  const exact = () => {
    setCustomOpen(false);
    onChange({ kind: "exact", date: target.start, time: target.allDay ? DEFAULT_DAY_TIME : (target.startTime ?? DEFAULT_DAY_TIME) });
  };

  return (
    <div className="space-y-3 rounded-2xl border border-sand-200 bg-paper/70 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          {value.kind === "none" ? <Bell className="size-4 text-ink-faint" aria-hidden /> : <BellRing className="size-4 text-accent-700" aria-hidden />}
          {tr("reminder.title")}
        </p>
        <span className="text-xs text-ink-faint">{value.kind === "none" ? tr("reminder.off") : ""}</span>
      </div>

      <div role="group" aria-label={tr("reminder.title")} className="flex flex-wrap gap-2">
        <button type="button" className={chip(value.kind === "none")} aria-pressed={value.kind === "none"} onClick={none} disabled={disabled}>{tr("reminder.none")}</button>

        {target.allDay
          ? DAY_PRESETS.map((days) => {
              const active = value.kind === "day" && value.days === days;
              return (
                <button key={days} type="button" className={chip(active)} aria-pressed={active} disabled={disabled}
                  onClick={() => onChange({ kind: "day", days, time: value.kind === "day" ? value.time : DEFAULT_DAY_TIME })}>
                  {dayLabel(days)}
                </button>
              );
            })
          : BEFORE_PRESETS.map((minutes) => {
              const active = value.kind === "before" && value.minutes === minutes && !customOpen;
              return (
                <button key={minutes} type="button" className={chip(active)} aria-pressed={active} disabled={disabled}
                  onClick={() => { setCustomOpen(false); onChange({ kind: "before", minutes }); }}>
                  {beforeLabel(minutes)}
                </button>
              );
            })}

        {!target.allDay && (
          <button type="button" className={chip(value.kind === "before" && customOpen)} aria-pressed={value.kind === "before" && customOpen} disabled={disabled}
            onClick={() => { setCustomOpen(true); pickCustom(amount, unit); }}>
            {tr("reminder.custom")}
          </button>
        )}
        {!repeating && (
          <button type="button" className={chip(value.kind === "exact")} aria-pressed={value.kind === "exact"} onClick={exact} disabled={disabled}>
            {tr("reminder.exact")}
          </button>
        )}
      </div>

      {value.kind === "before" && customOpen && (
        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <TextField label={tr("reminder.amount")} type="number" inputMode="numeric" min={0} value={amount} onChange={(e) => pickCustom(e.target.value, unit)} disabled={disabled} />
          <select aria-label={tr("reminder.amount")} value={unit} onChange={(e) => pickCustom(amount, e.target.value as Unit)} disabled={disabled}
            className="h-12 rounded-control border border-sand-300 bg-paper px-3 text-ink">
            <option value="minutes">{tr("reminder.unit.minutes")}</option>
            <option value="hours">{tr("reminder.unit.hours")}</option>
            <option value="days">{tr("reminder.unit.days")}</option>
          </select>
        </div>
      )}

      {value.kind === "day" && (
        <TextField label={`${tr("reminder.at")}`} type="time" step={900} value={value.time} onChange={(e) => onChange({ ...value, time: e.target.value })} disabled={disabled} />
      )}

      {value.kind === "exact" && (
        <div className="grid grid-cols-2 gap-3">
          <TextField label={tr("reminder.date")} type="date" value={value.date} onChange={(e) => onChange({ ...value, date: e.target.value })} disabled={disabled} />
          <TextField label={tr("reminder.time")} type="time" step={900} value={value.time} onChange={(e) => onChange({ ...value, time: e.target.value })} disabled={disabled} />
        </div>
      )}

      {value.kind !== "none" && (
        <div className="space-y-1 text-xs leading-relaxed" aria-live="polite">
          {instant && <p className={past ? "text-danger" : "font-medium text-ink"}>{past ? tr("reminder.past") : tr("reminder.willRing", { when: formatReminderWhen(instant) })}</p>}
          <p className="text-ink-faint">{tr("reminder.both")}{repeating ? ` ${tr("reminder.repeat")}` : ""}</p>
        </div>
      )}
    </div>
  );
}
