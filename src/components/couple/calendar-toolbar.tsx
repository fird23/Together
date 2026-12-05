"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, ListFilter, Plus } from "lucide-react";

import { tr } from "@/lib/i18n/tr";
type Props = {
  view: "month" | "week";
  weekTitle: string;
  monthName: string;
  onView: (view: "month" | "week") => void;
  onAdd: () => void;
  onWeekShift: (n: number) => void;
  onWeekToday: () => void;
  onMonthShift: (n: number) => void;
  onMonthToday: () => void;
  /** Чьи события показывать. Переключатель виден, только когда в паре двое. */
  who: "all" | "mine" | "partner";
  onWho: (who: "all" | "mine" | "partner") => void;
  partnerName: string | null;
};

/** Заголовок страницы, переключатель «Месяц / Неделя», кнопка добавления и стрелки навигации. */
export function CalendarToolbar({ view, weekTitle, monthName, onView, onAdd, onWeekShift, onWeekToday, onMonthShift, onMonthToday, who, onWho, partnerName }: Props) {
  return (
    <>
    <div className="cal-toolbar-actions">
      <h1 className="cal-page-title font-serif">{tr("calendar-preview.1")}</h1>
      {view === "week" && (
        <div className="calendar-full-toolbar cal-nav-row cal-nav-inline">
          <button className="calendar-nav" onClick={() => onWeekShift(-1)} aria-label={tr("calendar-toolbar.1")}><ChevronLeft /></button>
          <h2 className="font-serif cw-title">{weekTitle}</h2>
          <button className="calendar-nav" onClick={() => onWeekShift(1)} aria-label={tr("calendar-toolbar.2")}><ChevronRight /></button>
          <button className="calendar-today" onClick={() => onWeekToday()}>{tr("calendar-toolbar.3")}</button>
        </div>
      )}
      <div className="cal-view-switch" role="group" aria-label={tr("calendar-toolbar.4")}>
        <button type="button" aria-pressed={view === "month"} onClick={() => onView("month")}>{tr("birthday-form.18")}</button>
        <button type="button" aria-pressed={view === "week"} onClick={() => onView("week")}>{tr("calendar-toolbar.5")}</button>
      </div>
      {partnerName && (
        <WhoMenu who={who} onWho={onWho} partnerName={partnerName} />
      )}
      {partnerName && (
        <div className="cal-view-switch cal-who-switch" role="group" aria-label={tr("calendar-toolbar.6")}>
          <button type="button" aria-pressed={who === "all"} onClick={() => onWho("all")}>{tr("calendar-toolbar.7")}</button>
          <button type="button" aria-pressed={who === "mine"} onClick={() => onWho("mine")}>{tr("calendar-toolbar.8")}</button>
          <button type="button" aria-pressed={who === "partner"} onClick={() => onWho("partner")} title={tr("calendar-toolbar.9", { partnerName })}>{partnerName.length > 10 ? `${partnerName.slice(0, 9)}…` : partnerName}</button>
        </div>
      )}
      <button
        type="button"
        className="cal-add"
        onClick={onAdd}
      ><Plus size={15} /> {view === "month" ? tr("calendar-toolbar.10") : tr("calendar-toolbar.11")}</button>
    </div>
    {view === "week" ? null : (
    <div className="calendar-full-toolbar cal-nav-row">
      <button className="calendar-nav" onClick={() => onMonthShift(-1)} aria-label={tr("calendar-preview.3")}><ChevronLeft /></button>
      <h2 className="font-serif">{monthName}</h2>
      <button className="calendar-nav" onClick={() => onMonthShift(1)} aria-label={tr("calendar-preview.4")}><ChevronRight /></button>
      <button className="calendar-today" onClick={onMonthToday}>{tr("calendar-toolbar.3")}</button>
    </div>
    )}
    </>
  );
}

type Who = "all" | "mine" | "partner";

/**
 * Фильтр «чьи события» для телефона: одна кнопка вместо трёх, по нажатию открывается список.
 * На компьютере вместо неё виден переключатель «Все / Мои / имя» (см. стили .cal-who-menu и .cal-who-switch).
 */
function WhoMenu({ who, onWho, partnerName }: { who: Who; onWho: (who: Who) => void; partnerName: string }) {
  const [open, setOpen] = useState(false);
  const options: { id: Who; label: string }[] = [{ id: "all", label: tr("calendar-toolbar.12") }, { id: "mine", label: tr("calendar-toolbar.13") }, { id: "partner", label: tr("calendar-toolbar.14", { partnerName }) }];
  return (
    <div className="cal-who-menu">
      <button type="button" className="cal-who-button" aria-haspopup="menu" aria-expanded={open} aria-label={tr("calendar-toolbar.6")} onClick={() => setOpen((v) => !v)}>
        <ListFilter size={18} aria-hidden="true" />
        {who !== "all" && <i className="cal-who-dot" aria-hidden="true" />}
      </button>
      {open && (
        <>
          <button type="button" className="cal-who-backdrop" aria-label={tr("about-app.20")} tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="cal-who-popover" role="menu">
            {options.map((option) => (
              <button key={option.id} type="button" role="menuitemradio" aria-checked={who === option.id} onClick={() => { onWho(option.id); setOpen(false); }}>
                <span>{option.label}</span>
                {who === option.id && <Check size={16} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
