"use client";

import type { RefObject } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, CalendarPlus, ChevronRight, ClipboardPaste, Copy, CopyPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { EVENT_COLORS, colorHex, minToTime } from "@/utils/calendar";
import { pluralRu } from "@/utils/days";
import { DAY_FORMS, evStyle, longDate, rangeLabel } from "@/utils/calendar-format";
import type { CopyTarget } from "@/utils/calendar-copy";
import type { CalendarEvent, EventColor } from "@/types";

export type MenuState = {
  x: number;
  y: number;
  target: { kind: "day"; iso: string } | { kind: "event"; event: CalendarEvent } | { kind: "slot"; iso: string; minute: number };
};

type Props = {
  menu: MenuState;
  menuRef: RefObject<HTMLDivElement | null>;
  selStart: string;
  selEnd: string;
  selCount: number;
  inSelection: boolean;
  newStart: string;
  newEnd: string;
  /** Скопированное событие (для пункта «Вставить»). */
  clipboard: CalendarEvent | null;
  /** Сколько пометок попадает в выбранные дни (для быстрого удаления). */
  selectedEventCount: number;
  onNew: (start: string, end: string) => void;
  onNewAtSlot: (day: string, minute: number) => void;
  onNewAllDay: (day: string) => void;
  onPickRange: (iso: string) => void;
  onPickWeek: (iso: string) => void;
  onToday: () => void;
  onEdit: (event: CalendarEvent) => void;
  onRemove: (event: CalendarEvent) => void;
  onRemoveSelected: () => void;
  onCopy: (event: CalendarEvent) => void;
  onPaste: (day: string, minute: number | null) => void;
  onDuplicate: (event: CalendarEvent) => void;
  onCopyTo: (event: CalendarEvent, target: CopyTarget) => void;
  onColor: (event: CalendarEvent, color: EventColor) => void;
};

/** Меню по правой кнопке мыши или долгому нажатию: на дне (месяц), на свободном месте недели и на событии. */
export function CalendarContextMenu(p: Props) {
  const { menu, menuRef, selStart, selEnd, selCount, inSelection, newStart, newEnd, clipboard } = p;
  const target = menu.target;
  const pasteLabel = clipboard ? `Вставить «${clipboard.title.length > 22 ? `${clipboard.title.slice(0, 21)}…` : clipboard.title}»` : "";

  return createPortal(
    <div ref={menuRef} role="menu" className="cal-menu" style={{ left: menu.x, top: menu.y }} onContextMenu={(e) => e.preventDefault()}>
      {target.kind === "day" && (
        <>
          <p className="cal-menu-title">{inSelection && selCount > 1 ? `${rangeLabel(selStart, selEnd)} · ${selCount} ${pluralRu(selCount, DAY_FORMS)}` : longDate(target.iso)}</p>
          <button role="menuitem" onClick={() => p.onNew(newStart, newEnd)}><Plus size={15} />{inSelection && selCount > 1 ? "Пометка на выбранные дни" : "Новая пометка"}</button>
          {clipboard && <button role="menuitem" onClick={() => p.onPaste(target.iso, null)}><ClipboardPaste size={15} />{pasteLabel}</button>}
          <button role="menuitem" onClick={() => p.onPickRange(target.iso)}><CalendarDays size={15} />Выбрать период из нескольких дней</button>
          <button role="menuitem" onClick={() => p.onPickWeek(target.iso)}><CalendarDays size={15} />Выбрать всю неделю</button>
          <button role="menuitem" onClick={p.onToday}><ChevronRight size={15} />Перейти к сегодня</button>
          {inSelection && p.selectedEventCount > 0 && (
            <button role="menuitem" className="danger" onClick={p.onRemoveSelected}><Trash2 size={15} />Удалить пометки за выбранные дни ({p.selectedEventCount})</button>
          )}
        </>
      )}

      {target.kind === "slot" && (
        <>
          <p className="cal-menu-title">{longDate(target.iso)} · {minToTime(target.minute)}</p>
          <button role="menuitem" onClick={() => p.onNewAtSlot(target.iso, target.minute)}><Plus size={15} />Новое событие в {minToTime(target.minute)}</button>
          <button role="menuitem" onClick={() => p.onNewAllDay(target.iso)}><CalendarPlus size={15} />Пометка на весь день</button>
          {clipboard && <button role="menuitem" onClick={() => p.onPaste(target.iso, target.minute)}><ClipboardPaste size={15} />{pasteLabel}</button>}
          <button role="menuitem" onClick={p.onToday}><ChevronRight size={15} />Перейти к сегодня</button>
        </>
      )}

      {target.kind === "event" && (
        <>
          <p className="cal-menu-title"><i style={evStyle(colorHex(target.event.color))} />{target.event.title}</p>
          <button role="menuitem" onClick={() => p.onEdit(target.event)}><Pencil size={15} />Изменить</button>
          <button role="menuitem" onClick={() => p.onCopy(target.event)}><Copy size={15} />Копировать</button>
          <button role="menuitem" onClick={() => p.onDuplicate(target.event)}><CopyPlus size={15} />Дублировать…</button>
          <p className="cal-menu-sub">Сразу сделать копию</p>
          <button role="menuitem" onClick={() => p.onCopyTo(target.event, "tomorrow")}><CalendarPlus size={15} />На завтра</button>
          <button role="menuitem" onClick={() => p.onCopyTo(target.event, "week")}><CalendarPlus size={15} />Через неделю</button>
          <button role="menuitem" onClick={() => p.onCopyTo(target.event, "month")}><CalendarPlus size={15} />Через месяц</button>
          <p className="cal-menu-sub">Цвет</p>
          <div className="cal-menu-colors" role="group" aria-label="Цвет события">
            {EVENT_COLORS.map((c) => (
              <button key={c.id} type="button" role="menuitemradio" aria-checked={target.event.color === c.id} aria-label={c.label} title={c.label}
                className={target.event.color === c.id ? "is-on" : ""} style={evStyle(c.hex)} onClick={() => p.onColor(target.event, c.id)} />
            ))}
          </div>
          <button role="menuitem" className="danger" onClick={() => p.onRemove(target.event)}><Trash2 size={15} />Удалить</button>
        </>
      )}
    </div>,
    document.body,
  );
}
