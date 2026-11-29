"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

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
      <h1 className="cal-page-title font-serif">Календарь</h1>
      {view === "week" && (
        <div className="calendar-full-toolbar cal-nav-row cal-nav-inline">
          <button className="calendar-nav" onClick={() => onWeekShift(-1)} aria-label="Предыдущая неделя"><ChevronLeft /></button>
          <h2 className="font-serif cw-title">{weekTitle}</h2>
          <button className="calendar-nav" onClick={() => onWeekShift(1)} aria-label="Следующая неделя"><ChevronRight /></button>
          <button className="calendar-today" onClick={() => onWeekToday()}>Сегодня</button>
        </div>
      )}
      <div className="cal-view-switch" role="group" aria-label="Вид календаря">
        <button type="button" aria-pressed={view === "month"} onClick={() => onView("month")}>Месяц</button>
        <button type="button" aria-pressed={view === "week"} onClick={() => onView("week")}>Неделя</button>
      </div>
      {partnerName && (
        <div className="cal-view-switch cal-who-switch" role="group" aria-label="Чьи события показывать">
          <button type="button" aria-pressed={who === "all"} onClick={() => onWho("all")}>Все</button>
          <button type="button" aria-pressed={who === "mine"} onClick={() => onWho("mine")}>Мои</button>
          <button type="button" aria-pressed={who === "partner"} onClick={() => onWho("partner")} title={`События: ${partnerName}`}>{partnerName.length > 10 ? `${partnerName.slice(0, 9)}…` : partnerName}</button>
        </div>
      )}
      <button
        type="button"
        className="cal-add"
        onClick={onAdd}
      ><Plus size={15} /> {view === "month" ? "Пометка" : "Событие"}</button>
    </div>
    {view === "week" ? null : (
    <div className="calendar-full-toolbar cal-nav-row">
      <button className="calendar-nav" onClick={() => onMonthShift(-1)} aria-label="Предыдущий месяц"><ChevronLeft /></button>
      <h2 className="font-serif">{monthName}</h2>
      <button className="calendar-nav" onClick={() => onMonthShift(1)} aria-label="Следующий месяц"><ChevronRight /></button>
      <button className="calendar-today" onClick={onMonthToday}>Сегодня</button>
    </div>
    )}
    </>
  );
}
