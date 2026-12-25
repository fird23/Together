"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowLeft, Keyboard, Maximize, Minus, Plus, Redo2, Undo2 } from "lucide-react";
import { BoardToolbar, type ContextAction, type Tool } from "@/components/activity/board-toolbar";
import { GroupSelection, ItemShape, Marquee, Selection, TargetHint } from "@/components/activity/board-shapes";
import { useBoard, type Snap } from "@/components/activity/use-board";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Modal } from "@/components/ui/modal";
import { renameBoard, type BoardRow } from "@/services/boards";
import {
  DEFAULTS, MIN_SIZE, TEXT_KINDS, boxFrom, childPosition, cleanData, fitView, isConnectable, itemBox, itemsInRect, itemsInsideFrame, moveData, pickItem, resizeTable, resolveArrows, stepFont, tableCellAt, thinPoints, toWorld, unionBox, zoomAt,
  type BoardItem, type BoardKind, type Box, type ItemData, type Point, type ShapeId, type View,
} from "@/utils/board";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";

type Gesture =
  | { type: "pan" }
  | { type: "marquee"; start: Point; base: string[] }
  | { type: "move"; ids: string[]; origs: Map<string, ItemData>; start: Point; moved: boolean; patched: Set<string>; before: Snap; hitId: string; hitKind: BoardKind; wasOnly: boolean }
  | { type: "resize"; id: string; start: Point; orig: ItemData; before: Snap }
  | { type: "end"; id: string; which: "p1" | "p2"; before: Snap }
  | { type: "draw"; kind: BoardKind; extra: Partial<ItemData>; square: boolean; anchor: Point; fromId: string }
  | { type: "pinch"; dist: number; cx: number; cy: number; view: View };

type Clip = { id: string; kind: BoardKind; data: ItemData };
const DOUBLE_TAP_MS = 350;
const HELP: [string, string][] = [
  ["V", "select"], ["RMB / Space", "hand"], ["M", "marquee"], ["P", "pen"], ["S", "sticky"], ["T", "text"], ["R", "rect"], ["O", "ellipse"], ["A", "arrow"], ["L", "line"], ["B", "table"], ["N", "mind"], ["F", "frame"], ["Tab", "child"], ["Ctrl + Enter", "sibling"],
  ["Shift + click", "addToSelection"], ["Ctrl + A", "selectAll"], ["Ctrl + C / X / V", "copy"], ["Ctrl + D", "duplicate"], ["Ctrl + Z", "undo"], ["Ctrl + Shift + Z", "redo"],
  ["Delete", "delete"], ["← ↑ → ↓", "nudge"], ["Enter", "edit"], ["+ / −", "zoom"], ["0", "fit"], ["1", "actual"], ["Esc", "escape"], ["?", "help"],
];
const TOOL_KEYS: Record<string, { tool: Tool; shape?: ShapeId }> = {
  KeyV: { tool: "select" }, KeyM: { tool: "marquee" }, KeyP: { tool: "pen" }, KeyS: { tool: "sticky" }, KeyT: { tool: "text" }, KeyR: { tool: "shape", shape: "rect" }, KeyO: { tool: "shape", shape: "ellipse" },
  KeyA: { tool: "arrow" }, KeyL: { tool: "line" }, KeyB: { tool: "table" }, KeyN: { tool: "mind" }, KeyF: { tool: "frame" },
};

/** Какой вид объекта рисует инструмент и какие данные у него особые. */
function drawSpec(tool: Tool, shape: ShapeId): { kind: BoardKind; extra: Partial<ItemData>; square: boolean } {
  if (tool === "frame") return { kind: "frame", extra: {}, square: false };
  if (tool === "line") return { kind: "arrow", extra: { hd: 0 }, square: false };
  if (tool === "arrow") return { kind: "arrow", extra: {}, square: false };
  if (tool === "pen") return { kind: "pen", extra: {}, square: false };
  if (shape === "rect") return { kind: "rect", extra: {}, square: false };
  if (shape === "ellipse") return { kind: "ellipse", extra: {}, square: false };
  if (shape === "circle") return { kind: "ellipse", extra: {}, square: true };
  return { kind: "shape", extra: { sh: shape }, square: false };
}

/** Холст на весь экран: рисование, стикеры, текст, фигуры, стрелки между блоками, выделение, горячие клавиши и отмена. Объекты видны партнёру сразу. */
export function BoardEditor({ board, coupleId, userId, onClose, onRenamed }: {
  board: BoardRow; coupleId: string; userId: string; onClose: () => void; onRenamed: (title: string) => void;
}) {
  const { items, error, add, patch, commit, remove, begin, end, undo, redo, canUndo, canRedo, clearError } = useBoard(board.id, coupleId, userId);
  const [view, setView] = useState<View>({ tx: 0, ty: 0, k: 1 });
  const [tool, setTool] = useState<Tool>("select");
  const [shape, setShape] = useState<ShapeId>("rect");
  const [editingCell, setEditingCell] = useState<number | undefined>(undefined);
  const [color, setColor] = useState("sky");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BoardItem | null>(null);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [space, setSpace] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [title, setTitle] = useState(board.title);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const lastTap = useRef<{ id: string; at: number } | null>(null);
  const switchingCell = useRef(false);
  const editBefore = useRef<Snap | null>(null);
  const clipboard = useRef<Clip[]>([]);
  const pasteCount = useRef(0);
  const spaceDown = useRef(false);
  const fitted = useRef(false);
  const viewRef = useRef(view);

  const list = useMemo(() => items ?? [], [items]);
  const resolved = useMemo(() => resolveArrows(list), [list]);
  const byId = useMemo(() => new Map(resolved.map((i) => [i.id, i])), [resolved]);
  const selection = useMemo(() => selectedIds.map((id) => byId.get(id)).filter((i): i is BoardItem => Boolean(i)), [selectedIds, byId]);
  const activeIds = useMemo(() => selection.map((i) => i.id), [selection]);
  const single = selection.length === 1 ? selection[0] : null;
  // Секции рисуются первыми, чтобы лежать под всем остальным
  const shown = useMemo(() => { const all = draft ? resolveArrows([...list, draft]) : resolved; return [...all.filter((i) => i.kind === "frame"), ...all.filter((i) => i.kind !== "frame")]; }, [draft, list, resolved]);

  useEffect(() => { viewRef.current = view; }, [view]);
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);

  const size = useCallback(() => { const r = svgRef.current?.getBoundingClientRect(); return { w: r?.width ?? 0, h: r?.height ?? 0 }; }, []);
  const fit = useCallback((all: BoardItem[]) => { const s = size(); setView(fitView(resolveArrows(all).map(itemBox), s.w, s.h)); }, [size]);

  // Первый раз открываем холст так, чтобы всё было видно
  useEffect(() => {
    if (items === null || fitted.current) return;
    fitted.current = true;
    const frame = requestAnimationFrame(() => fit(items));
    return () => cancelAnimationFrame(frame);
  }, [items, fit]);

  // Колесо мыши и щипок на тачпаде приближают холст к курсору
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setView((v) => zoomAt(v, e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const zoomBy = useCallback((factor: number) => { const s = size(); setView((v) => zoomAt(v, s.w / 2, s.h / 2, factor)); }, [size]);

  // ----- действия над выбранным: каждое одной записью попадает в историю (отмена и повтор) -----
  // Поле ввода открываем после того, как браузер закончит обработку нажатия мыши: иначе он сам уводит фокус на холст и поле тут же закрывается
  const startEdit = useCallback((id: string, cell?: number) => {
    editBefore.current = begin([id]);
    window.setTimeout(() => { setEditingCell(cell); setEditingId(id); }, 0);
  }, [begin]);

  const deleteIds = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const gone = new Set(ids);
    // Стрелки, которые вели к удаляемым объектам, остаются со свободными концами там, где были
    const attached = list.filter((i) => i.kind === "arrow" && !gone.has(i.id) && (gone.has(i.data.a) || gone.has(i.data.b)));
    const before = begin([...ids, ...attached.map((i) => i.id)]);
    for (const arrow of attached) {
      const r = byId.get(arrow.id)?.data ?? arrow.data;
      patch(arrow.id, { ...r, a: gone.has(arrow.data.a) ? "" : arrow.data.a, b: gone.has(arrow.data.b) ? "" : arrow.data.b });
      commit(arrow.id);
    }
    remove(ids);
    end(before);
  }, [begin, byId, commit, end, list, patch, remove]);

  const deleteSelection = useCallback(() => { deleteIds(activeIds); setSelectedIds([]); setEditingId(null); }, [activeIds, deleteIds]);

  const finishEdit = useCallback((item: BoardItem) => {
    commit(item.id);
    // Tab в таблице переводит фокус в другую ячейку: правка продолжается
    if (switchingCell.current) { switchingCell.current = false; return; }
    if (editBefore.current) end(editBefore.current);
    editBefore.current = null;
    setEditingId(null);
    setEditingCell(undefined);
    // Пустая надпись без фигуры не нужна
    if (item.kind === "text" && item.data.text.trim() === "") { deleteIds([item.id]); setSelectedIds([]); }
  }, [commit, deleteIds, end]);

  const copySelection = useCallback(() => {
    clipboard.current = selection.map((i) => ({ id: i.id, kind: i.kind, data: i.data }));
    pasteCount.current = 0;
  }, [selection]);

  const paste = useCallback(() => {
    const clip = clipboard.current;
    if (clip.length === 0) return;
    pasteCount.current += 1;
    const offset = 28 * pasteCount.current;
    const before = begin([]);
    const map = new Map<string, string>();
    const created: string[] = [];
    // Сначала блоки, потом стрелки: стрелка между скопированными блоками прикрепляется к их копиям
    for (const c of clip) if (c.kind !== "arrow") { const n = add(c.kind, moveData(c.kind, c.data, offset, offset)); if (n) { map.set(c.id, n.id); created.push(n.id); } }
    for (const c of clip) if (c.kind === "arrow") { const n = add("arrow", { ...moveData("arrow", c.data, offset, offset), a: map.get(c.data.a) ?? "", b: map.get(c.data.b) ?? "" }); if (n) created.push(n.id); }
    setSelectedIds(created);
    end(before, created);
  }, [add, begin, end]);

  const duplicate = useCallback(() => { if (selection.length === 0) return; copySelection(); paste(); }, [copySelection, paste, selection.length]);

  const recolor = useCallback((c: string) => {
    setColor(c);
    if (selection.length === 0) return;
    const before = begin(activeIds);
    for (const i of selection) { patch(i.id, { ...i.data, c }); commit(i.id); }
    end(before);
  }, [activeIds, begin, commit, end, patch, selection]);

  const changeFont = useCallback((dir: 1 | -1) => {
    const targets = selection.filter((i) => TEXT_KINDS.includes(i.kind) || i.kind === "table");
    if (targets.length === 0) return;
    const before = begin(targets.map((i) => i.id));
    for (const i of targets) { patch(i.id, { ...i.data, fs: stepFont(i.data.fs, dir) }); commit(i.id); }
    end(before);
  }, [begin, commit, end, patch, selection]);

  const nudge = useCallback((dx: number, dy: number) => {
    if (selection.length === 0) return;
    const moveSet = new Set(activeIds);
    const before = begin(activeIds);
    for (const i of selection) {
      if (i.kind === "arrow" && (i.data.a || i.data.b) && (!i.data.a || moveSet.has(i.data.a)) && (!i.data.b || moveSet.has(i.data.b))) continue;
      patch(i.id, i.kind === "arrow" ? { ...moveData("arrow", i.data, dx, dy), a: "", b: "" } : moveData(i.kind, i.data, dx, dy));
      commit(i.id);
    }
    end(before);
  }, [activeIds, begin, commit, end, patch, selection]);

  const chooseTool = useCallback((next: Tool) => {
    setTool(next);
    if (editingId) setEditingId(null);
    if (next !== "select" && next !== "marquee") setSelectedIds([]);
  }, [editingId]);

  const addChild = useCallback((parent: BoardItem) => {
    // Ветка справа от блока и линия к ней: так растёт ментальная карта
    const siblings = list.filter((i) => i.kind === "arrow" && i.data.a === parent.id).length;
    const pos = childPosition(itemBox(parent), siblings);
    const kind: BoardKind = parent.kind === "text" ? "shape" : parent.kind;
    const before = begin([]);
    const child = add(kind, { c: parent.data.c, sh: parent.kind === "shape" ? parent.data.sh : "round", w: Math.max(140, parent.data.w), h: Math.max(56, Math.min(parent.data.h, 120)), fs: parent.data.fs, x: pos.x, y: pos.y });
    if (!child) return;
    const link = add("arrow", { c: "ink", sw: 3, hd: 0, a: parent.id, b: child.id, x: parent.data.x, y: parent.data.y, x2: pos.x, y2: pos.y });
    end(before, [child.id, ...(link ? [link.id] : [])]);
    setSelectedIds([child.id]);
    startEdit(child.id);
  }, [add, begin, end, list, startEdit]);

  const addSibling = useCallback((item: BoardItem) => {
    const link = list.find((i) => i.kind === "arrow" && i.data.b === item.id && i.data.a);
    const parent = link ? byId.get(link.data.a) : undefined;
    if (parent) addChild(parent);
  }, [addChild, byId, list]);

  const changeTable = useCallback((axis: "row" | "col", delta: 1 | -1) => {
    if (!single || single.kind !== "table") return;
    const next = resizeTable(single.data, axis, delta);
    if (next === single.data) return;
    const before = begin([single.id]);
    patch(single.id, next); commit(single.id); end(before);
  }, [begin, commit, end, patch, single]);

  const cycleHeads = useCallback(() => {
    if (!single || single.kind !== "arrow") return;
    const before = begin([single.id]);
    patch(single.id, { ...single.data, hd: (single.data.hd + 1) % 3 }); commit(single.id); end(before);
  }, [begin, commit, end, patch, single]);

  // Кнопки, которые зависят от выбранного объекта
  const context = useMemo<ContextAction[]>(() => {
    if (!single) return [];
    if (single.kind === "table") return [
      { id: "r+", label: tr("board.ctx.addRow"), onClick: () => changeTable("row", 1) }, { id: "c+", label: tr("board.ctx.addCol"), onClick: () => changeTable("col", 1) },
      { id: "r-", label: tr("board.ctx.delRow"), onClick: () => changeTable("row", -1), disabled: single.data.rows <= 1 }, { id: "c-", label: tr("board.ctx.delCol"), onClick: () => changeTable("col", -1), disabled: single.data.cols <= 1 },
    ];
    if (single.kind === "arrow") return [{ id: "heads", label: `${tr("board.ctx.heads")}: ${tr(`board.heads.${single.data.hd}` as MessageKey)}`, onClick: cycleHeads }];
    if (isConnectable(single.kind)) return [{ id: "child", label: `${tr("board.ctx.child")} (Tab)`, onClick: () => addChild(single) }];
    return [];
  }, [addChild, changeTable, cycleHeads, single]);

  // ----- горячие клавиши (по коду клавиши, поэтому работают и с русской раскладкой) -----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el.isContentEditable)) return;
      if (editingId || helpOpen) return;
      // Пробел и Enter на сфокусированной кнопке нажимают её, а не двигают холст
      if ((el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement) && (e.code === "Space" || e.key === "Enter")) return;
      if (e.code === "Space") { e.preventDefault(); if (!spaceDown.current) { spaceDown.current = true; setSpace(true); } return; }
      const mod = e.ctrlKey || e.metaKey;
      if (mod) {
        if (e.code === "KeyA") { e.preventDefault(); setSelectedIds(list.map((i) => i.id)); }
        else if (e.code === "KeyC") { e.preventDefault(); copySelection(); }
        else if (e.code === "KeyX") { e.preventDefault(); copySelection(); deleteSelection(); }
        else if (e.code === "KeyV") { e.preventDefault(); paste(); }
        else if (e.code === "KeyD") { e.preventDefault(); duplicate(); }
        else if (e.code === "KeyZ") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
        else if (e.code === "KeyY") { e.preventDefault(); redo(); }
        else if (e.key === "Enter" && single) { e.preventDefault(); addSibling(single); }
        return;
      }
      if (e.key.startsWith("Arrow")) {
        if (selection.length === 0) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        nudge(e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0, e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0);
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") { if (selection.length > 0) { e.preventDefault(); deleteSelection(); } return; }
      if (e.key === "Tab") { if (single && isConnectable(single.kind) && !(el instanceof HTMLButtonElement)) { e.preventDefault(); addChild(single); } return; }
      if (e.key === "Enter") { if (single && TEXT_KINDS.includes(single.kind)) { e.preventDefault(); startEdit(single.id); } return; }
      if (e.key === "Escape") { setSelectedIds([]); setTool("select"); return; }
      if (e.key === "?" || (e.code === "Slash" && e.shiftKey)) { setHelpOpen(true); return; }
      if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") { zoomBy(1.25); return; }
      if (e.key === "-" || e.code === "NumpadSubtract") { zoomBy(1 / 1.25); return; }
      if (e.code === "Digit0" || e.code === "Numpad0") { fit(list); return; }
      if (e.code === "Digit1" || e.code === "Numpad1") { const s = size(); setView((v) => zoomAt(v, s.w / 2, s.h / 2, 1 / v.k)); return; }
      const next = TOOL_KEYS[e.code];
      if (next && !e.shiftKey) { if (next.shape) setShape(next.shape); chooseTool(next.tool); }
    };
    const onKeyUp = (e: KeyboardEvent) => { if (e.code === "Space") { spaceDown.current = false; setSpace(false); } };
    const onBlur = () => { spaceDown.current = false; setSpace(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("blur", onBlur); };
  }, [addChild, addSibling, chooseTool, copySelection, deleteSelection, duplicate, editingId, fit, helpOpen, list, nudge, paste, redo, selection.length, single, size, startEdit, undo, zoomBy]);

  // ----- жесты указателя -----
  const at = (e: ReactPointerEvent) => { const r = svgRef.current!.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; };
  const connectable = (w: Point, exclude: string | undefined, k: number) => pickItem(resolved.filter((i) => isConnectable(i.kind) && i.id !== exclude), w.x, w.y, 8 / k);

  function onDown(e: ReactPointerEvent<SVGSVGElement>) {
    const { sx, sy } = at(e);
    pointers.current.set(e.pointerId, { x: sx, y: sy });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      // Второй палец: щипок для масштаба. Начатое рисование отменяем.
      const [a, b] = [...pointers.current.values()];
      gesture.current = { type: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, view: viewRef.current };
      setDraft(null); setMarquee(null);
      return;
    }
    if (pointers.current.size > 2) return;

    const v = viewRef.current;
    const w = toWorld(v, sx, sy);
    // Холст двигают правой или средней кнопкой мыши, пробелом или пальцем по пустому месту
    if (spaceDown.current || e.button === 1 || e.button === 2) { e.preventDefault(); gesture.current = { type: "pan" }; return; }

    const handle = (e.target as SVGElement).dataset?.handle;
    if (handle && single) {
      gesture.current = handle === "se" ? { type: "resize", id: single.id, start: w, orig: single.data, before: begin([single.id]) } : { type: "end", id: single.id, which: handle as "p1" | "p2", before: begin([single.id]) };
      return;
    }

    if (tool === "select" || tool === "marquee") {
      const additive = e.shiftKey || e.ctrlKey || e.metaKey;
      const hit = tool === "select" ? pickItem(resolved, w.x, w.y, 10 / v.k) : null;
      if (!hit) {
        if (editingId) setEditingId(null);
        // Мышью пустое место тянет рамку выделения, пальцем двигает холст (рамка пальцем есть отдельным инструментом)
        if (tool === "select" && e.pointerType !== "mouse") { if (!additive) setSelectedIds([]); gesture.current = { type: "pan" }; return; }
        if (!additive) setSelectedIds([]);
        gesture.current = { type: "marquee", start: w, base: additive ? activeIds : [] };
        return;
      }
      if (additive) { setSelectedIds((old) => (old.includes(hit.id) ? old.filter((x) => x !== hit.id) : [...old, hit.id])); return; }
      const now = Date.now();
      const again = lastTap.current?.id === hit.id && now - lastTap.current.at < DOUBLE_TAP_MS;
      lastTap.current = { id: hit.id, at: now };
      if (again && (TEXT_KINDS.includes(hit.kind) || hit.kind === "table")) {
        setSelectedIds([hit.id]);
        startEdit(hit.id, hit.kind === "table" ? Math.max(0, tableCellAt(hit.data, w.x, w.y)) : undefined);
        gesture.current = null;
        return;
      }
      const inSelection = activeIds.includes(hit.id);
      // С секцией едет всё, что лежит внутри неё
      const ids = inSelection ? activeIds : hit.kind === "frame" ? [hit.id, ...itemsInsideFrame(hit, resolved)] : [hit.id];
      if (!inSelection) setSelectedIds([hit.id]);
      gesture.current = {
        type: "move", ids, origs: new Map(ids.map((id) => [id, byId.get(id)!.data])), start: w, moved: false, patched: new Set(),
        before: begin(ids), hitId: hit.id, hitKind: hit.kind, wasOnly: inSelection && activeIds.length === 1,
      };
      return;
    }

    if (tool === "sticky" || tool === "text") {
      const d = DEFAULTS[tool];
      const before = begin([]);
      const created = add(tool, { c: color, x: tool === "sticky" ? w.x - (d.w ?? 220) / 2 : w.x, y: tool === "sticky" ? w.y - (d.h ?? 200) / 2 : w.y - 20 });
      if (created) { end(before, [created.id]); setSelectedIds([created.id]); startEdit(created.id); }
      setTool("select");
      return;
    }

    if (tool === "table") {
      const before = begin([]);
      const created = add("table", { c: color, x: w.x - 210, y: w.y - 75 });
      if (created) { end(before, [created.id]); setSelectedIds([created.id]); }
      setTool("select");
      return;
    }
    if (tool === "mind") {
      const before = begin([]);
      const created = add("shape", { sh: "round", c: color === "sky" ? "pink" : color, w: 220, h: 84, fs: 28, x: w.x - 110, y: w.y - 42 });
      if (created) { end(before, [created.id]); setSelectedIds([created.id]); startEdit(created.id); }
      setTool("select");
      return;
    }

    const spec = drawSpec(tool, shape);
    const base = cleanData(spec.kind, { c: color, ...spec.extra });
    let fromId = "";
    let data: ItemData;
    if (spec.kind === "pen") data = { ...base, pts: [w.x, w.y] };
    else if (spec.kind === "arrow") { fromId = connectable(w, undefined, v.k)?.id ?? ""; data = { ...base, x: w.x, y: w.y, x2: w.x, y2: w.y, a: fromId }; }
    else data = { ...base, x: w.x, y: w.y, w: 0, h: 0 };
    setDraft({ id: "draft", kind: spec.kind, data, created_by: userId, created_at: "" });
    setSelectedIds([]); setEditingId(null);
    gesture.current = { type: "draw", kind: spec.kind, extra: spec.extra, square: spec.square, anchor: w, fromId };
  }

  function onMove(e: ReactPointerEvent<SVGSVGElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const { sx, sy } = at(e);
    pointers.current.set(e.pointerId, { x: sx, y: sy });
    const g = gesture.current;
    if (!g) return;
    const v = viewRef.current;
    const w = toWorld(v, sx, sy);

    if (g.type === "pinch") {
      if (pointers.current.size < 2) return;
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const zoomed = zoomAt(g.view, g.cx, g.cy, dist / g.dist);
      setView({ ...zoomed, tx: zoomed.tx + (cx - g.cx), ty: zoomed.ty + (cy - g.cy) });
      return;
    }
    if (pointers.current.size > 1) return;
    if (g.type === "pan") { setView((old) => ({ ...old, tx: old.tx + sx - prev.x, ty: old.ty + sy - prev.y })); return; }

    if (g.type === "marquee") {
      const box = boxFrom(g.start, w);
      setMarquee(box);
      setSelectedIds([...new Set([...g.base, ...itemsInRect(resolved, box)])]);
      return;
    }
    if (g.type === "move") {
      const dx = w.x - g.start.x, dy = w.y - g.start.y;
      if (!g.moved && Math.hypot(dx, dy) * v.k < 4) return;
      g.moved = true;
      const moving = new Set(g.ids);
      for (const id of g.ids) {
        const o = g.origs.get(id), kind = byId.get(id)?.kind;
        if (!o || !kind) continue;
        if (kind === "arrow") {
          // Стрелка между двигающимися блоками едет сама. Иначе она отцепляется и двигается как есть.
          const derived = (o.a || o.b) && (!o.a || moving.has(o.a)) && (!o.b || moving.has(o.b));
          if (derived) continue;
          patch(id, { ...moveData("arrow", o, dx, dy), a: "", b: "" });
        } else patch(id, moveData(kind, o, dx, dy));
        g.patched.add(id);
      }
      return;
    }
    if (g.type === "resize") { patch(g.id, { ...g.orig, w: Math.max(MIN_SIZE, Math.round(g.orig.w + w.x - g.start.x)), h: Math.max(MIN_SIZE, Math.round(g.orig.h + w.y - g.start.y)) }); return; }
    if (g.type === "end") {
      const cur = byId.get(g.id)?.data;
      if (!cur) return;
      const otherId = g.which === "p1" ? cur.b : cur.a;
      const hit = connectable(w, g.id, v.k);
      const target = hit && hit.id !== otherId ? hit : null;
      setHoverId(target?.id ?? null);
      patch(g.id, g.which === "p1" ? { ...cur, x: Math.round(w.x), y: Math.round(w.y), a: target?.id ?? "" } : { ...cur, x2: Math.round(w.x), y2: Math.round(w.y), b: target?.id ?? "" });
      return;
    }
    if (g.type === "draw") {
      const hit = g.kind === "arrow" ? connectable(w, g.fromId || undefined, v.k) : null;
      setHoverId(hit?.id ?? null);
      setDraft((d) => {
        if (!d) return d;
        if (g.kind === "pen") {
          const pts = d.data.pts;
          if (Math.hypot(w.x - pts[pts.length - 2], w.y - pts[pts.length - 1]) < 2 / v.k) return d;
          return { ...d, data: { ...d.data, pts: [...pts, w.x, w.y] } };
        }
        if (g.kind === "arrow") return { ...d, data: { ...d.data, x2: w.x, y2: w.y, b: hit?.id ?? "" } };
        const dw = Math.abs(w.x - g.anchor.x), dh = Math.abs(w.y - g.anchor.y);
        const sideW = g.square ? Math.max(dw, dh) : dw, sideH = g.square ? Math.max(dw, dh) : dh;
        return { ...d, data: { ...d.data, x: w.x < g.anchor.x ? g.anchor.x - sideW : g.anchor.x, y: w.y < g.anchor.y ? g.anchor.y - sideH : g.anchor.y, w: sideW, h: sideH } };
      });
    }
  }

  function onUp(e: ReactPointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") { if (pointers.current.size < 2) gesture.current = null; return; }
    gesture.current = null;
    if (g.type === "marquee") { setMarquee(null); return; }
    if (g.type === "move") {
      if (g.moved) { for (const id of g.patched) commit(id); end(g.before); }
      else if (g.wasOnly && g.hitKind === "text") startEdit(g.hitId);
      return;
    }
    if (g.type === "resize" || g.type === "end") { commit(g.id); end(g.before); setHoverId(null); return; }
    if (g.type === "draw" && draft) {
      const d = draft.data;
      const before = begin([]);
      let created: BoardItem | null = null;
      if (g.kind === "pen") created = add("pen", { ...d, pts: thinPoints(d.pts.length === 2 ? [...d.pts, ...d.pts] : d.pts, 2 / viewRef.current.k) });
      else if (g.kind === "arrow") {
        const b = d.b === d.a ? "" : d.b;
        const long = Math.hypot(d.x2 - d.x, d.y2 - d.y) * viewRef.current.k > 14;
        if (long || (d.a && b)) created = add("arrow", { ...d, b });
      } else {
        const tiny = d.w < 12 && d.h < 12;
        const size = DEFAULTS[g.kind];
        created = add(g.kind, tiny ? { ...g.extra, c: d.c, x: g.anchor.x - (size.w ?? 200) / 2, y: g.anchor.y - (size.h ?? 130) / 2, ...(g.square ? { w: 140, h: 140, x: g.anchor.x - 70, y: g.anchor.y - 70 } : {}) } : d);
      }
      setDraft(null); setHoverId(null);
      if (created) end(before, [created.id]);
      if (created && g.kind !== "pen") { setSelectedIds([created.id]); setTool("select"); }
    }
  }

  function onCancel(e: ReactPointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    gesture.current = null;
    setDraft(null); setMarquee(null); setHoverId(null);
  }

  async function saveTitle() {
    const next = title.trim();
    if (!next) { setTitle(board.title); return; }
    if (next !== board.title && (await renameBoard(board.id, next))) onRenamed(next);
  }

  const groupBox = selection.length > 1 ? unionBox(selection.map(itemBox)) : null;
  const hover = hoverId ? byId.get(hoverId) : undefined;
  return (
    <div className="board-root" role="dialog" aria-modal="true" aria-label={board.title}>
      <header className="board-top">
        <button type="button" className="board-icon-btn" onClick={onClose} aria-label={tr("board.close")} title={tr("board.close")}><ArrowLeft size={20} /></button>
        <input className="board-title" value={title} maxLength={80} aria-label={tr("board.title.aria")} onChange={(e) => setTitle(e.target.value)} onBlur={() => void saveTitle()} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
        <div className="board-zoom">
          <button type="button" className="board-icon-btn" disabled={!canUndo} onClick={undo} aria-label={tr("board.action.undo")} title={`${tr("board.action.undo")} (Ctrl+Z)`}><Undo2 size={18} /></button>
          <button type="button" className="board-icon-btn" disabled={!canRedo} onClick={redo} aria-label={tr("board.action.redo")} title={`${tr("board.action.redo")} (Ctrl+Shift+Z)`}><Redo2 size={18} /></button>
          <span className="board-theme"><ThemeToggle /></span>
          <button type="button" className="board-icon-btn board-help-btn" onClick={() => setHelpOpen(true)} aria-label={tr("board.help")} title={`${tr("board.help")} (?)`}><Keyboard size={18} /></button>
          <button type="button" className="board-icon-btn board-zoom-btn" onClick={() => zoomBy(1 / 1.25)} aria-label={tr("board.zoomOut")} title={tr("board.zoomOut")}><Minus size={18} /></button>
          <span className="board-zoom-pct" aria-hidden>{Math.round(view.k * 100)}%</span>
          <button type="button" className="board-icon-btn board-zoom-btn" onClick={() => zoomBy(1.25)} aria-label={tr("board.zoomIn")} title={tr("board.zoomIn")}><Plus size={18} /></button>
          <button type="button" className="board-icon-btn" onClick={() => fit(list)} aria-label={tr("board.fit")} title={`${tr("board.fit")} (0)`}><Maximize size={18} /></button>
        </div>
      </header>

      {error && <p role="alert" className="board-error" onClick={clearError}>{error}</p>}
      {items !== null && list.length === 0 && !draft && <p className="board-hint">{tr("board.hint")}</p>}

      <svg ref={svgRef} className="board-svg" data-tool={tool} data-space={space} onContextMenu={(e) => e.preventDefault()} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}>
        <defs>
          <pattern id="board-dots" width={32} height={32} patternUnits="userSpaceOnUse" patternTransform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
            <circle cx={2} cy={2} r={1.6} style={{ fill: "var(--c-sand-300)" }} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#board-dots)" />
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
          {shown.map((item) => (
            <ItemShape key={item.id} item={item} editing={editingId === item.id} cell={editingId === item.id ? editingCell : undefined}
              onText={(text) => {
                const raw = list.find((i) => i.id === item.id);
                if (!raw) return;
                if (raw.kind === "table" && editingCell !== undefined) { const cells = [...raw.data.cells]; cells[editingCell] = text; patch(item.id, { ...raw.data, cells }); }
                else patch(item.id, { ...raw.data, text });
              }}
              onTab={item.kind === "table" ? (back) => { switchingCell.current = true; const n = item.data.cells.length; setEditingCell((c) => (((c ?? 0) + (back ? -1 : 1)) % n + n) % n); } : undefined}
              onDone={() => finishEdit(item)} />
          ))}
          {hover && <TargetHint item={hover} k={view.k} />}
          {single && !editingId && <Selection item={single} k={view.k} />}
          {groupBox && <GroupSelection box={groupBox} k={view.k} />}
          {marquee && <Marquee box={marquee} k={view.k} />}
        </g>
      </svg>

      <BoardToolbar tool={tool} shape={shape} context={context} color={selection.length > 0 ? selection[0].data.c : color} count={selection.length} hasText={selection.some((i) => TEXT_KINDS.includes(i.kind) || i.kind === "table")}
        onTool={chooseTool} onShape={(s) => { setShape(s); chooseTool("shape"); }} onColor={recolor} onFont={changeFont} onDelete={deleteSelection} onDuplicate={duplicate} />

      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title={tr("board.help.title")}>
        <dl className="board-help">
          {HELP.map(([keys, id]) => (
            <div key={id}><dt>{keys.split(" / ").map((k) => <kbd key={k}>{k}</kbd>)}</dt><dd>{tr(`board.help.${id}` as MessageKey)}</dd></div>
          ))}
        </dl>
      </Modal>
    </div>
  );
}
