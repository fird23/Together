"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLoad } from "@/hooks/use-load";
import { supabase } from "@/lib/supabase";
import { deleteItems, insertItem, listItems, rowToItem, updateItem } from "@/services/boards";
import { MAX_ITEMS, cleanData, type BoardItem, type BoardKind, type ItemData } from "@/utils/board";
import { tr } from "@/lib/i18n/tr";

/** Пока мы сами двигаем объект, эхо собственной записи из базы пропускается, иначе объект «дёргается» назад. */
const ECHO_MS = 1500;
const SEND_MS = 120;

/**
 * Объекты одного холста: загрузка, живые изменения партнёра и правки с этого устройства.
 * Правки сначала применяются на экране и тут же уходят в базу (при движении не чаще раза в 120 мс).
 */
export function useBoard(boardId: string, coupleId: string, userId: string) {
  const [items, setItemsState] = useState<BoardItem[] | null>(null);
  const [error, setError] = useState("");
  const ref = useRef<BoardItem[]>([]);
  const touched = useRef(new Map<string, number>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inserts = useRef(new Map<string, Promise<boolean>>());

  const setItems = useCallback((next: BoardItem[]) => { ref.current = next; setItemsState(next); }, []);
  const fail = useCallback(() => setError(tr("board.error.sync")), []);

  const reload = useCallback(async () => {
    const rows = await listItems(boardId);
    if (!rows) { setError(tr("board.error.load")); setItems(ref.current); return; }
    setError("");
    // Объекты, которые мы только что изменили и ещё не отправили, не перезаписываем
    const mine = new Map(ref.current.filter((i) => touched.current.has(i.id)).map((i) => [i.id, i]));
    setItems(rows.map((r) => mine.get(r.id) ?? r));
  }, [boardId, setItems]);

  useLoad(reload);
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const channel = client.channel(`board:${boardId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "board_items", filter: `board_id=eq.${boardId}` }, (payload) => {
        const now = Date.now();
        if (payload.eventType === "DELETE") {
          const id = (payload.old as { id?: string }).id;
          if (id) setItems(ref.current.filter((i) => i.id !== id));
          return;
        }
        const item = rowToItem(payload.new as Parameters<typeof rowToItem>[0]);
        if (!item) return;
        const known = ref.current.some((i) => i.id === item.id);
        if (!known) { setItems([...ref.current, item].sort((a, b) => a.created_at.localeCompare(b.created_at))); return; }
        if (now - (touched.current.get(item.id) ?? 0) < ECHO_MS) return;
        setItems(ref.current.map((i) => (i.id === item.id ? item : i)));
      })
      // После (пере)подключения догружаем то, что могли пропустить
      .subscribe((status) => { if (status === "SUBSCRIBED") void reload(); });
    const pending = timers.current;
    return () => { for (const t of pending.values()) clearTimeout(t); pending.clear(); void client.removeChannel(channel); };
  }, [boardId, reload, setItems]);

  const send = useCallback(async (id: string) => {
    timers.current.delete(id);
    const item = ref.current.find((i) => i.id === id);
    if (!item) return;
    await inserts.current.get(id);
    if (!(await updateItem(id, item.data))) fail();
  }, [fail]);

  /** Новый объект. Возвращает null, если на холсте уже слишком много объектов. */
  const add = useCallback((kind: BoardKind, raw: Partial<ItemData>): BoardItem | null => {
    if (ref.current.length >= MAX_ITEMS) { setError(tr("board.full")); return null; }
    const item: BoardItem = { id: crypto.randomUUID(), kind, data: cleanData(kind, raw), created_by: userId, created_at: new Date().toISOString() };
    touched.current.set(item.id, Date.now());
    setItems([...ref.current, item]);
    const done = insertItem(coupleId, boardId, item).then((ok) => { if (!ok) { fail(); setItems(ref.current.filter((i) => i.id !== item.id)); } inserts.current.delete(item.id); return ok; });
    inserts.current.set(item.id, done);
    return item;
  }, [boardId, coupleId, userId, fail, setItems]);

  /** Меняет данные объекта на экране и отправляет в базу с небольшой задержкой. */
  const patch = useCallback((id: string, data: ItemData) => {
    touched.current.set(id, Date.now());
    setItems(ref.current.map((i) => (i.id === id ? { ...i, data } : i)));
    if (!timers.current.has(id)) timers.current.set(id, setTimeout(() => void send(id), SEND_MS));
  }, [send, setItems]);

  /** Правка закончена: отправляем сразу. */
  const commit = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    touched.current.set(id, Date.now());
    void send(id);
  }, [send]);

  const remove = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const gone = new Set(ids);
    for (const id of ids) { const t = timers.current.get(id); if (t) clearTimeout(t); timers.current.delete(id); }
    setItems(ref.current.filter((i) => !gone.has(i.id)));
    void Promise.all(ids.map((id) => inserts.current.get(id))).then(() => deleteItems(ids)).then((ok) => { if (!ok) fail(); });
  }, [fail, setItems]);

  return { items, error, add, patch, commit, remove, clearError: () => setError("") };
}
