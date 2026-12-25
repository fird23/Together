"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, Frame, MousePointer2, MoveUpRight, Network, Minus, Pencil, Shapes, SquareDashedMousePointer, StickyNote, Table2, Trash2, Type, Wrench, type LucideIcon } from "lucide-react";
import { BOARD_COLORS, SHAPES, shapeGeometry, type ShapeId } from "@/utils/board";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/utils/cn";

export type Tool = "select" | "marquee" | "pen" | "sticky" | "text" | "shape" | "arrow" | "line" | "table" | "mind" | "frame";
export type ContextAction = { id: string; label: string; onClick: () => void; disabled?: boolean };

const MAIN: { id: Tool; icon: LucideIcon }[] = [{ id: "select", icon: MousePointer2 }, { id: "pen", icon: Pencil }, { id: "sticky", icon: StickyNote }, { id: "text", icon: Type }];
const TOOLS_MENU: { id: Tool; icon: LucideIcon; hint: boolean }[] = [
  { id: "table", icon: Table2, hint: true }, { id: "mind", icon: Network, hint: true }, { id: "frame", icon: Frame, hint: true },
  { id: "line", icon: Minus, hint: true }, { id: "marquee", icon: SquareDashedMousePointer, hint: true },
];

/** Маленькая картинка фигуры для меню. */
export function ShapeGlyph({ id, size = 28 }: { id: ShapeId; size?: number }) {
  const box = id === "circle" ? { x: 4, y: 4, w: 20, h: 20 } : { x: 3, y: 5, w: 22, h: 18 };
  const geo = shapeGeometry(id, box);
  const style = { fill: "color-mix(in srgb, currentColor 14%, transparent)", stroke: "currentColor", strokeWidth: 2, strokeLinejoin: "round" as const };
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      {geo.kind === "rect" && <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={geo.rx} style={style} />}
      {geo.kind === "ellipse" && <ellipse cx={box.x + box.w / 2} cy={box.y + box.h / 2} rx={box.w / 2} ry={box.h / 2} style={style} />}
      {geo.kind === "poly" && <polygon points={geo.points} style={style} />}
      {geo.kind === "path" && <path d={geo.d} style={style} />}
    </svg>
  );
}

/** Кнопка с выпадающим окном. Окно ставится по координатам экрана, поэтому его не обрезает прокручиваемая панель. */
function MenuButton({ label, active, icon, panelWidth, children }: { label: string; active: boolean; icon: ReactNode; panelWidth: number; children: (close: () => void) => ReactNode }) {
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const root = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => setPos(null);

  useEffect(() => {
    if (!pos) return;
    const onDown = (e: PointerEvent) => { if (!panel.current?.contains(e.target as Node) && !root.current?.contains(e.target as Node)) setPos(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPos(null); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [pos]);

  function toggle() {
    if (pos) return setPos(null);
    const r = root.current?.getBoundingClientRect();
    if (!r) return;
    if (window.matchMedia("(min-width: 760px)").matches) setPos({ left: r.right + 8, top: Math.max(8, Math.min(r.top, window.innerHeight - 360)) });
    else setPos({ left: Math.max(8, Math.min(r.left + r.width / 2 - panelWidth / 2, window.innerWidth - panelWidth - 8)), bottom: window.innerHeight - r.top + 8 });
  }

  return (
    <>
      <button ref={root} type="button" className={cn("board-tool board-tool-menu", active && "active")} aria-haspopup="true" aria-expanded={pos !== null} aria-label={label} title={label} onClick={toggle}>
        {icon}<i aria-hidden />
      </button>
      {pos && (
        <div ref={panel} className="board-pop" style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: panelWidth }} role="menu" aria-label={label}>
          {children(close)}
        </div>
      )}
    </>
  );
}

/** Панель инструментов: на телефоне внизу, на компьютере слева. Цвет и размер текста применяются к выбранным объектам. */
export function BoardToolbar({ tool, shape, color, count, hasText, context, onTool, onShape, onColor, onFont, onDelete, onDuplicate }: {
  tool: Tool; shape: ShapeId; color: string; count: number; hasText: boolean; context: ContextAction[];
  onTool: (t: Tool) => void; onShape: (s: ShapeId) => void; onColor: (c: string) => void; onFont: (dir: 1 | -1) => void; onDelete: () => void; onDuplicate: () => void;
}) {
  const has = count > 0;
  const inMenu = TOOLS_MENU.some((t) => t.id === tool);
  const MenuIcon = TOOLS_MENU.find((t) => t.id === tool)?.icon ?? Wrench;
  return (
    <div className="board-toolbar">
      {context.length > 0 && (
        <div className="board-context" role="group" aria-label={tr("board.tools.aria")}>
          {context.map((a) => <button key={a.id} type="button" disabled={a.disabled} onClick={a.onClick}>{a.label}</button>)}
        </div>
      )}
      <div className="board-colors" role="radiogroup" aria-label={tr("board.colors.aria")}>
        {BOARD_COLORS.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={color === c.id} aria-label={tr(`board.color.${c.id}` as MessageKey)} title={tr(`board.color.${c.id}` as MessageKey)}
            className={cn("board-color", color === c.id && "active")} style={{ background: c.soft, boxShadow: `inset 0 0 0 2px ${c.ink}` }} onClick={() => onColor(c.id)} />
        ))}
      </div>
      {count > 1 && <p className="board-count" role="status">{tr("board.selected", { n: count })}</p>}
      <div className="board-tools" role="toolbar" aria-label={tr("board.tools.aria")}>
        {MAIN.map(({ id, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={tool === id} aria-label={tr(`board.tool.${id}` as MessageKey)} title={tr(`board.tool.${id}` as MessageKey)} className={cn("board-tool", tool === id && "active")} onClick={() => onTool(id)}><Icon size={20} /></button>
        ))}
        <MenuButton label={tr("board.shapes")} active={tool === "shape"} icon={tool === "shape" ? <ShapeGlyph id={shape} size={22} /> : <Shapes size={20} />} panelWidth={252}>
          {(close) => (
            <div className="board-shapes-grid">
              {SHAPES.map((id) => (
                <button key={id} type="button" role="menuitem" className={cn(tool === "shape" && shape === id && "active")} aria-label={tr(`board.shape.${id}` as MessageKey)} title={tr(`board.shape.${id}` as MessageKey)} onClick={() => { onShape(id); close(); }}>
                  <ShapeGlyph id={id} size={30} />
                </button>
              ))}
            </div>
          )}
        </MenuButton>
        <button type="button" aria-pressed={tool === "arrow"} aria-label={tr("board.tool.arrow")} title={tr("board.tool.arrow")} className={cn("board-tool", tool === "arrow" && "active")} onClick={() => onTool("arrow")}><MoveUpRight size={20} /></button>
        <MenuButton label={tr("board.tools.menu")} active={inMenu} icon={<MenuIcon size={20} />} panelWidth={290}>
          {(close) => (
            <ul className="board-tools-list">
              {TOOLS_MENU.map(({ id, icon: Icon, hint }) => (
                <li key={id}>
                  <button type="button" role="menuitem" className={cn(tool === id && "active")} onClick={() => { onTool(id); close(); }}>
                    <span><Icon size={20} aria-hidden /></span>
                    <b>{tr(`board.tool.${id}` as MessageKey)}</b>
                    {hint && <small>{tr(`board.tool.${id}.hint` as MessageKey)}</small>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </MenuButton>
        <span className="board-tools-gap" aria-hidden />
        <button type="button" className="board-tool board-tool-text" disabled={!hasText} aria-label={tr("board.action.fontSmaller")} title={tr("board.action.fontSmaller")} onClick={() => onFont(-1)}><span aria-hidden>A−</span></button>
        <button type="button" className="board-tool board-tool-text" disabled={!hasText} aria-label={tr("board.action.fontBigger")} title={tr("board.action.fontBigger")} onClick={() => onFont(1)}><span aria-hidden>A+</span></button>
        <button type="button" className="board-tool" disabled={!has} aria-label={tr("board.action.duplicate")} title={tr("board.action.duplicate")} onClick={onDuplicate}><Copy size={20} /></button>
        <button type="button" className="board-tool danger" disabled={!has} aria-label={tr("board.action.delete")} title={tr("board.action.delete")} onClick={onDelete}><Trash2 size={20} /></button>
      </div>
    </div>
  );
}
