"use client";

import { Circle, Copy, MousePointer2, MoveUpRight, Pencil, Square, StickyNote, Trash2, Type, type LucideIcon } from "lucide-react";
import { BOARD_COLORS } from "@/utils/board";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/utils/cn";

export type Tool = "select" | "pen" | "sticky" | "text" | "rect" | "ellipse" | "arrow";
const TOOLS: { id: Tool; icon: LucideIcon }[] = [
  { id: "select", icon: MousePointer2 }, { id: "pen", icon: Pencil }, { id: "sticky", icon: StickyNote }, { id: "text", icon: Type },
  { id: "rect", icon: Square }, { id: "ellipse", icon: Circle }, { id: "arrow", icon: MoveUpRight },
];

/** Панель инструментов: на телефоне внизу, на компьютере слева. Цвет применяется к новым и к выбранному объекту. */
export function BoardToolbar({ tool, color, hasSelection, onTool, onColor, onDelete, onDuplicate }: {
  tool: Tool; color: string; hasSelection: boolean; onTool: (t: Tool) => void; onColor: (c: string) => void; onDelete: () => void; onDuplicate: () => void;
}) {
  return (
    <div className="board-toolbar">
      <div className="board-colors" role="radiogroup" aria-label={tr("board.colors.aria")}>
        {BOARD_COLORS.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={color === c.id} aria-label={tr(`board.color.${c.id}` as MessageKey)} title={tr(`board.color.${c.id}` as MessageKey)}
            className={cn("board-color", color === c.id && "active")} style={{ background: c.soft, boxShadow: `inset 0 0 0 2px ${c.ink}` }} onClick={() => onColor(c.id)} />
        ))}
      </div>
      <div className="board-tools" role="toolbar" aria-label={tr("board.tools.aria")}>
        {TOOLS.map(({ id, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={tool === id} aria-label={tr(`board.tool.${id}` as MessageKey)} title={tr(`board.tool.${id}` as MessageKey)} className={cn("board-tool", tool === id && "active")} onClick={() => onTool(id)}><Icon size={20} /></button>
        ))}
        <span className="board-tools-gap" aria-hidden />
        <button type="button" className="board-tool" disabled={!hasSelection} aria-label={tr("board.action.duplicate")} title={tr("board.action.duplicate")} onClick={onDuplicate}><Copy size={20} /></button>
        <button type="button" className="board-tool danger" disabled={!hasSelection} aria-label={tr("board.action.delete")} title={tr("board.action.delete")} onClick={onDelete}><Trash2 size={20} /></button>
      </div>
    </div>
  );
}
