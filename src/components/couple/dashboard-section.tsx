"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, EyeOff, GripVertical } from "lucide-react";
import { cn } from "@/utils/cn";

import { tr } from "@/lib/i18n/tr";
type Props = {
  id: string;
  title: string;
  /** «section»: заголовок над содержимым; «card»: содержимое само карточка (как «Мы вместе уже» и календарь). */
  variant?: "section" | "card";
  eyebrow?: string;
  hint?: string;
  /** Короткая строка в свёрнутом виде, например «803 дня». */
  summary?: string;
  className?: string;
  collapsed: boolean;
  editing: boolean;
  canUp: boolean;
  canDown: boolean;
  dragging: boolean;
  onToggle: () => void;
  onHide: () => void;
  onMove: (dir: -1 | 1) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDropOn: () => void;
  children: React.ReactNode;
};

/**
 * Блок главной: сворачивание, скрытие и (в режиме настройки) перестановка стрелками или перетаскиванием.
 * Стрелки работают и на телефоне, где перетаскивание недоступно.
 */
export function DashboardSection({
  id, title, variant = "section", eyebrow, hint, summary, className, collapsed, editing, canUp, canDown, dragging,
  onToggle, onHide, onMove, onDragStart, onDragEnd, onDropOn, children,
}: Props) {
  const [over, setOver] = useState(false);

  const tools = (
    <div className="dash-tools">
      {variant === "section" && hint && !collapsed && !editing && <span className="dash-hint">{hint}</span>}
      {editing && (
        <>
          <span className="dash-grip" aria-hidden="true" title={tr("dashboard-section.1")}><GripVertical size={16} /></span>
          <button type="button" onClick={() => onMove(-1)} disabled={!canUp} aria-label={tr("dashboard-section.2", { title })}><ChevronUp size={16} /></button>
          <button type="button" onClick={() => onMove(1)} disabled={!canDown} aria-label={tr("dashboard-section.3", { title })}><ChevronDown size={16} /></button>
          <button type="button" className="dash-hide" onClick={onHide} aria-label={tr("dashboard-section.4", { title })} title={tr("dashboard-section.5")}><EyeOff size={16} /></button>
        </>
      )}
      <button type="button" className="dash-collapse" onClick={onToggle} aria-expanded={!collapsed} aria-label={collapsed ? tr("dashboard-section.6", { title }) : tr("dashboard-section.7", { title })}>
        <ChevronDown size={18} className={cn("transition-transform", !collapsed && "rotate-180")} />
      </button>
    </div>
  );

  return (
    <section
      id={`block-${id}`}
      aria-labelledby={`block-${id}-title`}
      className={cn("dash-block", variant === "card" && "dash-card-block", className, editing && "is-editing", over && "is-over", dragging && "is-dragging", collapsed && "is-collapsed")}
      draggable={editing}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); onDragStart(); }}
      onDragEnd={() => { setOver(false); onDragEnd(); }}
      onDragOver={(e) => { if (editing) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onDropOn(); }}
    >
      {variant === "section" ? (
        <div className="dashboard-section-title">
          <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2 id={`block-${id}-title`} className="font-serif">{title}</h2></div>
          {tools}
        </div>
      ) : (
        // Карточка: панель с названием видна только при настройке или в свёрнутом виде, чтобы не отвлекать
        (editing || collapsed) && (
          <div className="dash-card-bar">
            <h2 id={`block-${id}-title`} className="font-serif">{title}{collapsed && summary && <span> · {summary}</span>}</h2>
            {tools}
          </div>
        )
      )}
      {variant === "card" && !editing && !collapsed && <span id={`block-${id}-title`} className="sr-only">{title}</span>}
      {!collapsed && children}
    </section>
  );
}
