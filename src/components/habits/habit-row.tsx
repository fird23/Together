"use client";

import { BarChart3, Check, Flame, Pencil, Trash2 } from "lucide-react";
import { RowMenu } from "@/components/ui/row-menu";
import { fmtAmount } from "@/components/habits/habit-progress-modal";
import { NumRing } from "@/components/habits/habit-rings";
import { initial, setOf } from "@/components/habits/habit-helpers";
import { colorHex } from "@/utils/calendar";
import { HabitIcon } from "@/utils/habit-icons";
import { computeStreak, dueToday, scheduleKind, scheduleLabel } from "@/utils/habit-stats";
import { recentDays } from "@/utils/habit-overview";
import type { Checkin, Freeze, Habit } from "@/services/habits";
import type { Profile } from "@/types";

type Props = {
  habit: Habit;
  profile: Profile;
  partner: Profile | null;
  partnerName: string;
  day: string;
  today: string;
  /** Ключи «привычка:человек» за выбранный день. */
  dayDone: Set<string>;
  checkins: Checkin[];
  freezes: Freeze[];
  /** Числа за день: ключ «привычка:человек:день». */
  progressMap: Map<string, number>;
  onDetail: (habit: Habit) => void;
  onEdit: (habit: Habit) => void;
  onRemove: (habit: Habit) => void;
  onProgress: (habit: Habit, day: string) => void;
  onToggle: (habitId: string, userId: string, day: string) => void;
};

/** Одна строка привычки в списке: значок, серия, расписание, отметка партнёра, кружок отметки и меню. */
export function HabitRow({ habit, profile, partner, partnerName, day, today, dayDone, checkins, freezes, progressMap, onDetail, onEdit, onRemove, onProgress, onToggle }: Props) {
  const isTheirs = habit.scope === "personal" && habit.owner_id !== profile.id;
  const owner = isTheirs ? partner : profile;
  const done = !!owner && dayDone.has(`${habit.id}:${owner.id}`);
  const ownerSet = owner ? setOf(checkins, habit.id, owner.id) : new Set<string>();
  const ownerFrozen = owner ? setOf(freezes, habit.id, owner.id) : new Set<string>();
  const due = dueToday(habit, ownerSet, day);
  const kind = scheduleKind(habit);
  const label = scheduleLabel(habit);
  const streak = computeStreak(habit, ownerSet, ownerFrozen, today);
  const hue = habit.color ? colorHex(habit.color) : undefined;
  const isNum = Boolean(habit.target_value);
  const target = Number(habit.target_value ?? 0);
  const amount = owner ? progressMap.get(`${habit.id}:${owner.id}:${day}`) ?? 0 : 0;
  const frac = isNum && target > 0 ? Math.min(1, amount / target) : 0;
  const amountText = isNum ? `${fmtAmount(amount)} из ${fmtAmount(target)}${habit.unit ? ` ${habit.unit}` : ""}` : null;
  const sub = !due.due && !done ? (kind === "count" ? "Норма недели выполнена" : "В этот день не по расписанию")
    : kind === "count" ? `${label} · ${due.weekDone}/${habit.per_week} на неделе` : label ?? "Каждый день";
  const partnerOn = habit.scope === "shared" && partner ? dayDone.has(`${habit.id}:${partner.id}`) : null;
  const dots = recentDays(habit, ownerSet, ownerFrozen, day, today, 7);
  const menu = [
    { label: "Статистика", icon: BarChart3, onClick: () => onDetail(habit) },
    ...(!isTheirs ? [
      { label: "Изменить", icon: Pencil, onClick: () => onEdit(habit) },
      { label: "Удалить", icon: Trash2, danger: true, onClick: () => onRemove(habit) },
    ] : []),
  ];
  return (
    <li className={`hx-row2 ${done ? "is-done" : ""} ${!due.due && !done ? "not-due" : ""}`} style={hue ? ({ "--hc": hue } as React.CSSProperties) : undefined}>
      <button type="button" className="hx-main" onClick={() => onDetail(habit)} aria-label={`Статистика: ${habit.title}`}>
        <span className="hx-icon big" aria-hidden="true"><HabitIcon id={habit.icon} size={22} /></span>
        <span className="hx-text">
          <strong>{habit.title}</strong>
          <small>
            {streak.current > 0 && <span className="hx-streak-chip"><Flame size={12} aria-hidden />{streak.current}</span>}
            {amountText && <b className={`hx-amount ${done ? "ok" : ""}`}>{amountText}</b>}
            <span>{sub}</span>
            {partnerOn !== null && <span className={`hx-pchip ${partnerOn ? "on" : ""}`} title={`${partnerName}: ${partnerOn ? "выполнено" : "не выполнено"}`}>{initial(partnerName)}{partnerOn ? " ✓" : ""}</span>}
          </small>
          <span className="hx-dots7" aria-hidden="true">{dots.map((d) => <i key={d.iso} className={d.state} />)}</span>
        </span>
      </button>
      {isTheirs ? (
        <span className={`hx-check2 is-static ${isNum ? "hx-num" : ""} ${done ? "checked" : ""}`} title={done ? `${partnerName} выполнил(а)` : amountText ? `${partnerName}: ${amountText}` : `${partnerName} ещё не отметил(а)`}>
          {isNum ? <NumRing frac={frac} done={done} /> : done && <Check size={22} />}
        </span>
      ) : isNum ? (
        <button type="button" onClick={() => onProgress(habit, day)} className={`hx-check2 hx-num ${done ? "checked" : ""}`}
          aria-label={`Ввести число: ${habit.title}. Сейчас ${amountText}`}>
          <NumRing frac={frac} done={done} />
        </button>
      ) : (
        <button type="button" onClick={() => onToggle(habit.id, profile.id, day)} aria-pressed={done}
          aria-label={done ? `Снять отметку: ${habit.title}` : `Отметить: ${habit.title}`} className={`hx-check2 ${done ? "checked" : ""}`}>
          <Check size={22} />
        </button>
      )}
      {!isTheirs && (
        <span className="hb-actions hx-actions">
          <button type="button" aria-label={`Изменить: ${habit.title}`} title="Изменить" onClick={() => onEdit(habit)}><Pencil size={16} /></button>
          <button type="button" className="danger" aria-label={`Удалить: ${habit.title}`} title="Удалить" onClick={() => onRemove(habit)}><Trash2 size={16} /></button>
        </span>
      )}
      <RowMenu label={habit.title} items={menu} />
    </li>
  );
}
