"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { CalendarEventModal, type EventDraft } from "@/components/couple/calendar-event-modal";
import { CalendarWeek } from "@/components/couple/calendar-week";
import { useCalendarMenuDismiss } from "@/hooks/use-calendar-menu-dismiss";
import { useCalendarCopy } from "@/hooks/use-calendar-copy";
import { CalendarToolbar } from "@/components/couple/calendar-toolbar";
import { CalendarMonthGrid } from "@/components/couple/calendar-month-grid";
import { CalendarSelectedPanel } from "@/components/couple/calendar-selected-panel";
import { CalendarContextMenu, type MenuState } from "@/components/couple/calendar-context-menu";
import { formatMonthTitle, formatWeekTitle, mondayOf } from "@/utils/calendar-format";
import { useCalendarEvents } from "@/hooks/use-calendar-events";
import { useCalendarTodos } from "@/hooks/use-calendar-todos";
import { setTodoDone } from "@/services/todos";
import { featureOn } from "@/utils/features";
import { createEvent, deleteEvent, updateEvent, type EventInput } from "@/services/calendar";
import { dayShift, eventAuthor, eventsInRange, minToTime } from "@/utils/calendar";
import { shiftReminder } from "@/utils/event-reminder";
import { addDays, todayISO } from "@/utils/days";
import type { CalendarEvent, Todo } from "@/types";

import { tr } from "@/lib/i18n/tr";
type ViewMode = "month" | "week";

export function CalendarPage() {
  const { couple, profile, partner } = useWorkspace();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [whoState, setWhoState] = useState<"all" | "mine" | "partner">(() => {
    try { const v = window.localStorage.getItem("together-calendar-who"); return v === "mine" || v === "partner" ? v : "all"; } catch { return "all"; }
  });
  const who = partner ? whoState : "all";
  const setWho = (next: "all" | "mine" | "partner") => {
    setWhoState(next);
    try { window.localStorage.setItem("together-calendar-who", next); } catch { /* ignore */ }
  };
  const authorOf = useCallback((ev: CalendarEvent) => eventAuthor(ev.created_by, profile, partner), [profile, partner]);
  const router = useRouter();
  const today = todayISO();
  // /calendar?date=2026-11-20 открывает календарь сразу на этом дне (так ведут дни с главной)
  const dateParam = useSearchParams().get("date");
  const initialDay = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) && !Number.isNaN(Date.parse(dateParam)) ? dateParam : null;
  const [view, setViewState] = useState<ViewMode>(() => {
    try { return window.localStorage.getItem("together-calendar-view") === "week" ? "week" : "month"; } catch { return "month"; }
  });
  const setView = (next: ViewMode) => {
    setViewState(next);
    setMenu(null); setRangeMode(false);
    if (next === "week") setWeekStart(mondayOf(anchor < head ? anchor : head));
    try { window.localStorage.setItem("together-calendar-view", next); } catch { /* ignore */ }
  };
  const [cursor, setCursor] = useState(() => (initialDay ? new Date(`${initialDay}T12:00:00`) : new Date()));
  const [anchor, setAnchor] = useState(initialDay ?? today);
  const [weekStart, setWeekStart] = useState(() => mondayOf(initialDay ?? today));
  const [head, setHead] = useState(initialDay ?? today);
  // /calendar#new (кнопка «+» на телефоне) сразу открывает создание пометки на сегодня
  const [draft, setDraft] = useState<EventDraft | null>(() => (typeof window !== "undefined" && window.location.hash === "#new"
    ? { title: "", note: "", color: "rose", start: initialDay ?? today, end: initialDay ?? today, repeat: "none", allDay: true }
    : null));
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [actionError, setActionError] = useState("");
  const dragging = useRef(false);
  const dragEvent = useRef<{ ev: CalendarEvent; from: string; copy: boolean } | null>(null);
  const [dropDay, setDropDay] = useState<string | null>(null);
  const press = useRef<number | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  /** Телефон: после «Выбрать период» следующее касание задаёт последний день периода. */
  const [rangeMode, setRangeMode] = useState(false);
  const [slide, setSlide] = useState<"next" | "prev" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const gridStart = todayISO(new Date(year, month, 1 - firstOffset));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)); // 42 строк — дёшево, мемоизация не нужна
  const rangeFrom = view === "week" ? weekStart : cells[0];
  const rangeTo = view === "week" ? addDays(weekStart, 6) : cells[41];
  const { events: allEvents, error, reload } = useCalendarEvents(rangeFrom, rangeTo);
  // Фильтр по автору: «Мои» и «Маши» (имя партнёра) или все события пары
  const events = useMemo(
    () => (who === "all" ? allEvents : allEvents.filter((e) => e.created_by === (who === "mine" ? profile?.id : partner?.id))),
    [allEvents, who, profile?.id, partner?.id],
  );
  const { todos, reload: reloadTodos } = useCalendarTodos(rangeFrom, rangeTo, featureOn(couple, "todos"));

  const copy = useCalendarCopy({
    coupleId: couple?.id, userId: profile?.id, reload, setError: setActionError, shortcutsEnabled: draft === null,
    fallbackDay: () => (view === "week" ? (weekStart <= today && today <= addDays(weekStart, 6) ? today : weekStart) : (anchor < head ? anchor : head)),
  });

  const selStart = anchor < head ? anchor : head;
  const selEnd = anchor < head ? head : anchor;
  const selCount = Math.round((Date.parse(selEnd) - Date.parse(selStart)) / 86_400_000) + 1;
  const monthName = formatMonthTitle(cursor);
  const selectedEvents = eventsInRange(events, selStart, selEnd);
  const selectedTodos = todos.filter((t) => t.due_day !== null && t.due_day >= selStart && t.due_day <= selEnd);

  // Неделя: страница не прокручивается, сетка занимает всё свободное место. Считаем отступ сверху и снизу (под нижнюю панель на телефоне).
  useEffect(() => {
    if (view !== "week") return;
    const el = wrapRef.current;
    if (!el) return;
    const fit = () => {
      let top = 0;
      for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) top += n.offsetTop; // не зависит от анимации появления страницы
      const main = el.closest("main");
      const bottom = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
      el.style.setProperty("--cal-top", `${Math.round(top)}px`);
      el.style.setProperty("--cal-bottom", `${Math.round(bottom)}px`);
    };
    window.scrollTo(0, 0);
    fit();
    const timer = window.setTimeout(fit, 350);
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    return () => { window.clearTimeout(timer); window.removeEventListener("resize", fit); window.visualViewport?.removeEventListener("resize", fit); };
  }, [view]);

  const closeMenu = useCallback(() => setMenu(null), []);
  const releaseDrag = useCallback(() => { dragging.current = false; }, []);
  useCalendarMenuDismiss(menu, menuRef, closeMenu, releaseDrag);

  const openMenu = useCallback((x: number, y: number, target: MenuState["target"]) => {
    const width = 244, height = target.kind === "event" ? 392 : target.kind === "slot" ? 190 : 250;
    setMenu({ x: Math.max(8, Math.min(x, window.innerWidth - width - 8)), y: Math.max(8, Math.min(y, window.innerHeight - height - 8)), target });
  }, []);

  const openNew = (start: string, end: string) => { setMenu(null); setDraft({ title: "", note: "", color: "rose", start, end, repeat: "none", allDay: true }); };
  const openEdit = (e: CalendarEvent) => { setMenu(null); setDraft({ id: e.id, title: e.title, note: e.note ?? "", color: e.color, start: e.series_start ?? e.start_day, end: e.series_end ?? e.end_day, repeat: e.repeat ?? "none", allDay: !e.start_time, startTime: e.start_time ?? undefined, endTime: e.end_time ?? undefined, reminderAt: e.reminder_at ?? null, reminderOffsetMinutes: e.reminder_offset_minutes ?? null, by: authorOf(e)?.name }); };

  async function save(input: EventInput, id?: string) {
    if (!couple || !profile) return;
    if (id) await updateEvent(id, input); else await createEvent(couple.id, profile.id, input);
    await reload();
  }
  async function remove(id: string) { await deleteEvent(id); await reload(); }
  async function removeWithConfirm(e: CalendarEvent) {
    setMenu(null); setActionError("");
    if (!window.confirm(e.repeat && e.repeat !== "none" ? tr("calendar-page.1", { title: e.title }) : tr("calendar-event-modal.9", { title: e.title }))) return;
    try { await remove(e.id); } catch (err) { setActionError(err instanceof Error ? err.message : tr("calendar-page.2")); }
  }

  /** Перенос пометки на другой день: сдвигает её даты (у повторяющейся сдвигается вся серия). */
  async function moveEvent(toIso: string) {
    const drag = dragEvent.current;
    dragEvent.current = null;
    setDropDay(null);
    if (!drag || toIso === drag.from) return;
    const { ev } = drag;
    if (drag.copy) { await copy.placeCopy(ev, toIso, null); return; } // Alt/Ctrl + перетаскивание: копия, оригинал остаётся
    const delta = dayShift(drag.from, toIso);
    if (ev.repeat && ev.repeat !== "none" && !window.confirm(tr("calendar-page.3", { title: ev.title, v: delta > 0 ? "+" : "", delta }))) return;
    setActionError("");
    try {
      await updateEvent(ev.id, { title: ev.title, note: ev.note ?? "", color: ev.color, start: addDays(ev.series_start ?? ev.start_day, delta), end: addDays(ev.series_end ?? ev.end_day, delta), repeat: ev.repeat ?? "none", reminderAt: shiftReminder(ev, delta), reminderOffsetMinutes: ev.reminder_offset_minutes ?? null });
      await reload();
    } catch (err) { setActionError(err instanceof Error ? err.message : tr("calendar-page.4")); }
  }

  /** Новое событие со временем из недельного вида. */
  const openNewTimed = (day: string, startMin: number, endMin: number) => {
    setMenu(null);
    setDraft({ title: "", note: "", color: "rose", start: day, end: day, repeat: "none", allDay: false, startTime: minToTime(startMin), endTime: minToTime(endMin) });
  };

  /** Перенос или растягивание блока в неделе: меняет день и время (у повторяющегося события сдвигается вся серия). */
  async function changeTimes(ev: CalendarEvent, day: string, startMin: number, endMin: number) {
    const delta = dayShift(ev.start_day, day);
    if (ev.repeat && ev.repeat !== "none" && !window.confirm(tr("calendar.confirmSeries", { title: ev.title, shift: delta ? tr("calendar-page.7", { v: delta > 0 ? "+" : "", delta }) : "" }))) { await reload(); return; }
    setActionError("");
    try {
      await updateEvent(ev.id, {
        title: ev.title, note: ev.note ?? "", color: ev.color, repeat: ev.repeat ?? "none",
        start: addDays(ev.series_start ?? ev.start_day, delta), end: addDays(ev.series_end ?? ev.end_day, delta),
        startTime: minToTime(startMin), endTime: minToTime(endMin),
        reminderAt: shiftReminder(ev, delta, minToTime(startMin)), reminderOffsetMinutes: ev.reminder_offset_minutes ?? null,
      });
      await reload();
    } catch (err) { setActionError(err instanceof Error ? err.message : tr("calendar-page.8")); await reload(); }
  }

  /** «Дублировать…»: открывает форму с данными события как новой записи, чтобы поменять день и время. */
  const duplicateEvent = (e: CalendarEvent) => {
    setMenu(null);
    setDraft({ title: e.title, note: e.note ?? "", color: e.color, start: e.start_day, end: e.end_day, repeat: "none", allDay: !e.start_time, startTime: e.start_time ?? undefined, endTime: e.end_time ?? undefined, reminderAt: e.reminder_offset_minutes != null ? e.reminder_at : null, reminderOffsetMinutes: e.reminder_offset_minutes ?? null });
  };
  const removeSelected = async () => {
    setMenu(null);
    const ids = new Set(selectedEvents.map((e) => e.id));
    if (!window.confirm(tr("calendar-page.9", { size: ids.size }))) return;
    await copy.removeMany(selectedEvents);
  };
  const weekShift = (n: number) => { setWeekStart((w) => addDays(w, 7 * n)); setMenu(null); };
  const weekTitle = formatWeekTitle(weekStart);

  function onDayPointerDown(e: ReactPointerEvent, iso: string) {
    if (e.button !== 0) return; // правая кнопка не меняет выделение — этим занимается меню
    setMenu(null);
    if (e.pointerType === "touch") {
      // Телефон: короткое касание выбирает день (см. onDayPointerUp), долгое нажатие открывает меню, а свайп листает месяц.
      const { clientX, clientY } = e;
      pressStart.current = { x: clientX, y: clientY };
      if (press.current) clearTimeout(press.current);
      press.current = window.setTimeout(() => { press.current = null; setRangeMode(false); setAnchor(iso); setHead(iso); openMenu(clientX, clientY, { kind: "day", iso }); }, 520);
      return;
    }
    if (e.shiftKey) setHead(iso);
    else { setAnchor(iso); setHead(iso); }
    dragging.current = e.pointerType === "mouse";
  }
  const cancelPress = () => { if (press.current) { clearTimeout(press.current); press.current = null; } };
  function onDayPointerUp(e: ReactPointerEvent, iso: string) {
    if (e.pointerType === "touch" && press.current) {
      cancelPress();
      if (rangeMode) { setHead(iso); setRangeMode(false); } else { setAnchor(iso); setHead(iso); }
      return;
    }
    cancelPress();
  }
  function onDayPointerMove(e: ReactPointerEvent) {
    // Дрожание пальца не считается движением: отменяем нажатие, только если палец сдвинулся заметно.
    if (e.pointerType !== "touch" || !pressStart.current) return;
    if (Math.hypot(e.clientX - pressStart.current.x, e.clientY - pressStart.current.y) > 10) cancelPress();
  }
  function onDayEnter(iso: string) { if (dragging.current) setHead(iso); }
  function onDayContext(e: ReactMouseEvent, iso: string) {
    e.preventDefault();
    cancelPress();
    if (iso < selStart || iso > selEnd) { setAnchor(iso); setHead(iso); }
    openMenu(e.clientX, e.clientY, { kind: "day", iso });
  }
  function onChipContext(e: ReactMouseEvent, event: CalendarEvent) {
    e.preventDefault(); e.stopPropagation();
    openMenu(e.clientX, e.clientY, { kind: "event", event });
  }

  const goTo = (d: Date) => {
    const diff = d.getFullYear() * 12 + d.getMonth() - (year * 12 + month);
    setSlide(diff === 0 ? null : diff > 0 ? "next" : "prev");
    setCursor(d); setMenu(null); setRangeMode(false);
  };
  const monthShift = (n: number) => goTo(new Date(year, month + n, 1));

  // Свайп по сетке: влево — следующий месяц, вправо — предыдущий (только явное горизонтальное движение).
  function onSwipeStart(e: React.TouchEvent) { swipe.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }
  function onSwipeEnd(e: React.TouchEvent) {
    const start = swipe.current; swipe.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) { cancelPress(); monthShift(dx < 0 ? 1 : -1); }
  }

  async function toggleTodo(t: Todo) {
    if (!profile) return;
    setActionError("");
    try { await setTodoDone(t.id, profile.id, !t.done_at); await reloadTodos(); }
    catch (err) { setActionError(err instanceof Error ? err.message : tr("calendar-page.10")); }
  }
  const addNew = () => {
    if (view === "month") { openNew(selStart, selEnd); return; }
    const n = new Date();
    const m = Math.min(Math.ceil((n.getHours() * 60 + n.getMinutes()) / 30) * 30, 22 * 60);
    openNewTimed(weekStart <= today && today <= addDays(weekStart, 6) ? today : weekStart, m, m + 60);
  };
  const menuDay = menu?.target.kind === "day" ? menu.target.iso : null;
  const inSelection = menuDay !== null && menuDay >= selStart && menuDay <= selEnd;
  const newStart = menuDay && inSelection ? selStart : menuDay ?? today;
  const newEnd = menuDay && inSelection ? selEnd : menuDay ?? today;

  return (
    <div ref={wrapRef} className={`calendar-page-full${view === "week" ? " is-week" : ""}`}>
      <section className="dashboard-card calendar-full-card">
        <CalendarToolbar
          view={view} weekTitle={weekTitle} monthName={monthName} onView={setView} onAdd={addNew}
          onWeekShift={weekShift} onWeekToday={() => setWeekStart(mondayOf(today))}
          onMonthShift={monthShift} onMonthToday={() => { goTo(new Date()); setAnchor(today); setHead(today); }}
          who={who} onWho={setWho} partnerName={partner?.display_name ?? null}
        />

        {view === "month" ? (
          <>
        {rangeMode && (
          <div className="cal-range-banner" role="status">
            <span>{tr("calendar-page.11")}</span>
            <button type="button" onClick={() => setRangeMode(false)}>{tr("avatar-picker.8")}</button>
          </div>
        )}

        <CalendarMonthGrid
          year={year} month={month} monthName={monthName} slide={slide} cells={cells} events={events} todos={todos} today={today}
          selStart={selStart} selEnd={selEnd} dropDay={dropDay}
          onSwipeStart={onSwipeStart} onSwipeEnd={onSwipeEnd}
          onDayPointerDown={onDayPointerDown} onDayPointerUp={onDayPointerUp} onDayPointerMove={onDayPointerMove}
          onDayEnter={(iso) => { copy.setHoverCell(iso, null); onDayEnter(iso); }} onDayContext={onDayContext} onDayOpenNew={(iso) => openNew(iso, iso)}
          onDayKeyDown={(e, iso) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAnchor(iso); setHead(iso); } }}
          onDayDragOver={(e, iso) => { if (dragEvent.current) { e.preventDefault(); e.dataTransfer.dropEffect = dragEvent.current.copy ? "copy" : "move"; if (dropDay !== iso) setDropDay(iso); } }}
          onDayDrop={(e, iso) => { e.preventDefault(); void moveEvent(iso); }}
          cancelPress={cancelPress}
          onChipDragStart={(e, ev, from) => { dragEvent.current = { ev, from, copy: e.altKey || e.ctrlKey }; e.dataTransfer.effectAllowed = "copyMove"; e.dataTransfer.setData("text/plain", ev.id); setMenu(null); }}
          onChipDragEnd={() => { dragEvent.current = null; setDropDay(null); }}
          onChipContext={onChipContext} onChipHover={copy.setHoverEvent} onEdit={openEdit} onOpenTodos={() => router.push("/todos")}
          authorOf={authorOf}
        />
        <p className="cal-hint cal-hint-desktop">{tr("calendar-page.12")}</p>
        <p className="cal-hint cal-hint-touch">{tr("calendar-page.13")}</p>
          </>
        ) : (
          <>
            <CalendarWeek
              weekStart={weekStart}
              today={today}
              events={events}
              todos={todos}
              onCreate={openNewTimed}
              onCreateAllDay={(day) => openNew(day, day)}
              onEdit={openEdit}
              onChangeTimes={(ev, day, s, e) => void changeTimes(ev, day, s, e)}
              onCopyTimes={(ev, day, s, e) => void copy.copyToPlace(ev, day, s, e)}
              onOpenTodos={() => router.push("/todos")}
              onSlotContext={(x, y, day, minute) => openMenu(x, y, { kind: "slot", iso: day, minute })}
              onEventContext={(x, y, ev) => openMenu(x, y, { kind: "event", event: ev })}
              onCopyEvent={copy.copyEvent}
              onHoverCell={copy.setHoverCell}
              onHoverEvent={copy.setHoverEvent}
              authorOf={authorOf}
            />
          </>
        )}
      </section>

      {copy.notice && <p role="status" className="mt-4 rounded-xl bg-sand-100 px-4 py-3 text-sm text-ink">{copy.notice}</p>}
      {(error || actionError) && <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error || actionError}</p>}

      {view === "month" && (
      <CalendarSelectedPanel
        selStart={selStart} selEnd={selEnd} selCount={selCount} events={selectedEvents} todos={selectedTodos}
        onAdd={() => openNew(selStart, selEnd)} onEdit={openEdit} onRemove={(ev) => void removeWithConfirm(ev)}
        onToggleTodo={(t) => void toggleTodo(t)} onOpenTodos={() => router.push("/todos")} onEventContext={onChipContext} authorOf={authorOf}
      />
      )}

      {menu && (
        <CalendarContextMenu
          menu={menu} menuRef={menuRef} selStart={selStart} selEnd={selEnd} selCount={selCount}
          inSelection={inSelection} newStart={newStart} newEnd={newEnd}
          onNew={openNew}
          onPickRange={(iso) => { setAnchor(iso); setHead(iso); setRangeMode(true); setMenu(null); }}
          onPickWeek={(iso) => { const w = (new Date(`${iso}T12:00:00`).getDay() + 6) % 7; setAnchor(addDays(iso, -w)); setHead(addDays(iso, 6 - w)); setMenu(null); }}
          onToday={() => { setAnchor(today); setHead(today); goTo(new Date()); setWeekStart(mondayOf(today)); }}
          onEdit={openEdit} onRemove={(ev) => void removeWithConfirm(ev)}
          clipboard={copy.clipboard} selectedEventCount={new Set(selectedEvents.map((e) => e.id)).size}
          onNewAtSlot={(day, minute) => openNewTimed(day, minute, Math.min(minute + 60, 1440))} onNewAllDay={(day) => openNew(day, day)}
          onRemoveSelected={() => void removeSelected()}
          onCopy={(ev) => { setMenu(null); copy.copyEvent(ev); }}
          onPaste={(day, minute) => { setMenu(null); copy.paste(day, minute); }}
          onDuplicate={duplicateEvent}
          onCopyTo={(ev, target) => { setMenu(null); void copy.copyTo(ev, target); }}
          onColor={(ev, color) => { setMenu(null); void copy.recolor(ev, color); }}
        />
      )}

      <CalendarEventModal draft={draft} onClose={() => setDraft(null)} onSave={save} onDelete={remove} />
    </div>
  );
}
