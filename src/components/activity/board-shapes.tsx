"use client";

import type { CSSProperties } from "react";
import { colorOf, itemBox, textOn, MIN_SIZE, type BoardItem } from "@/utils/board";
import { tr } from "@/lib/i18n/tr";

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Подпись внутри объекта. Во время правки это поле ввода, иначе обычный текст. */
function Label({ item, editing, placeholder, style, onText, onDone }: {
  item: BoardItem; editing: boolean; placeholder: string; style: CSSProperties; onText: (text: string) => void; onDone: () => void;
}) {
  const d = item.data;
  if (editing) {
    return (
      <textarea autoFocus value={d.text} maxLength={500} placeholder={placeholder} className="board-edit" style={style}
        onChange={(e) => onText(e.target.value)} onBlur={onDone}
        onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.blur(); }}
        onPointerDown={(e) => e.stopPropagation()} onFocus={(e) => e.currentTarget.setSelectionRange(d.text.length, d.text.length)} />
    );
  }
  return <div style={{ ...style, whiteSpace: "pre-wrap", overflowWrap: "anywhere", overflow: "hidden", pointerEvents: "none" }}>{d.text}</div>;
}

export function ItemShape({ item, editing, onText, onDone }: { item: BoardItem; editing: boolean; onText: (text: string) => void; onDone: () => void }) {
  const d = item.data;
  const color = colorOf(d.c);
  switch (item.kind) {
    case "sticky":
      return (
        <g>
          <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={8} fill={color.soft} style={{ filter: "drop-shadow(0 3px 6px rgba(0,0,0,.2))" }} />
          <foreignObject x={d.x} y={d.y} width={d.w} height={d.h}>
            <Label item={item} editing={editing} placeholder={tr("board.sticky.ph")} onText={onText} onDone={onDone}
              style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: 14, fontFamily: FONT, fontSize: 22, lineHeight: 1.3, color: textOn(d.c) }} />
          </foreignObject>
        </g>
      );
    case "text":
      return (
        <foreignObject x={d.x} y={d.y} width={d.w} height={d.h}>
          <Label item={item} editing={editing} placeholder={tr("board.text.ph")} onText={onText} onDone={onDone}
            style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: 4, fontFamily: FONT, fontSize: d.fs, fontWeight: 600, lineHeight: 1.25, color: color.ink }} />
        </foreignObject>
      );
    case "rect":
    case "ellipse":
      return (
        <g>
          {item.kind === "rect"
            ? <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={10} fill={color.soft} stroke={color.ink} strokeWidth={3} />
            : <ellipse cx={d.x + d.w / 2} cy={d.y + d.h / 2} rx={d.w / 2} ry={d.h / 2} fill={color.soft} stroke={color.ink} strokeWidth={3} />}
          <foreignObject x={d.x} y={d.y} width={d.w} height={d.h}>
            <Label item={item} editing={editing} placeholder="" onText={onText} onDone={onDone}
              style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: 14, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: FONT, fontSize: 20, fontWeight: 600, color: textOn(d.c) }} />
          </foreignObject>
        </g>
      );
    case "pen": {
      if (d.pts.length < 2) return null;
      if (d.pts.length === 2) return <circle cx={d.pts[0]} cy={d.pts[1]} r={d.sw / 2} fill={color.ink} />;
      let path = `M${d.pts[0]} ${d.pts[1]}`;
      for (let i = 2; i < d.pts.length; i += 2) path += ` L${d.pts[i]} ${d.pts[i + 1]}`;
      return <path d={path} fill="none" stroke={color.ink} strokeWidth={d.sw} strokeLinecap="round" strokeLinejoin="round" />;
    }
    case "arrow": {
      const angle = Math.atan2(d.y2 - d.y, d.x2 - d.x);
      const head = 14 + d.sw * 2;
      const a = [d.x2 - head * Math.cos(angle - 0.45), d.y2 - head * Math.sin(angle - 0.45)];
      const b = [d.x2 - head * Math.cos(angle + 0.45), d.y2 - head * Math.sin(angle + 0.45)];
      return (
        <g stroke={color.ink} fill={color.ink} strokeLinecap="round" strokeLinejoin="round">
          <line x1={d.x} y1={d.y} x2={d.x2 - Math.cos(angle) * head * 0.5} y2={d.y2 - Math.sin(angle) * head * 0.5} strokeWidth={d.sw} />
          <polygon points={`${d.x2},${d.y2} ${a[0]},${a[1]} ${b[0]},${b[1]}`} strokeWidth={d.sw / 2} />
        </g>
      );
    }
  }
}

/** Рамка выбранного объекта и ручки: угол для размера, концы для стрелки. Размер ручек не зависит от масштаба. */
export function Selection({ item, k }: { item: BoardItem; k: number }) {
  const b = itemBox(item);
  const d = item.data;
  const r = 11 / k;
  const handle = (cx: number, cy: number, name: string) => (
    <circle key={name} cx={cx} cy={cy} r={r} fill="#fff" stroke="var(--c-accent-600)" strokeWidth={2.5 / k} data-handle={name} style={{ cursor: "nwse-resize" }} />
  );
  return (
    <g>
      {item.kind !== "arrow" && <rect x={b.x - 4 / k} y={b.y - 4 / k} width={b.w + 8 / k} height={b.h + 8 / k} fill="none" stroke="var(--c-accent-600)" strokeWidth={2 / k} strokeDasharray={`${8 / k} ${6 / k}`} pointerEvents="none" />}
      {(item.kind === "sticky" || item.kind === "text" || item.kind === "rect" || item.kind === "ellipse") && handle(d.x + d.w, d.y + d.h, "se")}
      {item.kind === "arrow" && [handle(d.x, d.y, "p1"), handle(d.x2, d.y2, "p2")]}
    </g>
  );
}

export const MIN_BOX = MIN_SIZE;
