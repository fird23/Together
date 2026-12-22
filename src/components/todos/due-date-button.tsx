"use client";

import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { addDays, todayISO } from "@/utils/days";
import { MONTH_NAMES, monthGrid, shiftMonth } from "@/utils/date-grid";
import { weekdayLabels } from "@/utils/calendar-format";
import { isSundayFirst } from "@/lib/clock-prefs";
import { cn } from "@/utils/cn";

import { tr, currentLocale } from "@/lib/i18n/tr";
const shortLabel = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const label = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/**
 * Кнопка «Срок»: по нажатию открывается собственный календарь (на телефоне и компьютере выглядит одинаково),
 * в окне есть быстрые варианты «Сегодня», «Завтра» и «Через неделю». Прошедшие дни выбрать нельзя.
 */
export function DueDateButton({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const today = todayISO();
  const [open, setOpen] = useState(false);
  const start = value || today;
  const [view, setView] = useState({ year: Number(start.slice(0, 4)), month: Number(start.slice(5, 7)) - 1 });

  function show() {
    const s = value || today;
    setView({ year: Number(s.slice(0, 4)), month: Number(s.slice(5, 7)) - 1 });
    setOpen(true);
  }
  function pick(iso: string) { onChange(iso); setOpen(false); }

  const sunFirst = isSundayFirst();
  const grid = monthGrid(view.year, view.month, sunFirst);
  const prev = shiftMonth(view.year, view.month, -1);
  const canGoBack = `${prev.year}-${String(prev.month + 1).padStart(2, "0")}` >= today.slice(0, 7);

  return (
    <div className="due-wrap">
      <button type="button" onClick={show} className={cn("due-btn", value && "has")} aria-haspopup="dialog" aria-label={value ? tr("due-date-button.1", { v: label(value) }) : tr("due-date-button.2")}>
        <CalendarDays size={15} aria-hidden="true" /> {value ? shortLabel(value) : tr("due-date-button.3")}
      </button>
      {value && <button type="button" className="due-clear" onClick={() => onChange("")} aria-label={tr("due-date-button.4")}><X size={14} /></button>}

      <Modal open={open} onClose={() => setOpen(false)} title={tr("due-date-button.3")} size="md">
        <div className="dp">
          <div className="dp-quick">
            <button type="button" onClick={() => pick(today)}>{tr("calendar-toolbar.3")}</button>
            <button type="button" onClick={() => pick(addDays(today, 1))}>{tr("upcoming-dates.1")}</button>
            <button type="button" onClick={() => pick(addDays(today, 7))}>{tr("calendar-context-menu.15")}</button>
            {value && <button type="button" className="dp-none" onClick={() => pick("")}>{tr("due-date-button.5")}</button>}
          </div>
          <div className="dp-head">
            <button type="button" aria-label={tr("calendar-preview.3")} disabled={!canGoBack} onClick={() => setView(prev)}><ChevronLeft size={20} /></button>
            <strong>{MONTH_NAMES[view.month]} {view.year}</strong>
            <button type="button" aria-label={tr("calendar-preview.4")} onClick={() => setView(shiftMonth(view.year, view.month, 1))}><ChevronRight size={20} /></button>
          </div>
          <div className="dp-week" aria-hidden="true">{weekdayLabels(sunFirst).map((w) => <span key={w}>{w}</span>)}</div>
          <div className="dp-grid" role="group" aria-label={`${MONTH_NAMES[view.month]} ${view.year}`}>
            {grid.map((d) => (
              <button
                key={d.iso} type="button" disabled={d.iso < today} aria-pressed={d.iso === value} aria-label={label(d.iso)} onClick={() => pick(d.iso)}
                className={cn("dp-day", !d.inMonth && "out", d.iso === today && "today", d.iso === value && "on")}
              >{d.day}</button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
