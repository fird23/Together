"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Flame, Plus, Sparkles } from "lucide-react";
import { Illustration } from "@/components/ui/illustrations";
import { ConfettiBurst } from "@/components/ui/confetti";
import { HabitDetail } from "@/components/habits/habit-detail";
import { HabitEditModal, HabitStyleFields, emptyDraft, scheduleColumns, targetColumns, validateDraft, type HabitDraft } from "@/components/habits/habit-form";
import { HabitProgressModal } from "@/components/habits/habit-progress-modal";
import { dueToday } from "@/utils/habit-stats";
import { featureOn } from "@/utils/features";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { deleteHabitRow, insertHabit, loadHabitData, saveHabitProgress, setHabitCheckin, updateHabitRow, type Checkin, type Freeze, type Habit, type Progress } from "@/services/habits";
import { useRealtime } from "@/hooks/use-realtime";
import { Modal } from "@/components/ui/modal";
import { HabitStreakCard } from "@/components/habits/habit-streak-card";
import { HabitStatsPanel } from "@/components/habits/habit-stats-panel";
import { HabitWeekStrip } from "@/components/habits/habit-week-strip";
import { dayProgress, overallStreak, pairOverallStreak } from "@/utils/habit-overview";
import { useLoad } from "@/hooks/use-load";
import { HabitRow } from "@/components/habits/habit-row";
import { ProgressRing } from "@/components/habits/habit-rings";
import { setOf } from "@/components/habits/habit-helpers";
import { todayISO } from "@/utils/days";


import { tr, currentLocale } from "@/lib/i18n/tr";
import { LoadingState } from "@/components/ui/spinner";
import { lastDbFailure } from "@/lib/errors";
import { useConfirm } from "@/hooks/use-confirm";
export function HabitsView({ compact = false }: { compact?: boolean }) {
  const { couple, profile, partner } = useWorkspace();
  const { confirm, confirmDialog } = useConfirm();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [freezes, setFreezes] = useState<Freeze[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [progressModal, setProgressModal] = useState<{ habit: Habit; day: string } | null>(null);
  const [celebrate, setCelebrate] = useState<{ kind: "first" | "all"; id: number } | null>(null);
  const celebrateSeq = useRef(0);
  const [draft, setDraft] = useState<HabitDraft>(emptyDraft);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [detail, setDetail] = useState<Habit | null>(null);
  const [tab, setTab] = useState<"today" | "stats">("today");
  const [filter, setFilter] = useState<"today" | "all">("today");
  const [showAdd, setShowAdd] = useState(false);
  const [selectedDay, setSelectedDay] = useState(() => todayISO());
  const [weekOffset, setWeekOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const today = todayISO();

  const load = useCallback(async (silent = false) => {
    if (!couple || !profile) return;
    if (!silent) setLoading(true);
    setError("");
    const data = await loadHabitData(couple.id);
    if (data.failed) { setError(tr("habits-view.1")); setLoading(false); return; }
    if (data.marksFailed) setError(tr("habits-view.2"));
    setHabits(data.habits);
    setCheckins(data.checkins);
    setFreezes(data.freezes);
    setProgress(data.progress);
    setLoading(false);
  }, [couple, profile]);

  useLoad(load);
  useRealtime("habits", () => load(true), { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });
  useRealtime("habit_checkins", () => load(true), { enabled: Boolean(couple) });
  useRealtime("habit_freezes", () => load(true), { enabled: Boolean(couple) });
  useRealtime("habit_progress", () => load(true), { enabled: Boolean(couple) });

  const progressMap = useMemo(() => new Map(progress.map((p) => [`${p.habit_id}:${p.user_id}:${p.day}`, p.value])), [progress]);
  const todayDone = useMemo(() => new Set(checkins.filter((c) => c.day === today).map((c) => `${c.habit_id}:${c.user_id}`)), [checkins, today]);

  const createHabit = async (event: FormEvent) => {
    event.preventDefault();
    if (!couple || !profile || saving) return;
    const submitted = { ...draft, title: draft.title.trim() };
    const problem = validateDraft(submitted);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError("");
    try {
      const saved = await insertHabit({
        couple_id: couple.id, owner_id: submitted.scope === "personal" ? profile.id : null,
        scope: submitted.scope, title: submitted.title, color: submitted.color, icon: submitted.icon,
        ...scheduleColumns(submitted), ...(submitted.kind === "number" ? targetColumns(submitted) : {}),
      });
      if (!saved) {
        setError(lastDbFailure(submitted.kind === "number" ? tr("habits-view.3") : tr("habits-view.4"), tr("habits-view.4")));
        return;
      }
      // Сбрасываем черновик до обновления списка, чтобы следующее открытие формы было пустым.
      setDraft(emptyDraft());
      setShowAdd(false);
      await load();
    } catch {
      setError(tr("habits-view.5"));
    } finally {
      setSaving(false);
    }
  };

  /** Конфетти за первую отметку дня и за все привычки дня (только для своих отметок за сегодня). */
  const celebrateFor = (habitId: string, userId: string, dayStr: string) => {
    if (userId !== profile?.id || dayStr !== today) return;
    const mineIds = habits.filter((h) => (h.scope === "shared" || h.owner_id === userId) && dueToday(h, setOf(checkins, h.id, userId), today).due).map((h) => h.id);
    const before = mineIds.filter((id) => todayDone.has(`${id}:${userId}`)).length;
    if (!mineIds.includes(habitId)) return;
    celebrateSeq.current += 1;
    if (before + 1 === mineIds.length) setCelebrate({ kind: "all", id: celebrateSeq.current });
    else if (before === 0) setCelebrate({ kind: "first", id: celebrateSeq.current });
  };

  const toggleDayCheck = async (habitId: string, userId: string, dayStr: string) => {
    const habit = habits.find((h) => h.id === habitId);
    // Привычка с нормой отмечается числом, а не галочкой: открываем ввод числа
    if (habit?.target_value) { setDetail(null); setProgressModal({ habit, day: dayStr }); return; }
    const isChecked = checkins.some((c) => c.habit_id === habitId && c.user_id === userId && c.day === dayStr);
    setError("");
    if (isChecked) {
      const removed = await setHabitCheckin(habitId, userId, dayStr, false);
      if (!removed) setError(tr("habits-view.6"));
      else setCheckins((old) => old.filter((c) => !(c.habit_id === habitId && c.user_id === userId && c.day === dayStr)));
    } else {
      const added = await setHabitCheckin(habitId, userId, dayStr, true);
      if (!added) setError(tr("habits-view.7"));
      else {
        celebrateFor(habitId, userId, dayStr);
        setCheckins((old) => [...old, { habit_id: habitId, user_id: userId, day: dayStr }]);
      }
    }
  };

  /** Сохраняет число за день: база сама ставит или снимает отметку «выполнено» по норме. */
  const saveProgress = async (habit: Habit, dayStr: string, value: number) => {
    if (!profile) return;
    const reached = await saveHabitProgress(habit.id, dayStr, value);
    const same = (r: { habit_id: string; user_id: string; day: string }) => r.habit_id === habit.id && r.user_id === profile.id && r.day === dayStr;
    const wasDone = checkins.some(same);
    setProgress((old) => (value > 0 ? [...old.filter((r) => !same(r)), { habit_id: habit.id, user_id: profile.id, day: dayStr, value }] : old.filter((r) => !same(r))));
    setCheckins((old) => (reached ? [...old.filter((r) => !same(r)), { habit_id: habit.id, user_id: profile.id, day: dayStr }] : old.filter((r) => !same(r))));
    if (reached && !wasDone) celebrateFor(habit.id, profile.id, dayStr);
  };

  const yesterday = (() => { const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - 1); return todayISO(d); })();

  const saveEdit = async (id: string, d: HabitDraft) => {
    const hadTarget = Boolean(habits.find((h) => h.id === id)?.target_value);
    await updateHabitRow(id, { title: d.title.trim(), color: d.color, icon: d.icon, ...scheduleColumns(d), ...(d.kind === "number" || hadTarget ? targetColumns(d) : {}) });
    await load(true);
  };

  const remove = async (habit: Habit) => {
    if (!(await confirm({ title: tr("habits-view.8", { title: habit.title }) }))) return;
    const removed = await deleteHabitRow(habit.id);
    if (!removed) setError(tr("habits-view.9")); else await load();
  };

  if (!couple || !profile) return null;
  if (!featureOn(couple, "habits")) return null;

  const partnerName = partner?.display_name ?? tr("couple-hero.7");
  const shared = habits.filter((h) => h.scope === "shared");
  const mine = habits.filter((h) => h.scope === "personal" && h.owner_id === profile.id);
  const theirs = partner ? habits.filter((h) => h.scope === "personal" && h.owner_id === partner.id) : [];
  const visibleCount = shared.length + mine.length + theirs.length;

  const myDays = new Set(checkins.filter((c) => c.user_id === profile.id).map((c) => c.day));
  const partnerDays = partner ? new Set(checkins.filter((c) => c.user_id === partner.id).map((c) => c.day)) : null;
  const overall = overallStreak(myDays, today);
  const partnerOverall = partnerDays ? overallStreak(partnerDays, today) : null;
  const pair = partnerDays ? pairOverallStreak(myDays, partnerDays, today) : 0;

  const day = selectedDay;
  const isToday = day === today;
  const dayDone = new Set(checkins.filter((c) => c.day === day).map((c) => `${c.habit_id}:${c.user_id}`));
  const myMarks = new Set(checkins.filter((c) => c.user_id === profile.id).map((c) => `${c.habit_id}:${c.day}`));
  const progressOn = (iso: string) => dayProgress(habits, profile.id, myMarks, iso);
  const dayStat = progressOn(day);
  const labelFor = (iso: string) => (iso === today ? tr("calendar-toolbar.3") : iso === yesterday ? tr("habits-view.10") : new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)));
  const dayLabel = labelFor(day);

  const renderRow = (habit: Habit) => (
    <HabitRow
      key={habit.id} habit={habit} profile={profile} partner={partner} partnerName={partnerName} day={day} today={today}
      dayDone={dayDone} checkins={checkins} freezes={freezes} progressMap={progressMap}
      onDetail={setDetail} onEdit={setEditing} onRemove={(h) => void remove(h)}
      onProgress={(h, d) => setProgressModal({ habit: h, day: d })} onToggle={(id, uid, d) => void toggleDayCheck(id, uid, d)}
    />
  );

  /** Фильтр «На день» оставляет то, что запланировано на выбранный день или уже отмечено; невыполненные идут первыми. */
  const ownerOf = (h: Habit) => (h.scope === "personal" && h.owner_id !== profile.id ? partner : profile);
  const isDone = (h: Habit) => { const o = ownerOf(h); return !!o && dayDone.has(`${h.id}:${o.id}`); };
  const isDue = (h: Habit) => { const o = ownerOf(h); return dueToday(h, o ? setOf(checkins, h.id, o.id) : new Set<string>(), day).due; };
  const visibleIn = (list: Habit[]) => {
    const shown = filter === "all" ? list : list.filter((h) => isDue(h) || isDone(h));
    return [...shown].sort((a, b) => Number(isDone(a)) - Number(isDone(b)));
  };

  const groups = [
    { key: "shared", label: tr("habit-detail.4"), list: shared },
    { key: "mine", label: tr("calendar-toolbar.8"), list: mine },
    { key: "theirs", label: tr("habits-view.11", { partnerName }), list: theirs },
  ].map((g) => ({ ...g, shown: visibleIn(g.list) })).filter((g) => g.list.length > 0);
  const shownTotal = groups.reduce((n, g) => n + g.shown.length, 0);

  const dayCard = (
    <section className="hx-daycard" aria-label={tr("birthday-form.17")}>
      <div className="hx-daycard-top">
        <ProgressRing done={dayStat.done} total={dayStat.total} />
        <div className="hx-hero-text">
          <span>{dayLabel}</span>
          <strong>{dayStat.total === 0 ? tr("habits-view.12") : dayStat.done === dayStat.total ? tr("habits-view.13") : tr("habits-view.14", { v: dayStat.total - dayStat.done })}</strong>
          {!isToday && <small className="hx-past">{tr("habits-view.15")}</small>}
          {compact && overall.current > 0 && <small className="hx-hero-streak"><Flame size={12} aria-hidden /> {tr("habits-view.16", { current: overall.current })}</small>}
        </div>
        <button type="button" className="hx-add" onClick={() => setShowAdd(true)}><Plus size={16} aria-hidden /><span>{tr("habits-view.17")}</span></button>
      </div>
      {!compact && <HabitWeekStrip today={today} selected={day} onSelect={setSelectedDay} weekOffset={weekOffset} onWeekOffset={(n) => { setWeekOffset(n); if (n === 0) setSelectedDay(today); }} progress={progressOn} />}
    </section>
  );

  const listCard = (
    <section className="hx-list-card" aria-label={tr("habits-view.18")}>
      {visibleCount > 0 && (
        <div className="hx-filter" role="radiogroup" aria-label={tr("habits-view.19")}>
          <button type="button" role="radio" aria-checked={filter === "today"} className={filter === "today" ? "on" : ""} onClick={() => setFilter("today")}>{isToday ? tr("habits-view.20") : tr("habits-view.21")}</button>
          <button type="button" role="radio" aria-checked={filter === "all"} className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>{tr("calendar-toolbar.7")}</button>
        </div>
      )}
      {loading ? (
        <LoadingState label={tr("habits-view.22")} className="justify-center" />
      ) : visibleCount === 0 ? (
        <div className="hx-empty">
          <Illustration kind="habits" />
          <p>{tr("habits-view.23")}</p>
          <button type="button" className="hx-add solid" onClick={() => setShowAdd(true)}><Plus size={16} aria-hidden />{tr("habits-view.24")}</button>
        </div>
      ) : shownTotal === 0 ? (
        <p className="hx-empty">{tr("habits-view.25")} <button type="button" className="hx-link" onClick={() => setFilter("all")}>{tr("habits-view.26")}</button></p>
      ) : (
        groups.filter((g) => g.shown.length > 0).map((g) => {
          const doneIn = g.shown.filter(isDone).length;
          return (
            <div key={g.key} className="hx-group">
              <h3>{g.label}<span>{doneIn}/{g.shown.length}</span></h3>
              <ul>{g.shown.map(renderRow)}</ul>
            </div>
          );
        })
      )}
      {compact && visibleCount > 0 && <Link href="/habits" className="hx-more">{tr("habits-view.27")} <ChevronRight size={15} aria-hidden /></Link>}
    </section>
  );

  return (
    <div className={compact ? "habits-embedded" : "hx-page"}>
      {!compact && <Link href="/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-ink"><ArrowLeft size={16} /> {tr("invite-view.10")}</Link>}
      {!compact && (
        <header className="mb-5 sm:mb-6">
          <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-accent-600"><Sparkles size={14} /> {tr("habits-view.28")}</p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-5xl">{tr("dashboard-view.10")}</h1>
        </header>
      )}

      {error && <p role="alert" className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      <div className={compact ? "hx-compact" : "hx-stack"}>
        {!compact && <HabitStreakCard current={overall.current} best={overall.best} meName={profile.display_name} partner={partner && partnerOverall ? { name: partnerName, current: partnerOverall.current } : null} pair={pair} />}
        {!compact && (
          <div className="hx-seg hx-tabs" role="tablist" aria-label={tr("habits-view.29")}>
            <button role="tab" aria-selected={tab === "today"} className={tab === "today" ? "on" : ""} onClick={() => setTab("today")}>{tr("feature-settings.1")}</button>
            <button role="tab" aria-selected={tab === "stats"} className={tab === "stats" ? "on" : ""} onClick={() => setTab("stats")}>{tr("admin-overview.9")}</button>
          </div>
        )}
        {(compact || tab === "today") ? (<>{dayCard}{listCard}</>) : (
          <HabitStatsPanel habits={habits} checkins={checkins} freezes={freezes} meId={profile.id} partner={partner ? { id: partner.id, name: partnerName } : null} today={today} />
        )}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={tr("habits-view.30")}>
        <form onSubmit={createHabit} className="space-y-5" noValidate>
          <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={70} placeholder={tr("habits-view.31")} aria-label={tr("habit-form.38")} className="hb-input" autoFocus />
          <div className="hb-segment" role="radiogroup" aria-label={tr("habits-view.32")}>
            <button type="button" role="radio" aria-checked={draft.scope === "shared"} className={draft.scope === "shared" ? "active" : ""} onClick={() => setDraft({ ...draft, scope: "shared" })}>{tr("habits-view.33")}</button>
            <button type="button" role="radio" aria-checked={draft.scope === "personal"} className={draft.scope === "personal" ? "active" : ""} onClick={() => setDraft({ ...draft, scope: "personal" })}>{tr("habits-view.34")}</button>
          </div>
          <p className="hb-muted hb-caption">{draft.scope === "shared" ? tr("habits-view.35") : tr("habits-view.36")}</p>
          <HabitStyleFields draft={draft} onChange={(patch) => setDraft({ ...draft, ...patch })} disabled={saving} />
          <div className="flex justify-end gap-3">
            <button type="button" className="hx-cancel" onClick={() => { setShowAdd(false); setDraft(emptyDraft()); setError(""); }} disabled={saving}>{tr("avatar-picker.8")}</button>
            <button disabled={saving || !draft.title.trim()} className="hb-submit">{saving ? tr("habits-view.37") : tr("album-preview.4")}</button>
          </div>
        </form>
      </Modal>

      <HabitDetail
        habit={detail}
        checkins={checkins}
        freezes={freezes}
        progress={progress}
        me={{ id: profile.id, name: tr("memories-card.7") }}
        partner={partner ? { id: partner.id, name: partnerName } : null}
        onClose={() => setDetail(null)}
        onToggleDay={toggleDayCheck}
        onOpenGlobalStats={() => { setDetail(null); setTab("stats"); }}
      />

      <HabitProgressModal
        habit={progressModal ? { ...progressModal.habit, target_value: Number(progressModal.habit.target_value) } : null}
        dayLabel={progressModal ? labelFor(progressModal.day) : ""}
        current={progressModal ? progressMap.get(`${progressModal.habit.id}:${profile.id}:${progressModal.day}`) ?? 0 : 0}
        onClose={() => setProgressModal(null)}
        onSave={(v) => (progressModal ? saveProgress(progressModal.habit, progressModal.day, v) : Promise.resolve())}
      />

      <HabitEditModal habit={editing} onClose={() => setEditing(null)} onSave={async (d) => { if (editing) await saveEdit(editing.id, d); }} />
      {celebrate && <ConfettiBurst key={celebrate.id} kind={celebrate.kind} onDone={() => setCelebrate(null)} />}
      {confirmDialog}
    </div>
  );
}
