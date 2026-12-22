"use client";

import { useCallback, useMemo, useState } from "react";
import { ChevronDown, PiggyBank, Plus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfettiBurst } from "@/components/ui/confetti";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { GoalCard } from "@/components/savings/goal-card";
import { GoalDetailDialog } from "@/components/savings/goal-detail";
import { GoalFormDialog } from "@/components/savings/goal-form";
import { useLoad } from "@/hooks/use-load";
import { useRealtime } from "@/hooks/use-realtime";
import { genericError, lastDbFailure } from "@/lib/errors";
import {
  addContribution, createGoal, deleteGoal, listContributions, listGoals, removeContribution, updateGoal,
  type Goal, type GoalContribution, type GoalFields,
} from "@/services/savings";
import { todayISO } from "@/utils/days";
import { getShareSavings } from "@/services/privacy";
import { applyPendingPrice, dismissPendingPrice, refreshGoalPrice } from "@/services/price";
import { crossedMilestones, goalProgress } from "@/utils/savings";

import { tr } from "@/lib/i18n/tr";
import { LoadingState } from "@/components/ui/spinner";
import { useOpenOnHash } from "@/hooks/use-open-on-hash";
/** Блок «Копилка» на главной: общие и личные цели, взносы, прогресс. */
export function SavingsView() {
  const { couple, profile, partner } = useWorkspace();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [contributions, setContributions] = useState<GoalContribution[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState<{ goal: Goal | null } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [celebrate, setCelebrate] = useState<"first" | "all" | null>(null);
  const [partnerSees, setPartnerSees] = useState(false);

  const coupleId = couple?.id;
  const load = useCallback(async () => {
    if (!coupleId) return;
    const list = await listGoals(coupleId);
    if (!list) { setError(lastDbFailure(tr("savings-view.1"))); setGoals([]); return; }
    setError("");
    if (profile) setPartnerSees(await getShareSavings(profile.id).catch(() => false));
    setGoals(list);
    setContributions(await listContributions(list.map((g) => g.id)));
  }, [coupleId, profile]);
  useLoad(load);
  // /wishlist#savings-new (кнопка быстрых действий) сразу открывает форму новой цели
  useOpenOnHash("#savings-new", useCallback(() => setForm({ goal: null }), []));
  useRealtime("savings_goals", load, { filter: coupleId ? `couple_id=eq.${coupleId}` : undefined, enabled: Boolean(coupleId) });
  useRealtime("savings_contributions", load, { filter: coupleId ? `couple_id=eq.${coupleId}` : undefined, enabled: Boolean(coupleId) });

  const savedBy = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of contributions) map.set(c.goal_id, (map.get(c.goal_id) ?? 0) + c.amount);
    return map;
  }, [contributions]);

  if (!couple || !profile) return null;
  const me = profile.id;
  const partnerName = partner?.display_name ?? tr("couple-hero.7");
  const nameOf = (id: string) => (id === me ? tr("hero-photo-settings.6") : partnerName);
  const ownerLabel = (g: Goal) => (g.owner_id === me ? tr("savings-view.2") : partnerName);
  const canEdit = (g: Goal) => g.scope === "shared" || g.owner_id === me;

  const active = (goals ?? []).filter((g) => !g.archived_at);
  const archived = (goals ?? []).filter((g) => g.archived_at);
  const opened = goals?.find((g) => g.id === openId) ?? null;

  async function save(fields: GoalFields) {
    if (!coupleId) return;
    if (form?.goal) await updateGoal(form.goal.id, fields);
    else await createGoal(coupleId, me, fields);
    await load();
  }

  async function add(goal: Goal, amount: number, note: string | null) {
    const before = goalProgress(goal.price, savedBy.get(goal.id) ?? 0);
    await addContribution(goal, me, amount, note, todayISO());
    const after = goalProgress(goal.price, (savedBy.get(goal.id) ?? 0) + amount);
    await load();
    if (after.done && !before.done) setCelebrate("all");
    else if (crossedMilestones(before.percent, after.percent).length > 0) setCelebrate("first");
  }

  const run = async (task: () => Promise<void>) => {
    setError("");
    try { await task(); await load(); } catch (e) { setError(e instanceof Error && e.message ? e.message : genericError()); }
  };

  const card = (g: Goal) => (
    <li key={g.id}><GoalCard goal={g} saved={savedBy.get(g.id) ?? 0} ownerLabel={ownerLabel(g)} isMine={g.owner_id === me} partnerSees={partnerSees} onOpen={() => setOpenId(g.id)} /></li>
  );

  return (
    <div>
      {error && <Alert tone="error" className="mb-3">{error}</Alert>}
      {goals === null ? (
        <LoadingState />
      ) : active.length === 0 && archived.length === 0 ? (
        <EmptyState icon={PiggyBank} title={tr("savings-view.3")} description={tr("savings-view.4")}
          action={<Button onClick={() => setForm({ goal: null })}><Plus className="size-4" aria-hidden /> {tr("goal-form.2")}</Button>} />
      ) : (
        <>
          <div className="mb-3 flex justify-end">
            <Button size="sm" onClick={() => setForm({ goal: null })}><Plus className="size-4" aria-hidden /> {tr("goal-form.2")}</Button>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">{active.map(card)}</ul>
          {archived.length > 0 && (
            <div className="mt-4">
              <button type="button" className="flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink" aria-expanded={showArchived} onClick={() => setShowArchived((v) => !v)}>
                <ChevronDown className={`size-4 transition ${showArchived ? "rotate-180" : ""}`} aria-hidden /> {tr("savings-view.5", { length: archived.length })}
              </button>
              {showArchived && <ul className="mt-3 grid gap-3 sm:grid-cols-2">{archived.map(card)}</ul>}
            </div>
          )}
        </>
      )}

      <GoalFormDialog open={form !== null} goal={form?.goal ?? null} hasPartner={Boolean(partner)} onClose={() => setForm(null)} onSubmit={save} />
      <GoalDetailDialog
        goal={opened}
        contributions={contributions.filter((c) => c.goal_id === openId)}
        meId={me} nameOf={nameOf} ownerLabel={opened ? ownerLabel(opened) : ""}
        canEdit={opened ? canEdit(opened) : false} canContribute={opened ? canEdit(opened) : false}
        onClose={() => setOpenId(null)}
        onAdd={add}
        onRemoveContribution={async (c) => { await removeContribution(c.id); await load(); }}
        onEdit={(g) => { setOpenId(null); setForm({ goal: g }); }}
        onDelete={async (g) => { await deleteGoal(g.id); await load(); }}
        onArchive={(g, value) => run(() => updateGoal(g.id, { archived_at: value ? new Date().toISOString() : null }))}
        onRefreshPrice={async (g) => { try { await refreshGoalPrice(g.id); } finally { await load(); } }}
        onApplyPending={async (g) => { await applyPendingPrice(g); await load(); }}
        onDismissPending={async (g) => { await dismissPendingPrice(g.id); await load(); }}
      />
      {celebrate && <ConfettiBurst kind={celebrate} onDone={() => setCelebrate(null)} />}
    </div>
  );
}
