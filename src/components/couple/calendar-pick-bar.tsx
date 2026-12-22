"use client";

import { useState } from "react";
import { CalendarPlus, CopyPlus, Trash2, X } from "lucide-react";
import type { CopyTarget } from "@/utils/calendar-copy";
import { tr } from "@/lib/i18n/tr";

/** Панель выбора нескольких событий: сколько выбрано, дублировать, удалить, отменить выбор. */
export function CalendarPickBar({ count, onDuplicate, onRemove, onCancel }: {
  count: number;
  onDuplicate: (target: CopyTarget) => void;
  onRemove: () => void;
  onCancel: () => void;
}) {
  const [duplicating, setDuplicating] = useState(false);
  const empty = count === 0;
  const targets: [CopyTarget, string][] = [["tomorrow", tr("calendar-context-menu.14")], ["week", tr("calendar-context-menu.15")], ["month", tr("calendar-context-menu.16")]];
  return (
    <div className="cal-pick-bar kb-hide" role="toolbar" aria-label={tr("calendar.pick.title")}>
      {duplicating && !empty && (
        <div className="cal-pick-copy" role="group" aria-label={tr("calendar-context-menu.13")}>
          <span>{tr("calendar-context-menu.13")}</span>
          {targets.map(([target, label]) => (
            <button key={target} type="button" onClick={() => { setDuplicating(false); onDuplicate(target); }}><CalendarPlus size={14} aria-hidden /> {label}</button>
          ))}
        </div>
      )}
      <div className="cal-pick-main">
        <span className="cal-pick-count" aria-live="polite">{empty ? tr("calendar.pick.hint") : tr("calendar.pick.count", { n: count })}</span>
        <button type="button" onClick={() => setDuplicating((v) => !v)} disabled={empty} aria-expanded={duplicating}><CopyPlus size={16} aria-hidden /> <span>{tr("calendar.pick.duplicate")}</span></button>
        <button type="button" className="danger" onClick={onRemove} disabled={empty}><Trash2 size={16} aria-hidden /> <span>{tr("avatar-picker.4")}</span></button>
        <button type="button" onClick={onCancel} aria-label={tr("avatar-picker.8")} title={tr("avatar-picker.8")}><X size={17} aria-hidden /></button>
      </div>
    </div>
  );
}
