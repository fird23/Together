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
};

/** Заголовок страницы, переключатель «Месяц / Неделя», кнопка добавления и стрелки навигации. */
export function CalendarToolbar({ view, weekTitle, monthName, onView, onAdd, onWeekShift, onWeekToday, onMonthShift, onMonthToday }: Props) {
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
