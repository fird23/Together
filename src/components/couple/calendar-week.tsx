"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { cn } from "@/utils/cn";
import { colorHex, layoutCascade, minToTime, timeToMin } from "@/utils/calendar";
import type { EventAuthor } from "@/utils/calendar";
import { formatClock, formatHour } from "@/lib/clock-prefs";
import { addDays } from "@/utils/days";
import { cleanTodoTitle } from "@/utils/todo-title";
import type { CalendarEvent, Todo } from "@/types";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const HOUR = 48; // пикселей на час
const SNAP = 15; // шаг сетки, минут
const DAY_MIN = 1440;
const MIN_LAYOUT = 30; // для раскладки короткое событие занимает хотя бы столько
/** Время для показа: в формате из настроек (24 часа или AM/PM). */
const clockOf = (m: number) => formatClock(minToTime(m));
const WEEKDAYS = lazyI18n(() => ([tr("calendar-preview.5"), tr("calendar-preview.6"), tr("calendar-preview.7"), tr("calendar-preview.8"), tr("calendar-preview.9"), tr("calendar-preview.10"), tr("calendar-preview.11")]));

const px = (m: number) => (m / 60) * HOUR;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));
const roundTo = (m: number, step = SNAP) => Math.round(m / step) * step;
const floorTo = (m: number, step = SNAP) => Math.floor(m / step) * step;
const ceilTo = (m: number, step = SNAP) => Math.ceil(m / step) * step;
const evStyle = (hex: string) => ({ "--ev": hex }) as CSSProperties;
const keyOf = (ev: CalendarEvent) => `${ev.id}:${ev.start_day}`;
const fullDate = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

type Op =
  | { kind: "create"; day: string; a: number; b: number }
  | { kind: "move"; key: string; day: string; start: number; end: number; copy: boolean }
  | { kind: "resize"; key: string; end: number };

type Drag = { kind: "move" | "resize"; ev: CalendarEvent; key: string; day: string; start: number; end: number; grab: number; x0: number; y0: number; moved: boolean };

const LONG_PRESS_MS = 520;
const LIFT_MS = 380; // сколько держать палец на блоке, чтобы поднять его для переноса
const EDGE = 40; // у края сетки на таком расстоянии (px) включается прокрутка при переносе
const AXIS = 46; // ширина колонки с часами

/**
 * Неделя как в Google Календаре: события со временем стоят блоками по часам, пометки на весь день и дела
 * со сроком лежат сверху. Создать: протяните по свободному месту (мышь) или нажмите на него (телефон).
 * Блок можно перетащить (день и время) и растянуть за нижний край (мышь). С зажатым Alt (или Ctrl) перетаскивание
 * делает копию. ПКМ открывает меню на блоке и на свободном месте. На телефоне блок поднимается долгим нажатием и переносится
 * пальцем (сетка сама прокручивается у края); если отпустить, не двигая, откроется меню. Автор блока виден значком и подписью.
 */
export function CalendarWeek({
  weekStart, today, events, todos, onCreate, onCreateAllDay, onEdit, onChangeTimes, onCopyTimes, onOpenTodos,
  onSlotContext, onEventContext, onCopyEvent, onHoverCell, onHoverEvent, authorOf, picked,
}: {
  weekStart: string;
  today: string;
  /** Выбранные события (режим выбора нескольких). */
  picked?: ReadonlySet<string>;
  events: CalendarEvent[];
  todos: Todo[];
  onCreate: (day: string, startMin: number, endMin: number) => void;
  onCreateAllDay: (day: string) => void;
  onEdit: (ev: CalendarEvent) => void;
  onChangeTimes: (ev: CalendarEvent, day: string, startMin: number, endMin: number) => void;
  /** Копия блока на новое место (перетаскивание с Alt). */
  onCopyTimes: (ev: CalendarEvent, day: string, startMin: number, endMin: number) => void;
  onOpenTodos: () => void;
  /** Меню на свободном месте: координаты экрана, день и время. */
  onSlotContext: (x: number, y: number, day: string, minute: number) => void;
  onEventContext: (x: number, y: number, ev: CalendarEvent) => void;
  /** Ctrl+C на выбранном с клавиатуры блоке. */
  onCopyEvent: (ev: CalendarEvent) => void;
  /** Куда сейчас указывает мышь: нужно для Ctrl+V. */
  onHoverCell: (day: string | null, minute: number | null) => void;
  onHoverEvent: (ev: CalendarEvent | null) => void;
  /** Кто создал блок (для значка и подписи). */
  authorOf: (ev: CalendarEvent) => EventAuthor | null;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const scroller = useRef<HTMLDivElement>(null);
  const cols = useRef<(HTMLDivElement | null)[]>([]);
  const opRef = useRef<Op | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const tap = useRef<{ x: number; y: number; t: number; raw: number } | null>(null);
  const suppressClick = useRef(false);
  const liftedRef = useRef(false);
  const lastPt = useRef({ x: 0, y: 0 });
  const copyRef = useRef(false);
  const raf = useRef(0);
  const lastType = useRef("mouse");
  const [lifted, setLifted] = useState<string | null>(null);
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const [op, setOpState] = useState<Op | null>(null);
  const [now, setNow] = useState(() => new Date());

  const setOp = (next: Op | null) => { opRef.current = next; setOpState(next); };

  /** Долгое нажатие пальцем: открывает меню. Сдвиг пальца больше 10 пикселей (прокрутка) отменяет его. */
  const startPress = (e: ReactPointerEvent, open: (x: number, y: number) => void) => {
    cancelPress();
    const { clientX: x, clientY: y } = e;
    press.current = { x, y, timer: window.setTimeout(() => {
      press.current = null; tap.current = null; suppressClick.current = true;
      window.setTimeout(() => { suppressClick.current = false; }, 700);
      open(x, y);
    }, LONG_PRESS_MS) };
  };
  const cancelPress = () => { if (press.current) { window.clearTimeout(press.current.timer); press.current = null; } };
  const movePress = (e: ReactPointerEvent) => { if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) cancelPress(); };

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  // Пока блок поднят пальцем, сетка не должна прокручиваться вместе с ним (прокрутка у края идёт отдельно).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const block = (e: TouchEvent) => { if (liftedRef.current && e.cancelable) e.preventDefault(); };
    el.addEventListener("touchmove", block, { passive: false });
    return () => { el.removeEventListener("touchmove", block); if (raf.current) cancelAnimationFrame(raf.current); };
  }, []);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // При открытии недели прокручиваем к рабочему времени или к текущему часу.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const todayIdx = days.indexOf(today);
    el.scrollTop = px(todayIdx >= 0 ? Math.max(0, nowMin - 90) : 7 * 60);
    // Телефон: сетка шире экрана, поэтому подводим к сегодняшнему дню
    el.scrollLeft = todayIdx > 0 ? Math.max(0, (todayIdx - 1) * ((el.scrollWidth - 46) / 7)) : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart]);

  const timed = events.filter((e) => e.start_time && e.end_time);
  const allDay = (day: string) => events.filter((e) => !e.start_time && e.start_day <= day && day <= e.end_day);
  const todosOn = (day: string) => todos.filter((t) => t.due_day === day);

  /** Где событие стоит сейчас (с учётом перетаскивания и растягивания). */
  const placed = (ev: CalendarEvent) => {
    const k = keyOf(ev);
    let day = ev.start_day, start = timeToMin(ev.start_time!), end = timeToMin(ev.end_time!);
    if (op?.kind === "move" && op.key === k && !op.copy) ({ day, start, end } = op);
    if (op?.kind === "resize" && op.key === k) end = op.end;
    return { day, start, end };
  };

  const minutesAt = (col: HTMLElement, clientY: number) => ((clientY - col.getBoundingClientRect().top) / HOUR) * 60;
  const colIndexAt = (clientX: number) => {
    const rects = cols.current.map((c) => c?.getBoundingClientRect());
    const hit = rects.findIndex((r) => r && clientX >= r.left && clientX < r.right);
    if (hit >= 0) return hit;
    return clientX < (rects[0]?.left ?? 0) ? 0 : 6;
  };

  // --- Создание нового события на свободном месте ---
  function onColDown(e: ReactPointerEvent<HTMLDivElement>, day: string) {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    const raw = clamp(minutesAt(e.currentTarget, e.clientY), 0, DAY_MIN - 1);
    if (e.pointerType === "mouse") {
      e.currentTarget.setPointerCapture(e.pointerId);
      setOp({ kind: "create", day, a: raw, b: raw });
    } else {
      tap.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, raw };
      startPress(e, (x, y) => onSlotContext(x, y, day, clamp(floorTo(raw, 30), 0, DAY_MIN - 30)));
    }
  }
  function onColMove(e: ReactPointerEvent<HTMLDivElement>) {
    movePress(e);
    const o = opRef.current;
    if (o?.kind !== "create") {
      if (e.pointerType === "mouse") onHoverCell(days[cols.current.indexOf(e.currentTarget)] ?? null, floorTo(clamp(minutesAt(e.currentTarget, e.clientY), 0, DAY_MIN - 1), 30));
      return;
    }
    setOp({ ...o, b: clamp(minutesAt(e.currentTarget, e.clientY), 0, DAY_MIN) });
  }
  function onColUp(e: ReactPointerEvent<HTMLDivElement>, day: string) {
    cancelPress();
    const o = opRef.current;
    if (o?.kind === "create") {
      setOp(null);
      let start = floorTo(Math.min(o.a, o.b)), end = ceilTo(Math.max(o.a, o.b));
      if (end - start < 30) end = start + 60; // нажатие без протяжки: час по умолчанию
      if (end > DAY_MIN) { end = DAY_MIN; start = Math.max(0, end - 60); }
      onCreate(day, start, end);
      return;
    }
    const t = tap.current;
    tap.current = null;
    if (t && e.pointerType !== "mouse" && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 8 && e.timeStamp - t.t < 450) {
      const start = clamp(floorTo(t.raw, 30), 0, DAY_MIN - 60);
      onCreate(day, start, start + 60);
    }
  }

  // --- Перетаскивание блока: мышь сразу, палец после долгого нажатия (блок «поднимается») ---
  const moveTo = (clientX: number, clientY: number, copy: boolean) => {
    const d = dragRef.current;
    if (!d || d.kind !== "move") return;
    const idx = colIndexAt(clientX);
    const col = cols.current[idx];
    if (!col) return;
    const duration = d.end - d.start;
    const start = clamp(roundTo(minutesAt(col, clientY - d.grab)), 0, DAY_MIN - duration);
    setOp({ kind: "move", key: d.key, day: days[idx], start, end: start + duration, copy });
  };
  const stopAutoScroll = () => { if (raf.current) { cancelAnimationFrame(raf.current); raf.current = 0; } };
  /** Если держать блок у края сетки, она сама прокручивается (на телефоне так добираются до дальних дней и часов). */
  const startAutoScroll = () => {
    if (raf.current) return;
    const tick = () => {
      const el = scroller.current;
      const d = dragRef.current;
      if (!el || !d || d.kind !== "move" || !d.moved) { raf.current = 0; return; }
      const r = el.getBoundingClientRect();
      const top = r.top + (el.querySelector(".cw-top")?.getBoundingClientRect().height ?? 0) + EDGE;
      const left = r.left + AXIS + EDGE, right = r.right - EDGE, bottom = r.bottom - EDGE;
      const { x, y } = lastPt.current;
      const speed = (over: number) => Math.min(18, 4 + over / 3);
      const dx = x > right ? speed(x - right) : x < left ? -speed(left - x) : 0;
      const dy = y > bottom ? speed(y - bottom) : y < top ? -speed(top - y) : 0;
      if (dx || dy) {
        const bx = el.scrollLeft, by = el.scrollTop;
        el.scrollBy(dx, dy);
        if (el.scrollLeft !== bx || el.scrollTop !== by) moveTo(x, y, copyRef.current);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const cancelDrag = () => {
    cancelPress(); stopAutoScroll();
    dragRef.current = null; liftedRef.current = false; setLifted(null); setOp(null);
  };

  function onBlockDown(e: ReactPointerEvent<HTMLDivElement>, ev: CalendarEvent, day: string, start: number, end: number) {
    if (e.button !== 0) return;
    lastType.current = e.pointerType;
    e.stopPropagation();
    const el = e.currentTarget;
    const grab = e.clientY - el.getBoundingClientRect().top;
    if (e.pointerType !== "mouse") {
      // Палец: короткое нажатие открывает блок, а если подержать — блок «поднимается» и его можно перенести
      // на другой день и время. Отпустили, не сдвинув, откроется меню. Сдвинули палец раньше — это обычная прокрутка.
      cancelPress();
      const { clientX: x, clientY: y, pointerId } = e;
      press.current = { x, y, timer: window.setTimeout(() => {
        press.current = null; tap.current = null;
        liftedRef.current = true; lastPt.current = { x, y }; copyRef.current = false;
        dragRef.current = { kind: "move", ev, key: keyOf(ev), day, start, end, grab, x0: x, y0: y, moved: false };
        setLifted(keyOf(ev));
        try { el.setPointerCapture(pointerId); } catch { /* палец уже поднят */ }
        if (typeof navigator.vibrate === "function") navigator.vibrate(12);
      }, LIFT_MS) };
      return;
    }
    el.setPointerCapture(e.pointerId);
    dragRef.current = { kind: "move", ev, key: keyOf(ev), day, start, end, grab, x0: e.clientX, y0: e.clientY, moved: false };
  }
  function onBlockMove(e: ReactPointerEvent<HTMLDivElement>) {
    lastPt.current = { x: e.clientX, y: e.clientY };
    movePress(e);
    const d = dragRef.current;
    if (!d || d.kind !== "move") return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return;
    d.moved = true;
    copyRef.current = e.altKey || e.ctrlKey;
    moveTo(e.clientX, e.clientY, copyRef.current);
    startAutoScroll();
  }
  function onBlockUp(e: ReactPointerEvent<HTMLDivElement>) {
    cancelPress(); stopAutoScroll();
    const d = dragRef.current;
    dragRef.current = null;
    const wasLifted = liftedRef.current;
    liftedRef.current = false; setLifted(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!d || d.kind !== "move") return;
    if (!d.moved) {
      if (wasLifted) { // подержали и отпустили, не двигая: меню блока
        suppressClick.current = true;
        window.setTimeout(() => { suppressClick.current = false; }, 400);
        onEventContext(e.clientX, e.clientY, d.ev);
      }
      return;
    }
    suppressClick.current = true;
    window.setTimeout(() => { suppressClick.current = false; }, wasLifted ? 400 : 0);
    const o = opRef.current;
    setOp(null);
    if (o?.kind === "move" && (o.day !== d.day || o.start !== d.start)) {
      if (o.copy) onCopyTimes(d.ev, o.day, o.start, o.end); else onChangeTimes(d.ev, o.day, o.start, o.end);
    }
  }

  // --- Растягивание блока за нижний край ---
  function onResizeDown(e: ReactPointerEvent<HTMLElement>, ev: CalendarEvent, day: string, start: number, end: number) {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { kind: "resize", ev, key: keyOf(ev), day, start, end, grab: 0, x0: e.clientX, y0: e.clientY, moved: false };
  }
  function onResizeMove(e: ReactPointerEvent<HTMLElement>) {
    const d = dragRef.current;
    const col = d ? cols.current[days.indexOf(d.day)] : null;
    if (!d || d.kind !== "resize" || !col) return;
    d.moved = true;
    setOp({ kind: "resize", key: d.key, end: clamp(roundTo(minutesAt(col, e.clientY)), d.start + SNAP, DAY_MIN) });
  }
  function onResizeUp(e: ReactPointerEvent<HTMLElement>) {
    const d = dragRef.current;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    const o = opRef.current;
    setOp(null);
    if (!d || d.kind !== "resize" || !d.moved) return;
    suppressClick.current = true;
    window.setTimeout(() => { suppressClick.current = false; }, 0);
    if (o?.kind === "resize" && o.end !== d.end) onChangeTimes(d.ev, d.day, d.start, o.end);
  }

  const blocks = timed.map((ev) => ({ ev, ghost: false, ...placed(ev) })).filter((x) => days.includes(x.day));
  // Копия при перетаскивании с Alt: оригинал стоит на месте, а «призрак» показывает, куда ляжет копия
  const copyOp = op?.kind === "move" && op.copy ? op : null;
  const copySource = copyOp ? timed.find((e) => keyOf(e) === copyOp.key) : undefined;
  if (copyOp && copySource && days.includes(copyOp.day)) blocks.push({ ev: copySource, ghost: true, day: copyOp.day, start: copyOp.start, end: copyOp.end });
  const lanesByDay = new Map(days.map((day) => [day, layoutCascade(blocks.filter((x) => x.day === day).map((x) => ({ id: x.ghost ? `${keyOf(x.ev)}:copy` : keyOf(x.ev), start: x.start, end: Math.max(x.end, x.start + MIN_LAYOUT) })))]));

  return (
    <div ref={scroller} className="cw-scroll" role="group" aria-label={tr("calendar-toolbar.5")} data-no-pull>
      <div className="cw-inner">
        <div className="cw-top">
          <div className="cw-row">
            <div className="cw-axis-cell" />
            {days.map((d) => (
              <div key={d} className={cn("cw-dayhead", d === today && "is-today")}>
                <span>{WEEKDAYS[(new Date(`${d}T12:00:00`).getDay() + 6) % 7]}</span>
                <b>{Number(d.slice(8))}</b>
              </div>
            ))}
          </div>
          <div className="cw-row cw-allday">
            <div className="cw-axis-cell cw-allday-label">{tr("calendar-week.1")}</div>
            {days.map((d) => {
              const evs = allDay(d), tds = todosOn(d);
              const shown = 3;
              const extra = Math.max(0, evs.length + tds.length - shown);
              return (
                <div key={d} className="cw-allday-cell" onDoubleClick={() => onCreateAllDay(d)} title={tr("calendar-week.2")}>
                  {evs.slice(0, shown).map((ev) => (
                    <div key={keyOf(ev)} role="button" tabIndex={0} className={cn("cal-chip", picked?.has(ev.id) && "is-picked")} style={evStyle(colorHex(ev.color))} title={ev.title}
                      onClick={() => onEdit(ev)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEdit(ev); } }}
                      onPointerEnter={() => onHoverEvent(ev)} onPointerLeave={() => onHoverEvent(null)}
                      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onEventContext(e.clientX, e.clientY, ev); }}>
                      {(() => { const a = authorOf(ev); return a ? <i className={cn("cal-by", a.mine && "is-mine")} title={tr("calendar-month-grid.3", { name: a.name })} aria-hidden="true">{a.initial}</i> : null; })()}{ev.repeat && ev.repeat !== "none" ? "↻ " : ""}{ev.title}
                    </div>
                  ))}
                  {tds.slice(0, Math.max(0, shown - evs.length)).map((t) => (
                    <div key={t.id} role="button" tabIndex={0} className={cn("cal-chip cal-chip-todo", t.done_at && "is-done")} style={evStyle(colorHex(t.color ?? "gray"))} title={tr("calendar-week.3", { v: cleanTodoTitle(t.title) })}
                      onClick={onOpenTodos} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onOpenTodos(); } }}>
                      {t.done_at ? "✓ " : "☐ "}{cleanTodoTitle(t.title)}
                    </div>
                  ))}
                  {extra > 0 && <span className="cal-more">+{tr("calendar-month-grid.6", { extra })}</span>}
                </div>
              );
            })}
          </div>
        </div>

        <div className="cw-body" style={{ height: px(DAY_MIN) }} onPointerLeave={() => onHoverCell(null, null)}>
          <div className="cw-axis" aria-hidden="true">
            {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => <span key={h} className="cw-hour" style={{ top: px(h * 60) }}>{formatHour(h)}</span>)}
          </div>
          {days.map((day, idx) => {
            const preview = op?.kind === "create" && op.day === day ? { start: floorTo(Math.min(op.a, op.b)), end: Math.max(ceilTo(Math.max(op.a, op.b)), floorTo(Math.min(op.a, op.b)) + SNAP) } : null;
            return (
              <div
                key={day}
                ref={(el) => { cols.current[idx] = el; }}
                aria-label={fullDate(day)}
                className={cn("cw-col", day === today && "is-today")}
                onPointerDown={(e) => onColDown(e, day)}
                onPointerMove={onColMove}
                onPointerUp={(e) => onColUp(e, day)}
                onPointerCancel={() => { cancelPress(); tap.current = null; if (opRef.current?.kind === "create") setOp(null); }}
                onContextMenu={(e) => {
                  if (e.target !== e.currentTarget) return;
                  e.preventDefault(); cancelPress();
                  onSlotContext(e.clientX, e.clientY, day, clamp(floorTo(minutesAt(e.currentTarget, e.clientY), 30), 0, DAY_MIN - 30));
                }}
              >
                {preview && <div className="cw-ghost" style={{ top: px(preview.start), height: px(preview.end - preview.start) }}><span>{clockOf(preview.start)}–{clockOf(preview.end)}</span></div>}
                {day === today && <div className="cw-now" style={{ top: px(nowMin) }} aria-hidden="true"><i /></div>}
              </div>
            );
          })}

          {/* Блоки лежат в общем слое, поэтому при переносе на другой день элемент не пересоздаётся */}
          <div className="cw-blocks">
            {blocks.map(({ ev, ghost, day, start, end }) => {
              const k = keyOf(ev);
              const laneId = ghost ? `${k}:copy` : k;
              const pos = lanesByDay.get(day)?.get(laneId) ?? { level: 0, levels: 1, slot: 0, slots: 1 };
              const dayIdx = days.indexOf(day);
              const dragging = ghost || ((op?.kind === "move" || op?.kind === "resize") && op.key === k && !(op.kind === "move" && op.copy));
              const short = end - start < 45;
              const author = authorOf(ev);
              const roomy = end - start >= 75;
              return (
                <div
                  key={laneId}
                  role="button"
                  tabIndex={ghost ? -1 : 0}
                  aria-hidden={ghost || undefined}
                  aria-label={`${ev.title}, ${clockOf(start)}–${clockOf(end)}${author ? tr("calendar-week.4", { name: author.name }) : ""}`}
                  className={cn("cw-block", picked?.has(ev.id) && "is-picked", short && "is-short", (dragging || lifted === k) && "is-dragging", lifted === k && "is-lifted", ghost && "is-copy", author && "has-by")}
                  style={{
                    ...evStyle(colorHex(ev.color)), top: px(start), height: Math.max(px(end - start) - 2, 18),
                    "--day": dayIdx, "--lv": pos.level, "--lvs": pos.levels, "--frac": pos.slots > 1 ? pos.slot / (pos.slots - 1) : 0, "--wd": 1 + (pos.slots - 1) * 0.5, "--z": pos.level * 10 + pos.slot,
                  } as CSSProperties}
                  onPointerDown={(e) => onBlockDown(e, ev, day, start, end)}
                  onPointerMove={onBlockMove}
                  onPointerUp={onBlockUp}
                  onPointerCancel={cancelDrag}
                  onPointerEnter={() => onHoverEvent(ev)}
                  onPointerLeave={() => onHoverEvent(null)}
                  onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); cancelPress(); if (lastType.current === "mouse") onEventContext(e.clientX, e.clientY, ev); }}
                  onClick={() => { if (!suppressClick.current) onEdit(ev); }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") { e.preventDefault(); onEdit(ev); }
                    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") { e.preventDefault(); onCopyEvent(ev); }
                    else if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
                      e.preventDefault();
                      const r = e.currentTarget.getBoundingClientRect();
                      onEventContext(r.left + r.width / 2, r.top + Math.min(r.height / 2, 40), ev);
                    }
                  }}
                >
                  {author && <i className={cn("cw-by", author.mine && "is-mine")} title={tr("calendar-month-grid.3", { name: author.name })} aria-hidden="true">{author.initial}</i>}
                  {short
                    ? <span className="cw-line"><em>{clockOf(start)}</em> {ev.repeat && ev.repeat !== "none" ? "↻ " : ""}{ev.title}</span>
                    : <><b>{ev.repeat && ev.repeat !== "none" ? "↻ " : ""}{ev.title}</b><span>{clockOf(start)}–{clockOf(end)}</span>{roomy && author && <span className="cw-author">{author.name}</span>}</>}
                  <i className="cw-resize" aria-hidden="true" onPointerDown={(e) => onResizeDown(e, ev, day, start, end)} onPointerMove={onResizeMove} onPointerUp={onResizeUp} onPointerCancel={() => { dragRef.current = null; setOp(null); }} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
