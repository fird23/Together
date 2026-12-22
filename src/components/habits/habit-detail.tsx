"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { colorHex } from "@/utils/calendar";
import { HabitIcon } from "@/utils/habit-icons";
import { WEEKDAY_SHORT, isAutoFrozen, isScheduled, computePairStreak, computeStreak, scheduleKind, scheduleLabel, type Schedule } from "@/utils/habit-stats";
import { WEEKDAY_NAMES, averagePerWeek, bestAndWeakest, daysSinceLast, milestoneProgress, numberStats, periodTrend, startDay, weekBars, weekdayStats } from "@/utils/habit-insights";
import { pluralRu, todayISO } from "@/utils/days";
import { cn } from "@/utils/cn";
import { ChevronLeft, ChevronRight, BarChart2 } from "lucide-react";
import type { HabitLike } from "@/components/habits/habit-form";

import { tr, currentLocale } from "@/lib/i18n/tr";
export type DetailHabit = HabitLike & { id: string; owner_id: string | null; created_at?: string };
type Progress = { habit_id: string; user_id: string; day: string; value: number };
type Mark = { habit_id: string; user_id: string; day: string };
type Person = { id: string; name: string };

const dayWord = (n: number) => pluralRu(n, [tr("dashboard-view.4"), tr("dashboard-view.5"), tr("dashboard-view.6")]);
const weekWord = (n: number) => pluralRu(n, [tr("habit-detail.1"), tr("habit-detail.2"), tr("habit-detail.3")]);
const shortDate = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(".", "");

export function HabitDetail({ habit, checkins, freezes, progress, me, partner, onClose, onToggleDay, onOpenGlobalStats }: {
  habit: DetailHabit | null; 
  checkins: Mark[]; 
  freezes: Mark[]; 
  progress?: Progress[]; 
  me: Person; 
  partner: Person | null; 
  onClose: () => void;
  onToggleDay?: (habitId: string, userId: string, dayIso: string) => Promise<void>;
  onOpenGlobalStats?: () => void;
}) {
  return (
    <Modal open={habit !== null} onClose={onClose} title={habit?.title ?? ""} size="lg">
      {habit && <Body key={habit.id} habit={habit} checkins={checkins} freezes={freezes} progress={progress ?? []} me={me} partner={partner} onToggleDay={onToggleDay} onOpenGlobalStats={onOpenGlobalStats} />}
    </Modal>
  );
}

function Body({ habit, checkins, freezes, progress, me, partner, onToggleDay, onOpenGlobalStats }: { 
  habit: DetailHabit; 
  checkins: Mark[]; 
  freezes: Mark[]; 
  progress: Progress[]; 
  me: Person; 
  partner: Person | null;
  onToggleDay?: (habitId: string, userId: string, dayIso: string) => Promise<void>;
  onOpenGlobalStats?: () => void;
}) {
  const today = todayISO();
  const schedule: Schedule = habit;
  const kind = scheduleKind(schedule);
  const hue = habit.color ? colorHex(habit.color) : "var(--c-accent-600)";

  const views: { key: string; label: string }[] = [];
  const mineVisible = habit.scope === "shared" || habit.owner_id === me.id;
  if (mineVisible) views.push({ key: "me", label: tr("memories-card.7") });
  if (partner && (habit.scope === "shared" || habit.owner_id === partner.id)) views.push({ key: "partner", label: partner.name });
  if (habit.scope === "shared" && partner) views.push({ key: "pair", label: tr("habit-detail.4") });
  const [view, setView] = useState(views[0]?.key ?? "me");

  // Состояние для листания месяцев (храним текущую выбранную дату отображаемого месяца)
  const [cursorDate, setCursorDate] = useState(() => new Date(`${today}T12:00:00`));

  const setOf = (rows: Mark[], uid: string) => new Set(rows.filter((r) => r.habit_id === habit.id && r.user_id === uid).map((r) => r.day));
  const meDone = setOf(checkins, me.id), meFrozen = setOf(freezes, me.id);
  const pDone = partner ? setOf(checkins, partner.id) : new Set<string>();
  const pFrozen = partner ? setOf(freezes, partner.id) : new Set<string>();

  let done: Set<string>, frozen: Set<string>;
  if (view === "pair") {
    done = new Set([...meDone].filter((d) => pDone.has(d)));
    frozen = new Set([...new Set([...meDone, ...meFrozen])].filter((d) => (pDone.has(d) || pFrozen.has(d)) && !done.has(d)));
  } else if (view === "partner") { done = pDone; frozen = pFrozen; } else { done = meDone; frozen = meFrozen; }

  const streak = computeStreak(schedule, done, frozen, today);
  const pairStreak = view === "pair" ? computePairStreak(schedule, meDone, pDone, meFrozen, pFrozen, today) : null;
  const current = pairStreak ?? streak.current;
  const start = startDay(habit.created_at, done);
  const trend = periodTrend(schedule, done, today, 30, start);
  const bars = weekBars(schedule, done, today, 12, start);
  const wdStats = weekdayStats(schedule, done, today, 90, start);
  const { best: bestDay, weakest: weakDay } = bestAndWeakest(wdStats);
  const since = daysSinceLast(done, today);
  const avgWeek = averagePerWeek(done, today, 8, start);
  const goalPerWeek = kind === "count" ? schedule.per_week ?? 1 : kind === "days" ? (schedule.week_days ?? []).length : 7;
  const medal = pairStreak !== null || streak.unit === "days" ? milestoneProgress(current) : null;
  const numbers = habit.target_value && view !== "pair"
    ? numberStats(progress.filter((r) => r.habit_id === habit.id && r.user_id === (view === "partner" ? partner?.id : me.id)), habit.target_value)
    : null;
  const label = scheduleLabel(schedule);
  const lastText = since === null ? tr("hd.lastNever") : since === 0 ? tr("hd.lastToday") : since === 1 ? tr("hd.lastYesterday") : tr("hd.lastAgo", { n: since });
  const fmt = (n: number) => new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 1 }).format(n);
  const insights: string[] = [];
  if (bestDay !== null) insights.push(tr("hd.insightBest", { day: WEEKDAY_NAMES[bestDay], rate: wdStats[bestDay].rate ?? 0 }));
  if (weakDay !== null) insights.push(tr("hd.insightWeak", { day: WEEKDAY_NAMES[weakDay], made: wdStats[weakDay].made, planned: wdStats[weakDay].planned }));
  if (kind !== "count" && since !== null && since >= 3 && since <= 30) insights.push(tr("hd.insightGap", { n: since }));
  if (insights.length === 0) insights.push(start !== null && wdStats.some((w) => w.rate !== null) ? tr("hd.insightSteady") : tr("hd.insightNone"));

  const getPastIso = (daysAgo: number) => {
    const d = new Date(`${today}T12:00:00`);
    d.setDate(d.getDate() - daysAgo);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const yesterdayIso = getPastIso(1);
  const activeUserId = view === "partner" ? partner?.id : me.id;
  const canInteract = onToggleDay && view !== "pair" && activeUserId;

  // Генерация дней для календарного месяца
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const monthName = new Intl.DateTimeFormat(currentLocale(), { month: "long", year: "numeric" }).format(cursorDate);

  const prevMonth = () => setCursorDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCursorDate(new Date(year, month + 1, 1));

  // Получаем дни месяца с отступами для правильного выравнивания по дням недели
  const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7; // Пн = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  
  const calendarDays = [];
  for (let i = 0; i < firstDayIndex; i++) {
    calendarDays.push(null); // пустые ячейки для выравнивания
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const mStr = String(month + 1).padStart(2, "0");
    const dStr = String(d).padStart(2, "0");
    calendarDays.push(`${year}-${mStr}-${dStr}`);
  }

  return (
    <div className="hd" style={{ "--hc": hue } as React.CSSProperties}>
      <div className="hd-head flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="hd-icon"><HabitIcon id={habit.icon} size={22} /></span>
          <div>
            <p className="font-medium text-sm">{habit.title}</p>
            <p className="text-xs text-ink-faint">{habit.scope === "shared" ? tr("habit-detail.5") : habit.owner_id === me.id ? tr("habit-detail.6") : tr("habit-detail.7", { name: partner?.name })}{label ? ` · ${label}` : tr("habit-detail.8")}</p>
          </div>
        </div>

        {/* Кнопки управления: общая статистика, вчера/позавчера, заморозка */}
        <div className="flex flex-wrap items-center gap-2">
          {onOpenGlobalStats && (
            <button
              type="button"
              onClick={onOpenGlobalStats}
              className="px-3 py-1.5 text-xs rounded-xl bg-accent-50 text-accent-700 hover:bg-accent-100 font-medium flex items-center gap-1.5 transition-all border border-accent-200"
            >
              <BarChart2 size={13} /> {tr("habit-detail.9")}
            </button>
          )}
          {canInteract && (
            <>
              <button
                type="button"
                onClick={() => onToggleDay(habit.id, activeUserId, yesterdayIso)}
                className={cn("px-2.5 py-1 text-xs rounded-lg border transition-all", done.has(yesterdayIso) ? "bg-accent-600 text-white border-accent-600" : "bg-sand-100 hover:bg-sand-200 border-sand-300")}
              >
                {done.has(yesterdayIso) ? tr("habit-detail.10") : tr("habit-detail.11")}
              </button>
            </>
          )}
        </div>
      </div>

      {views.length > 1 && (
        <div className="hb-segment hd-tabs mt-3" role="tablist" aria-label={tr("habit-detail.12")}>
          {views.map((v) => <button key={v.key} role="tab" aria-selected={view === v.key} className={view === v.key ? "active" : ""} onClick={() => setView(v.key)}>{v.label}</button>)}
        </div>
      )}

      {/* Главное: серия, как идут дела по сравнению с прошлым периодом, ритм и последняя отметка */}
      <div className="hd-tiles my-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-sand-200 bg-sand-100/60 p-3">
          <small className="block text-[11px] text-ink-faint">{tr("hd.streak")}</small>
          <div className="flex items-baseline gap-1.5"><strong className="text-2xl font-bold">{current}</strong><span className="text-xs text-ink-soft">{pairStreak !== null || streak.unit === "days" ? dayWord(current) : weekWord(current)}</span></div>
          <span className="block text-xs text-ink-faint">{tr("hd.streakRecord", { n: pairStreak !== null ? Math.max(current, computeStreak(schedule, done, frozen, today).best) : streak.best })}</span>
          {medal && (
            <span className="mt-1.5 block" title={tr("hd.toMedal", { next: medal.next, left: medal.left })}>
              <span className="block h-1.5 overflow-hidden rounded-full bg-sand-200"><span className="block h-full rounded-full bg-accent-600" style={{ width: `${Math.max(6, medal.percent)}%` }} /></span>
              <span className="mt-0.5 block text-[11px] text-ink-faint">{tr("hd.toMedal", { next: medal.next, left: medal.left })}</span>
            </span>
          )}
        </div>
        <div className="rounded-xl border border-sand-200 bg-sand-100/60 p-3">
          <small className="block text-[11px] text-ink-faint">{tr("hd.rate30")}</small>
          <strong className="text-2xl font-bold">{trend.current}%</strong>
          <span className={cn("mt-0.5 block text-xs leading-snug", trend.delta === null ? "text-ink-faint" : trend.delta > 0 ? "text-success" : trend.delta < 0 ? "text-danger" : "text-ink-soft")}>
            {trend.delta === null ? tr("hd.trendNew") : `${trend.delta > 0 ? "▲ " : trend.delta < 0 ? "▼ " : ""}${trend.delta === 0 ? tr("hd.trendSame") : tr(trend.delta > 0 ? "hd.trendUp" : "hd.trendDown", { n: Math.abs(trend.delta) })}`}
          </span>
        </div>
        <div className="rounded-xl border border-sand-200 bg-sand-100/60 p-3">
          <small className="block text-[11px] text-ink-faint">{tr("hd.perWeek")}</small>
          <strong className="text-2xl font-bold">{fmt(avgWeek)}</strong>
          <span className="block text-xs text-ink-faint">{tr("hd.perWeekOf", { n: goalPerWeek })}</span>
        </div>
        <div className="rounded-xl border border-sand-200 bg-sand-100/60 p-3">
          <small className="block text-[11px] text-ink-faint">{tr("hd.last")}</small>
          <strong className="text-lg font-bold leading-tight">{lastText}</strong>
          <span className="block text-xs text-ink-faint">{tr("habit-detail.19")}: {done.size}</span>
        </div>
      </div>

      <section className="mb-4 rounded-xl bg-accent-50/70 p-3.5" aria-label={tr("hd.insights")}>
        <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-accent-700">{tr("hd.insights")}</h4>
        <ul className="space-y-1 text-sm text-ink">{insights.map((line) => <li key={line}>{line}</li>)}</ul>
      </section>

      {numbers && numbers.activeDays > 0 && (
        <section className="mb-4 rounded-xl border border-sand-200 p-3.5" aria-label={tr("hd.num.title")}>
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-soft">{tr("hd.num.title")}{habit.unit ? `, ${habit.unit}` : ""}</h4>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-[11px] text-ink-faint">{tr("hd.num.total")}</dt><dd className="font-bold">{fmt(numbers.total)}</dd></div>
            <div><dt className="text-[11px] text-ink-faint">{tr("hd.num.avg")}</dt><dd className="font-bold">{fmt(numbers.average)}</dd></div>
            <div><dt className="text-[11px] text-ink-faint">{tr("hd.num.record")}</dt><dd className="font-bold">{numbers.record ? fmt(numbers.record.value) : "—"}{numbers.record && <span className="block text-[11px] font-normal text-ink-faint">{shortDate(numbers.record.day)}</span>}</dd></div>
            <div><dt className="text-[11px] text-ink-faint">{tr("hd.num.hits")}</dt><dd className="font-bold">{tr("hd.num.hitsOf", { hit: numbers.hitDays, days: numbers.activeDays })}</dd></div>
          </dl>
        </section>
      )}

      {/* УДОБНЫЙ КАЛЕНДАРЬ МЕСЯЦА С ЛИСТАНИЕМ */}
      <div className="p-4 rounded-2xl bg-paper border border-sand-200 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-soft capitalize">{monthName}</h4>
          <div className="flex items-center gap-1">
            <button type="button" onClick={prevMonth} className="p-1 rounded-lg hover:bg-sand-100 text-ink-soft border border-sand-200"><ChevronLeft size={16} /></button>
            <button type="button" onClick={nextMonth} className="p-1 rounded-lg hover:bg-sand-100 text-ink-soft border border-sand-200"><ChevronRight size={16} /></button>
          </div>
        </div>

        {/* Дни недели */}
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-ink-faint pb-1">
          {WEEKDAY_SHORT.map((d) => <span key={d}>{d}</span>)}
        </div>

        {/* Сетка дней месяца */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((iso, idx) => {
            if (!iso) return <div key={`empty-${idx}`} />;
            const isDone = done.has(iso);
            const isFrozen = frozen.has(iso) || (isScheduled(schedule, iso) && isAutoFrozen(done, iso, today));
            const isToday = iso === today;

            return (
              <button
                key={iso}
                type="button"
                disabled={!canInteract}
                onClick={() => canInteract && onToggleDay(habit.id, activeUserId, iso)}
                title={`${iso}: ${isDone ? tr("habit-detail.22") : isFrozen ? tr("habit-detail.23") : tr("habit-detail.24")}${tr("habit-detail.21")}`}
                className={cn(
                  "h-9 rounded-xl flex flex-col items-center justify-center text-xs font-semibold transition-all border relative",
                  isDone ? "bg-accent-600 text-white border-accent-600 shadow-xs" :
                  isFrozen ? "bg-blue-400 text-white border-blue-400" :
                  "bg-sand-100/80 hover:bg-sand-100 text-ink border-sand-200",
                  isToday && "ring-2 ring-accent-600 ring-offset-1"
                )}
              >
                <span>{Number(iso.slice(8))}</span>
                {isDone && <span className="absolute bottom-0.5 text-[8px]">✓</span>}
                {isFrozen && <span className="absolute bottom-0.5 text-[8px]">❄</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="hd-charts mt-5 grid grid-cols-1 gap-5 border-t border-sand-200 pt-4 sm:grid-cols-2">
        <div>
          <h4 className="hd-title mb-2 text-xs font-semibold text-ink-soft">{tr("hd.weeksTitle")}</h4>
          <div className="relative flex h-24 items-end gap-1" role="img" aria-label={tr("hd.weeksTitle")}>
            <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-sand-300" aria-hidden />
            <span className="pointer-events-none absolute right-0 top-0 -translate-y-full text-[10px] text-ink-faint" aria-hidden>{tr("hd.plan")} {goalPerWeek}</span>
            {bars.map((w) => (
              <div key={w.start} className="flex h-full flex-1 flex-col items-center justify-end" title={tr("habit-detail.27", { v: shortDate(w.start), count: w.made })}>
                <span style={{ height: w.lived ? `${Math.max(w.rate, w.made > 0 ? 6 : 0)}%` : "0%" }} className={cn("w-full rounded-t-xs transition-all", w.rate >= 100 ? "bg-accent-600" : "bg-accent-300", !w.lived && "hidden")} />
                {w.lived && w.made === 0 && <span className="h-0.5 w-full bg-sand-300" />}
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1 text-[10px] text-ink-faint">{bars.map((w, i) => <span key={w.start} className="flex-1 text-center">{i % 2 === 0 || bars.length < 8 ? shortDate(w.start).split(" ")[0] : ""}</span>)}</div>
        </div>
        <div>
          <h4 className="hd-title mb-2 text-xs font-semibold text-ink-soft">{tr("hd.weekdayTitle")}</h4>
          <div className="flex h-24 items-end gap-1.5" role="img" aria-label={tr("hd.weekdayTitle")}>
            {wdStats.map((w, i) => (
              <div key={WEEKDAY_SHORT[i]} className="flex h-full flex-1 flex-col items-center justify-end" title={w.rate === null ? `${WEEKDAY_SHORT[i]}: ${tr("hd.noData")}` : `${WEEKDAY_SHORT[i]}: ${w.made}/${w.planned} (${w.rate}%)`}>
                {w.rate === null
                  ? <span className="h-0.5 w-full border-t border-dashed border-sand-300" />
                  : <span style={{ height: `${Math.max(w.rate, 4)}%` }} className={cn("w-full rounded-t-xs transition-all", i === bestDay ? "bg-accent-600" : i === weakDay ? "bg-danger/70" : "bg-accent-300")} />}
                <em className="mt-1 text-[10px] not-italic text-ink-faint">{w.rate === null ? "·" : `${w.rate}`}</em>
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1.5 text-[10px] text-ink-faint">{WEEKDAY_SHORT.map((d) => <span key={d} className="flex-1 text-center">{d}</span>)}</div>
        </div>
      </div>
    </div>
  );
}
