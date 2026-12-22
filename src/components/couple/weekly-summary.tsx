"use client";

import { useCallback, useState } from "react";
import { CheckCheck, GripVertical, Heart, ListChecks, RotateCcw, Target } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MoodIcon } from "@/components/mood/mood-icons";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWeeklyLayout } from "@/hooks/use-weekly-layout";
import { SIZES, dropTile, isWeeklyDefault, resetWeeklyLayout, setTileSize, type TileId, type TileSize } from "@/lib/weekly-layout-store";
import { loadWeekData } from "@/services/insights";
import { loadMoodsSince } from "@/services/moods";
import { addDays, todayISO } from "@/utils/days";
import { featureOn } from "@/utils/features";
import { cn } from "@/utils/cn";
import { useLoad } from "@/hooks/use-load";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
import { LoadingState } from "@/components/ui/spinner";
type Stats = {
  habitPct: { me: number; partner: number } | null;
  todos: { me: number; partner: number };
  gratitude: { me: number; partner: number };
  moods: { me: Record<string, string>; partner: Record<string, string> };
};

function Bar({ label, value }: { label: string; value: number }) {
  return <div className="ws-bar"><span>{label}</span><i><b style={{ width: `${value}%` }} /></i><em>{value}%</em></div>;
}
function Pair({ me, partnerValue, partnerName }: { me: number; partnerValue: number; partnerName: string }) {
  return <p className="ws-pair"><span><b>{me}</b> {tr("hero-photo-settings.6")}</span><span><b>{partnerValue}</b> {partnerName}</span></p>;
}

const SIZE_LABEL: Record<TileSize, string> = lazyI18n(() => ({ compact: tr("weekly-summary.1"), normal: tr("weekly-summary.2") }));

/** Плитка итога недели: в режиме настройки её можно перетащить за ручку (мышью, пальцем или с клавиатуры). */
function SortableTile({ id, label, editing, className, children }: { id: TileId; label: string; editing: boolean; className: string; children: (grip: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !editing });
  const grip = editing ? (
    <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} className="ws-grip" aria-label={tr("weekly.dragLabel", { label })}>
      <GripVertical size={18} aria-hidden />
    </button>
  ) : null;
  return (
    <div ref={setNodeRef} className={cn(className, isDragging && "is-dragging")} style={{ transform: CSS.Transform.toString(transform ? { ...transform, scaleX: 1, scaleY: 1 } : null), transition, zIndex: isDragging ? 5 : undefined }}>
      {children(grip)}
    </div>
  );
}

const weekday = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { weekday: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** Итоги последних 7 дней: привычки, дела, настроение и благодарности у вас обоих. */
export function WeeklySummary({ editing = false }: { editing?: boolean }) {
  const { couple, profile, partner } = useWorkspace();
  const layout = useWeeklyLayout();
  const [stats, setStats] = useState<Stats | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const days = Array.from({ length: 7 }, (_, i) => addDays(todayISO(), i - 6));

  const load = useCallback(async () => {
    if (!couple || !profile) return;
    const from = addDays(todayISO(), -6);
    const meId = profile.id, pId = partner?.id ?? "";
    const [week, moodRows] = await Promise.all([loadWeekData(couple.id, from), loadMoodsSince(couple.id, from)]);
    const { habits, marks } = week;
    let habitPct: Stats["habitPct"] = null;
    if (habits.length) {
      // План недели у каждой привычки: каждый день = 7, выбранные дни = их число, «N в неделю» = N.
      const planOf = (h: { week_days?: number[] | null; per_week?: number | null }) => (h.per_week ? h.per_week : h.week_days?.length ? h.week_days.length : 7);
      const pct = (uid: string) => {
        const mine = habits.filter((h) => h.scope === "shared" || h.owner_id === uid);
        if (!uid || !mine.length) return 0;
        let planned = 0, made = 0;
        for (const h of mine) {
          const plan = planOf(h);
          const doneDays = new Set(marks.filter((m) => m.user_id === uid && m.habit_id === h.id).map((m) => m.day)).size;
          planned += plan; made += Math.min(plan, doneDays);
        }
        return Math.round((made / planned) * 100);
      };
      habitPct = { me: pct(meId), partner: pct(pId) };
    }
    const count = (rows: { [k: string]: unknown }[] | null, key: string, uid: string) => (rows ?? []).filter((r) => r[key] === uid).length;
    const moodMap = (uid: string) => Object.fromEntries(moodRows.filter((m) => m.user_id === uid).map((m) => [m.day as string, m.mood as string]));
    setStats({
      habitPct,
      todos: { me: count(week.todos, "done_by", meId), partner: count(week.todos, "done_by", pId) },
      gratitude: { me: count(week.gratitude, "user_id", meId), partner: count(week.gratitude, "user_id", pId) },
      moods: { me: moodMap(meId), partner: moodMap(pId) },
    });
  }, [couple, profile, partner]);
  useLoad(load);

  if (!couple || !profile) return null;
  if (!stats) return <LoadingState label={tr("weekly-summary.4")} />;
  const partnerName = partner?.display_name ?? tr("couple-hero.7");

  const tiles: Partial<Record<TileId, { label: string; body: React.ReactNode }>> = {};
  if (featureOn(couple, "habits") && stats.habitPct) {
    tiles.habits = { label: tr("feature-settings.1"), body: <><h3><Target size={15} /> {tr("feature-settings.1")}</h3><Bar label={tr("memories-card.7")} value={stats.habitPct.me} /><Bar label={partnerName} value={stats.habitPct.partner} /></> };
  }
  if (featureOn(couple, "todos")) {
    tiles.todos = { label: tr("weekly-summary.5"), body: <><h3><ListChecks size={15} /> {tr("weekly-summary.5")}</h3><p className="ws-big">{stats.todos.me + stats.todos.partner}</p><Pair me={stats.todos.me} partnerValue={stats.todos.partner} partnerName={partnerName} /></> };
  }
  if (featureOn(couple, "gratitude")) {
    tiles.gratitude = { label: tr("dashboard-view.22"), body: <><h3><Heart size={15} /> {tr("dashboard-view.22")}</h3><p className="ws-big">{stats.gratitude.me + stats.gratitude.partner}</p><Pair me={stats.gratitude.me} partnerValue={stats.gratitude.partner} partnerName={partnerName} /></> };
  }
  tiles.moods = {
    label: tr("dashboard-view.8"),
    body: (
      <>
        <h3><CheckCheck size={15} /> {tr("dashboard-view.8")}</h3>
        {([[tr("memories-card.7"), stats.moods.me], [partnerName, stats.moods.partner]] as const).map(([name, map]) => (
          <div className="ws-mood-row" key={name}>
            <span className="ws-mood-name">{name}</span>
            <span className="ws-mood-days">
              {days.map((d) => <span key={d} title={`${weekday(d)}: ${map[d] ? "" : tr("weekly-summary.6")}`}>{map[d] ? <MoodIcon mood={map[d]} size={22} /> : <i />}</span>)}
            </span>
          </div>
        ))}
        <div className="ws-mood-row"><span className="ws-mood-name" /><span className="ws-mood-days ws-days-label">{days.map((d) => <span key={d}>{weekday(d)}</span>)}</span></div>
      </>
    ),
  };
  const visible = layout.order.filter((id) => tiles[id]);
  const onDragEnd = (e: DragEndEvent) => { if (e.over) dropTile(e.active.id as TileId, e.over.id as TileId, visible); };

  return (
    <div className="weekly-summary dashboard-card">
      <p className="ws-range">{tr("weekly-summary.7", { v: days[0].slice(8), v2: days[0].slice(5, 7), v3: days[6].slice(8), v4: days[6].slice(5, 7) })}</p>
      {editing && (
        <div className="ws-edit-bar">
          <p>{tr("weekly.hint")}</p>
          <button type="button" onClick={resetWeeklyLayout} disabled={isWeeklyDefault(layout)}><RotateCcw size={14} /> {tr("bottom-nav-settings.13")}</button>
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={visible} strategy={rectSortingStrategy}>
          <div className="ws-grid">
            {visible.map((id) => {
              const size = layout.sizes[id];
              const tile = tiles[id]!;
              return (
                <SortableTile key={id} id={id} label={tile.label} editing={editing} className={cn("ws-tile", `ws-${size}`, id === "moods" && "ws-moods", editing && "is-editing")}>
                  {(grip) => (
                    <>
                      {tile.body}
                      {editing && (
                        <div className="ws-tools" role="group" aria-label={tr("weekly-summary.9", { label: tile.label })}>
                          {grip}
                          <span className="ws-sizes" role="radiogroup" aria-label={tr("weekly-summary.12")}>
                            {SIZES.map((sz) => (
                              <button key={sz} type="button" role="radio" aria-checked={size === sz} className={size === sz ? "on" : ""} onClick={() => setTileSize(id, sz)}>{SIZE_LABEL[sz]}</button>
                            ))}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </SortableTile>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
