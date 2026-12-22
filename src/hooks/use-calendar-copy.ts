"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createEvent, deleteEvent, updateEvent } from "@/services/calendar";
import { copyForTarget, copyToSlot, pasteInput, type CopyTarget } from "@/utils/calendar-copy";
import type { CalendarEvent, EventColor } from "@/types";

import { tr } from "@/lib/i18n/tr";
type Options = {
  coupleId: string | undefined;
  userId: string | undefined;
  reload: () => Promise<void>;
  setError: (message: string) => void;
  /** Горячие клавиши работают, только пока не открыт диалог. */
  shortcutsEnabled: boolean;
  /** Куда вставлять по Ctrl+V, если мышь не над календарём. */
  fallbackDay: () => string;
};

/**
 * Копирование и вставка событий календаря: буфер, быстрые копии, копия перетаскиванием, смена цвета,
 * массовое удаление и горячие клавиши Ctrl+C / Ctrl+V (Cmd на Mac) для события под курсором.
 */
export function useCalendarCopy({ coupleId, userId, reload, setError, shortcutsEnabled, fallbackDay }: Options) {
  const [clipboard, setClipboard] = useState<CalendarEvent | null>(null);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<number | null>(null);
  const hoverEvent = useRef<CalendarEvent | null>(null);
  const hoverCell = useRef<{ day: string | null; minute: number | null }>({ day: null, minute: null });

  const say = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 4000);
  }, []);
  useEffect(() => () => { if (noticeTimer.current) window.clearTimeout(noticeTimer.current); }, []);

  const run = useCallback(async (task: () => Promise<unknown>, failure: string) => {
    setError("");
    try { await task(); await reload(); } catch (e) { setError(e instanceof Error && e.message ? e.message : failure); await reload().catch(() => {}); }
  }, [reload, setError]);

  const copyEvent = useCallback((ev: CalendarEvent) => {
    setClipboard(ev);
    say(tr("use-calendar-copy.1", { title: ev.title }));
  }, [say]);

  /** Ставит копию события в день (и час, если он задан). */
  const placeCopy = useCallback(async (ev: CalendarEvent, day: string, minute: number | null) => {
    if (!coupleId || !userId) return;
    await run(() => createEvent(coupleId, userId, pasteInput(ev, day, minute)), tr("use-calendar-copy.2"));
  }, [coupleId, userId, run]);

  const paste = useCallback((day: string, minute: number | null) => { if (clipboard) void placeCopy(clipboard, day, minute); }, [clipboard, placeCopy]);

  const copyTo = useCallback(async (ev: CalendarEvent, target: CopyTarget) => {
    if (!coupleId || !userId) return;
    await run(() => createEvent(coupleId, userId, copyForTarget(ev, target)), tr("use-calendar-copy.3"));
    say(tr("use-calendar-copy.4", { title: ev.title }));
  }, [coupleId, userId, run, say]);

  /** Копии нескольких событий сразу (завтра, через неделю или месяц). Повторы одной серии копируются один раз. */
  const copyMany = useCallback(async (events: CalendarEvent[], target: CopyTarget) => {
    if (!coupleId || !userId || !events.length) return;
    const unique = [...new Map(events.map((e) => [e.id, e])).values()];
    await run(async () => { for (const ev of unique) await createEvent(coupleId, userId, copyForTarget(ev, target)); }, tr("use-calendar-copy.3"));
    say(tr("calendar.pick.copied", { n: unique.length }));
  }, [coupleId, userId, run, say]);

  /** Копия блока недели на новое место (перетаскивание с Alt). */
  const copyToPlace = useCallback(async (ev: CalendarEvent, day: string, startMin: number, endMin: number) => {
    if (!coupleId || !userId) return;
    await run(() => createEvent(coupleId, userId, copyToSlot(ev, day, startMin, endMin)), tr("use-calendar-copy.3"));
  }, [coupleId, userId, run]);

  /** Меняет цвет: у повторяющегося события цвет получает вся серия. */
  const recolor = useCallback(async (ev: CalendarEvent, color: EventColor) => {
    if (ev.color === color) return;
    await run(() => updateEvent(ev.id, {
      title: ev.title, note: ev.note ?? "", color, repeat: ev.repeat ?? "none",
      start: ev.series_start ?? ev.start_day, end: ev.series_end ?? ev.end_day,
      ...(ev.start_time && ev.end_time ? { startTime: ev.start_time, endTime: ev.end_time } : {}),
    }), tr("use-calendar-copy.5"));
  }, [run]);

  /** Удаляет события по одному разу (повторы одной серии считаются одним событием). */
  const removeMany = useCallback(async (events: CalendarEvent[]) => {
    const ids = [...new Set(events.map((e) => e.id))];
    await run(async () => { for (const id of ids) await deleteEvent(id); }, tr("use-calendar-copy.6"));
  }, [run]);

  const setHoverEvent = useCallback((ev: CalendarEvent | null) => { hoverEvent.current = ev; }, []);
  const setHoverCell = useCallback((day: string | null, minute: number | null) => { hoverCell.current = { day, minute }; }, []);

  // Ctrl+C копирует событие под курсором, Ctrl+V вставляет в день (и время) под курсором
  const latest = useRef({ copyEvent, paste, fallbackDay, clipboard });
  useEffect(() => { latest.current = { copyEvent, paste, fallbackDay, clipboard }; });
  useEffect(() => {
    if (!shortcutsEnabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const key = e.key.toLowerCase();
      if (key === "c" && hoverEvent.current && !window.getSelection()?.toString()) {
        e.preventDefault();
        latest.current.copyEvent(hoverEvent.current);
      } else if (key === "v" && latest.current.clipboard) {
        e.preventDefault();
        const cell = hoverCell.current;
        latest.current.paste(cell.day ?? latest.current.fallbackDay(), cell.minute);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcutsEnabled]);

  return { clipboard, notice, copyEvent, paste, placeCopy, copyTo, copyMany, copyToPlace, recolor, removeMany, setHoverEvent, setHoverCell };
}
