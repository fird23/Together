"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowLeft, Maximize, Minus, Plus } from "lucide-react";
import { BoardToolbar, type Tool } from "@/components/activity/board-toolbar";
import { ItemShape, Selection } from "@/components/activity/board-shapes";
import { useBoard } from "@/components/activity/use-board";
import { renameBoard, type BoardRow } from "@/services/boards";
import {
  DEFAULTS, MIN_SIZE, cleanData, fitView, itemBox, moveData, pickItem, thinPoints, toWorld, zoomAt,
  type BoardItem, type BoardKind, type ItemData, type View,
} from "@/utils/board";
import { tr } from "@/lib/i18n/tr";

type Gesture =
  | { type: "pan" }
  | { type: "move"; id: string; kind: BoardKind; start: { x: number; y: number }; orig: ItemData; moved: boolean; wasSelected: boolean }
  | { type: "resize"; id: string; start: { x: number; y: number }; orig: ItemData }
  | { type: "end"; id: string; which: "p1" | "p2" }
  | { type: "draw"; kind: BoardKind; anchor: { x: number; y: number } }
  | { type: "pinch"; dist: number; cx: number; cy: number; view: View };

const TEXT_KINDS: BoardKind[] = ["sticky", "text", "rect", "ellipse"];
const DOUBLE_TAP_MS = 350;

/** Холст на весь экран: рисование, стикеры, текст, фигуры и стрелки. Объекты видны партнёру сразу. */
export function BoardEditor({ board, coupleId, userId, onClose, onRenamed }: {
  board: BoardRow; coupleId: string; userId: string; onClose: () => void; onRenamed: (title: string) => void;
}) {
  const { items, error, add, patch, commit, remove, clearError } = useBoard(board.id, coupleId, userId);
  const [view, setView] = useState<View>({ tx: 0, ty: 0, k: 1 });
  const [tool, setTool] = useState<Tool>("select");
  // Цвет один на все инструменты и сам не меняется: его выбирает только человек
  const [color, setColor] = useState("sky");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BoardItem | null>(null);
  const [title, setTitle] = useState(board.title);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const lastTap = useRef<{ id: string; at: number } | null>(null);
  const fitted = useRef(false);
  const viewRef = useRef(view);
  const list = items ?? [];
  const selected = list.find((i) => i.id === selectedId) ?? null;

  useEffect(() => { viewRef.current = view; }, [view]);
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);

  const size = useCallback(() => { const r = svgRef.current?.getBoundingClientRect(); return { w: r?.width ?? 0, h: r?.height ?? 0 }; }, []);
  const fit = useCallback((all: BoardItem[]) => { const s = size(); setView(fitView(all.map(itemBox), s.w, s.h)); }, [size]);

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

  const removeSelected = useCallback(() => {
    if (!selectedId) return;
    remove([selectedId]); setSelectedId(null); setEditingId(null);
  }, [remove, selectedId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editingId) return;
      if (e.key === "Escape") { setSelectedId(null); setTool("select"); }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); removeSelected(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editingId, selectedId, removeSelected]);

  const at = (e: ReactPointerEvent) => { const r = svgRef.current!.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; };

  function onDown(e: ReactPointerEvent<SVGSVGElement>) {
    const { sx, sy } = at(e);
    pointers.current.set(e.pointerId, { x: sx, y: sy });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      // Второй палец: щипок для масштаба. Начатое рисование отменяем.
      const [a, b] = [...pointers.current.values()];
      gesture.current = { type: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, view: viewRef.current };
      setDraft(null);
      return;
    }
    if (pointers.current.size > 2) return;

    const v = viewRef.current;
    const w = toWorld(v, sx, sy);
    const handle = (e.target as SVGElement).dataset?.handle;
    if (handle && selected) {
      gesture.current = handle === "se" ? { type: "resize", id: selected.id, start: w, orig: selected.data } : { type: "end", id: selected.id, which: handle as "p1" | "p2" };
      return;
    }

    if (tool === "select") {
      const hit = pickItem(list, w.x, w.y, 10 / v.k);
      if (!hit) { setSelectedId(null); setEditingId(null); gesture.current = { type: "pan" }; return; }
      const now = Date.now();
      const again = lastTap.current?.id === hit.id && now - lastTap.current.at < DOUBLE_TAP_MS;
      lastTap.current = { id: hit.id, at: now };
      setSelectedId(hit.id);
      if (again && TEXT_KINDS.includes(hit.kind)) { setEditingId(hit.id); gesture.current = null; return; }
      gesture.current = { type: "move", id: hit.id, kind: hit.kind, start: w, orig: hit.data, moved: false, wasSelected: selectedId === hit.id };
      return;
    }

    if (tool === "sticky" || tool === "text") {
      const d = DEFAULTS[tool];
      const created = add(tool, { c: color, x: tool === "sticky" ? w.x - (d.w ?? 220) / 2 : w.x, y: tool === "sticky" ? w.y - (d.h ?? 200) / 2 : w.y - 20 });
      if (created) { setSelectedId(created.id); setEditingId(created.id); }
      setTool("select");
      return;
    }

    const base = cleanData(tool, { c: color });
    const data: ItemData = tool === "pen" ? { ...base, pts: [w.x, w.y] } : tool === "arrow" ? { ...base, x: w.x, y: w.y, x2: w.x, y2: w.y } : { ...base, x: w.x, y: w.y, w: 0, h: 0 };
    setDraft({ id: "draft", kind: tool, data, created_by: userId, created_at: "" });
    setSelectedId(null); setEditingId(null);
    gesture.current = { type: "draw", kind: tool, anchor: w };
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
    if (g.type === "move") {
      const dx = w.x - g.start.x, dy = w.y - g.start.y;
      if (!g.moved && Math.hypot(dx, dy) * v.k < 4) return;
      g.moved = true;
      patch(g.id, moveData(g.kind, g.orig, dx, dy));
      return;
    }
    if (g.type === "resize") { patch(g.id, { ...g.orig, w: Math.max(MIN_SIZE, Math.round(g.orig.w + w.x - g.start.x)), h: Math.max(MIN_SIZE, Math.round(g.orig.h + w.y - g.start.y)) }); return; }
    if (g.type === "end") {
      const item = list.find((i) => i.id === g.id);
      if (item) patch(g.id, g.which === "p1" ? { ...item.data, x: Math.round(w.x), y: Math.round(w.y) } : { ...item.data, x2: Math.round(w.x), y2: Math.round(w.y) });
      return;
    }
    if (g.type === "draw") {
      setDraft((d) => {
        if (!d) return d;
        if (g.kind === "pen") {
          const pts = d.data.pts;
          if (Math.hypot(w.x - pts[pts.length - 2], w.y - pts[pts.length - 1]) < 2 / v.k) return d;
          return { ...d, data: { ...d.data, pts: [...pts, w.x, w.y] } };
        }
        if (g.kind === "arrow") return { ...d, data: { ...d.data, x2: w.x, y2: w.y } };
        return { ...d, data: { ...d.data, x: Math.min(g.anchor.x, w.x), y: Math.min(g.anchor.y, w.y), w: Math.abs(w.x - g.anchor.x), h: Math.abs(w.y - g.anchor.y) } };
      });
    }
  }

  function onUp(e: ReactPointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") { if (pointers.current.size < 2) gesture.current = null; return; }
    gesture.current = null;
    if (g.type === "move") {
      if (g.moved) commit(g.id);
      else if (g.wasSelected && g.kind === "text") setEditingId(g.id);
      return;
    }
    if (g.type === "resize" || g.type === "end") { commit(g.id); return; }
    if (g.type === "draw" && draft) {
      const d = draft.data;
      let created: BoardItem | null = null;
      if (g.kind === "pen") created = add("pen", { ...d, pts: thinPoints(d.pts.length === 2 ? [...d.pts, ...d.pts] : d.pts, 2 / viewRef.current.k) });
      else if (g.kind === "arrow") { if (Math.hypot(d.x2 - d.x, d.y2 - d.y) * viewRef.current.k > 14) created = add("arrow", d); }
      else {
        const tiny = d.w < 12 && d.h < 12;
        created = add(g.kind, tiny ? { c: d.c, x: g.anchor.x - 100, y: g.anchor.y - 65 } : d);
      }
      setDraft(null);
      if (created && g.kind !== "pen") { setSelectedId(created.id); setTool("select"); }
    }
  }

  function onCancel(e: ReactPointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    gesture.current = null;
    setDraft(null);
  }

  function chooseTool(next: Tool) {
    setTool(next);
    setEditingId(null);
    if (next !== "select") setSelectedId(null);
  }

  function chooseColor(c: string) {
    setColor(c);
    if (selected) { patch(selected.id, { ...selected.data, c }); commit(selected.id); }
  }

  function duplicate() {
    if (!selected) return;
    const copy = add(selected.kind, moveData(selected.kind, selected.data, 28, 28));
    if (copy) setSelectedId(copy.id);
  }

  function zoomBy(factor: number) { const s = size(); setView((v) => zoomAt(v, s.w / 2, s.h / 2, factor)); }

  async function saveTitle() {
    const next = title.trim();
    if (!next) { setTitle(board.title); return; }
    if (next !== board.title && (await renameBoard(board.id, next))) onRenamed(next);
  }

  const shown = draft ? [...list, draft] : list;
  return (
    <div className="board-root" role="dialog" aria-modal="true" aria-label={board.title}>
      <header className="board-top">
        <button type="button" className="board-icon-btn" onClick={onClose} aria-label={tr("board.close")} title={tr("board.close")}><ArrowLeft size={20} /></button>
        <input className="board-title" value={title} maxLength={80} aria-label={tr("board.title.aria")} onChange={(e) => setTitle(e.target.value)} onBlur={() => void saveTitle()} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
        <div className="board-zoom">
          <button type="button" className="board-icon-btn" onClick={() => zoomBy(1 / 1.25)} aria-label={tr("board.zoomOut")} title={tr("board.zoomOut")}><Minus size={18} /></button>
          <span aria-hidden>{Math.round(view.k * 100)}%</span>
          <button type="button" className="board-icon-btn" onClick={() => zoomBy(1.25)} aria-label={tr("board.zoomIn")} title={tr("board.zoomIn")}><Plus size={18} /></button>
          <button type="button" className="board-icon-btn" onClick={() => fit(list)} aria-label={tr("board.fit")} title={tr("board.fit")}><Maximize size={18} /></button>
        </div>
      </header>

      {error && <p role="alert" className="board-error" onClick={clearError}>{error}</p>}
      {items !== null && list.length === 0 && !draft && <p className="board-hint">{tr("board.hint")}</p>}

      <svg ref={svgRef} className="board-svg" data-tool={tool} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}>
        <defs>
          <pattern id="board-dots" width={32} height={32} patternUnits="userSpaceOnUse" patternTransform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
            <circle cx={2} cy={2} r={1.6} fill="var(--c-sand-300)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#board-dots)" />
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
          {shown.map((item) => (
            <ItemShape key={item.id} item={item} editing={editingId === item.id}
              onText={(text) => patch(item.id, { ...item.data, text })}
              onDone={() => { commit(item.id); setEditingId(null); if (item.kind === "text" && item.data.text.trim() === "") { remove([item.id]); setSelectedId(null); } }} />
          ))}
          {selected && !editingId && <Selection item={selected} k={view.k} />}
        </g>
      </svg>

      <BoardToolbar tool={tool} color={selected ? selected.data.c : color} hasSelection={selected !== null} onTool={chooseTool} onColor={chooseColor} onDelete={removeSelected} onDuplicate={duplicate} />
    </div>
  );
}
