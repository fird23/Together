"use client";

import type { CSSProperties } from "react";
import { FRAME_TITLE, colorOf, itemBox, shapeGeometry, textOn, type Box, type BoardItem } from "@/utils/board";
import { tr } from "@/lib/i18n/tr";

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const ACCENT = "var(--c-accent-600)";
const BOXED = ["sticky", "text", "rect", "ellipse", "shape", "table", "frame"];

/** Подпись внутри объекта. Во время правки это поле ввода (Tab переходит к следующей ячейке таблицы), иначе обычный текст. */
function Label({ value, editing, placeholder, style, onText, onDone, onTab }: {
  value: string; editing: boolean; placeholder: string; style: CSSProperties; onText: (text: string) => void; onDone: () => void; onTab?: (back: boolean) => void;
}) {
  if (editing) {
    return (
      <textarea autoFocus value={value} maxLength={500} placeholder={placeholder} className="board-edit" style={style}
        onChange={(e) => onText(e.target.value)} onBlur={onDone}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.blur();
          if (e.key === "Tab" && onTab) { e.preventDefault(); onTab(e.shiftKey); }
        }}
        onPointerDown={(e) => e.stopPropagation()} onFocus={(e) => e.currentTarget.setSelectionRange(value.length, value.length)} />
    );
  }
  return <div style={{ ...style, whiteSpace: "pre-wrap", overflowWrap: "anywhere", overflow: "hidden", pointerEvents: "none" }}>{value}</div>;
}

export function ItemShape({ item, editing, cell, onText, onDone, onTab }: {
  item: BoardItem; editing: boolean; /** Таблица: номер ячейки, которую правят. */ cell?: number;
  onText: (text: string) => void; onDone: () => void; onTab?: (back: boolean) => void;
}) {
  const d = item.data;
  const color = colorOf(d.c);
  const centered: CSSProperties = { width: "100%", height: "100%", boxSizing: "border-box", padding: 14, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: FONT, fontSize: d.fs, fontWeight: 600, color: textOn(d.c) };
  switch (item.kind) {
    case "sticky":
      return (
        <g>
          <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={8} style={{ fill: color.soft, filter: "drop-shadow(0 3px 6px rgba(0,0,0,.2))" }} />
          <foreignObject x={d.x} y={d.y} width={d.w} height={d.h}>
            <Label value={d.text} editing={editing} placeholder={tr("board.sticky.ph")} onText={onText} onDone={onDone}
              style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: 14, fontFamily: FONT, fontSize: d.fs, lineHeight: 1.3, color: textOn(d.c) }} />
          </foreignObject>
        </g>
      );
    case "text":
      return (
        <foreignObject x={d.x} y={d.y} width={d.w} height={d.h}>
          <Label value={d.text} editing={editing} placeholder={tr("board.text.ph")} onText={onText} onDone={onDone}
            style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: 4, fontFamily: FONT, fontSize: d.fs, fontWeight: 600, lineHeight: 1.25, color: color.ink }} />
        </foreignObject>
      );
    case "rect":
    case "ellipse":
    case "shape": {
      const sh = item.kind === "shape" ? d.sh : item.kind === "rect" ? "rect" : "ellipse";
      const geo = shapeGeometry(sh, { x: d.x, y: d.y, w: d.w, h: d.h });
      const style: CSSProperties = { fill: color.soft, stroke: color.ink, strokeWidth: 3, strokeLinejoin: "round" };
      return (
        <g>
          {geo.kind === "rect" && <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={geo.rx} style={style} />}
          {geo.kind === "ellipse" && <ellipse cx={d.x + d.w / 2} cy={d.y + d.h / 2} rx={d.w / 2} ry={d.h / 2} style={style} />}
          {geo.kind === "poly" && <polygon points={geo.points} style={style} />}
          {geo.kind === "path" && <path d={geo.d} style={style} />}
          <foreignObject x={d.x} y={d.y} width={d.w} height={d.h}>
            <Label value={d.text} editing={editing} placeholder="" onText={onText} onDone={onDone} style={centered} />
          </foreignObject>
        </g>
      );
    }
    case "table": {
      const cw = d.w / d.cols, ch = d.h / d.rows;
      const line: CSSProperties = { stroke: color.ink, strokeWidth: 1.5, opacity: 0.55 };
      return (
        <g>
          <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={6} style={{ fill: "var(--c-paper)", stroke: color.ink, strokeWidth: 2.5 }} />
          <rect x={d.x} y={d.y} width={d.w} height={ch} rx={6} style={{ fill: color.soft, stroke: "none", opacity: d.c === "white" ? 0.9 : 1 }} />
          {Array.from({ length: d.cols - 1 }, (_, i) => <line key={`c${i}`} x1={d.x + cw * (i + 1)} y1={d.y} x2={d.x + cw * (i + 1)} y2={d.y + d.h} style={line} />)}
          {Array.from({ length: d.rows - 1 }, (_, i) => <line key={`r${i}`} x1={d.x} y1={d.y + ch * (i + 1)} x2={d.x + d.w} y2={d.y + ch * (i + 1)} style={line} />)}
          {d.cells.map((text, i) => {
            const isEditing = editing && cell === i;
            if (!text && !isEditing) return null;
            const row = Math.floor(i / d.cols), col = i % d.cols;
            return (
              <foreignObject key={i} x={d.x + col * cw} y={d.y + row * ch} width={cw} height={ch}>
                <Label value={text} editing={isEditing} placeholder="" onText={onText} onDone={onDone} onTab={onTab}
                  style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: "6px 8px", display: isEditing ? undefined : "flex", alignItems: "center", fontFamily: FONT, fontSize: d.fs, fontWeight: row === 0 ? 700 : 500, color: "var(--board-ink)" }} />
              </foreignObject>
            );
          })}
        </g>
      );
    }
    case "frame":
      return (
        <g>
          <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={10} strokeDasharray="14 8" style={{ fill: "color-mix(in srgb, var(--board-ink) 4%, transparent)", stroke: color.ink, strokeWidth: 2.5, opacity: 0.8 }} />
          <foreignObject x={d.x} y={d.y - FRAME_TITLE} width={Math.min(d.w, 360)} height={FRAME_TITLE - 4}>
            <Label value={d.text} editing={editing} placeholder={tr("board.frame.ph")} onText={onText} onDone={onDone}
              style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: "0 4px", display: editing ? undefined : "flex", alignItems: "center", fontFamily: FONT, fontSize: Math.min(d.fs, 26), fontWeight: 700, color: color.ink }} />
          </foreignObject>
        </g>
      );
    case "pen": {
      if (d.pts.length < 2) return null;
      if (d.pts.length === 2) return <circle cx={d.pts[0]} cy={d.pts[1]} r={d.sw / 2} style={{ fill: color.ink }} />;
      let path = `M${d.pts[0]} ${d.pts[1]}`;
      for (let i = 2; i < d.pts.length; i += 2) path += ` L${d.pts[i]} ${d.pts[i + 1]}`;
      return <path d={path} fill="none" strokeWidth={d.sw} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: color.ink }} />;
    }
    case "arrow": {
      const angle = Math.atan2(d.y2 - d.y, d.x2 - d.x);
      const head = 14 + d.sw * 2;
      const tri = (x: number, y: number, dir: number) => {
        const a = [x - head * Math.cos(dir - 0.45), y - head * Math.sin(dir - 0.45)], b = [x - head * Math.cos(dir + 0.45), y - head * Math.sin(dir + 0.45)];
        return <polygon points={`${x},${y} ${a[0]},${a[1]} ${b[0]},${b[1]}`} strokeWidth={d.sw / 2} />;
      };
      const endCut = d.hd >= 1 ? head * 0.5 : 0, startCut = d.hd === 2 ? head * 0.5 : 0;
      return (
        <g style={{ stroke: color.ink, fill: color.ink }} strokeLinecap="round" strokeLinejoin="round">
          <line x1={d.x + Math.cos(angle) * startCut} y1={d.y + Math.sin(angle) * startCut} x2={d.x2 - Math.cos(angle) * endCut} y2={d.y2 - Math.sin(angle) * endCut} strokeWidth={d.sw} />
          {d.hd >= 1 && tri(d.x2, d.y2, angle)}
          {d.hd === 2 && tri(d.x, d.y, angle + Math.PI)}
        </g>
      );
    }
  }
}

const dashed = (k: number) => `${8 / k} ${6 / k}`;

/** Рамка одного выбранного объекта и ручки: угол для размера, концы для стрелки. Размер ручек не зависит от масштаба. */
export function Selection({ item, k }: { item: BoardItem; k: number }) {
  const b = itemBox(item);
  const d = item.data;
  const r = 11 / k;
  const handle = (cx: number, cy: number, name: string) => (
    <circle key={name} cx={cx} cy={cy} r={r} strokeWidth={2.5 / k} data-handle={name} style={{ fill: "#fff", stroke: ACCENT, cursor: name === "se" ? "nwse-resize" : "crosshair" }} />
  );
  return (
    <g>
      {item.kind !== "arrow" && <rect x={b.x - 4 / k} y={b.y - 4 / k} width={b.w + 8 / k} height={b.h + 8 / k} fill="none" strokeWidth={2 / k} strokeDasharray={dashed(k)} pointerEvents="none" style={{ stroke: ACCENT }} />}
      {BOXED.includes(item.kind) && handle(d.x + d.w, d.y + d.h, "se")}
      {item.kind === "arrow" && [handle(d.x, d.y, "p1"), handle(d.x2, d.y2, "p2")]}
    </g>
  );
}

/** Общая рамка нескольких выбранных объектов. */
export function GroupSelection({ box, k }: { box: Box; k: number }) {
  return <rect x={box.x - 6 / k} y={box.y - 6 / k} width={box.w + 12 / k} height={box.h + 12 / k} fill="none" strokeWidth={2 / k} strokeDasharray={dashed(k)} pointerEvents="none" style={{ stroke: ACCENT }} />;
}

/** Рамка выделения, которую тянет человек. */
export function Marquee({ box, k }: { box: Box; k: number }) {
  return <rect x={box.x} y={box.y} width={box.w} height={box.h} strokeWidth={1.5 / k} pointerEvents="none" style={{ fill: "color-mix(in srgb, var(--c-accent-600) 12%, transparent)", stroke: ACCENT }} />;
}

/** Подсветка блока, к которому прикрепится конец стрелки. */
export function TargetHint({ item, k }: { item: BoardItem; k: number }) {
  const b = itemBox(item);
  return <rect x={b.x - 6 / k} y={b.y - 6 / k} width={b.w + 12 / k} height={b.h + 12 / k} rx={12 / k} fill="none" strokeWidth={3 / k} pointerEvents="none" style={{ stroke: ACCENT }} />;
}
