"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, PiggyBank, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { GoalCard } from "@/components/savings/goal-card";
import { useLoad } from "@/hooks/use-load";
import { useRealtime } from "@/hooks/use-realtime";
import { listContributions, listGoals, type Goal, type GoalContribution } from "@/services/savings";
import { getShareSavings } from "@/services/privacy";
import { formatMoney } from "@/utils/savings";
import { tr } from "@/lib/i18n/tr";

const LIMIT = 2;

/** Короткий вид копилки для главной: две ближайшие цели, общая сумма и ссылка на страницу копилки. */
export function SavingsPreview() {
  const { couple, profile, partner } = useWorkspace();
  const router = useRouter();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [contributions, setContributions] = useState<GoalContribution[]>([]);
  const [partnerSees, setPartnerSees] = useState(false);
  const coupleId = couple?.id;
  const load = useCallback(async () => {
    if (!coupleId) return;
    const list = (await listGoals(coupleId)) ?? [];
    if (profile) setPartnerSees(await getShareSavings(profile.id).catch(() => false));
    setGoals(list);
    setContributions(await listContributions(list.map((g) => g.id)));
  }, [coupleId, profile]);
  useLoad(load);
  useRealtime("savings_goals", load, { filter: coupleId ? `couple_id=eq.${coupleId}` : undefined, enabled: Boolean(coupleId) });
  useRealtime("savings_contributions", load, { filter: coupleId ? `couple_id=eq.${coupleId}` : undefined, enabled: Boolean(coupleId) });

  const savedBy = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of contributions) map.set(c.goal_id, (map.get(c.goal_id) ?? 0) + c.amount);
    return map;
  }, [contributions]);
  if (!couple || !profile) return null;

  const partnerName = partner?.display_name ?? tr("couple-hero.7");
  const active = (goals ?? []).filter((g) => !g.archived_at);
  const total = active.reduce((sum, g) => sum + (savedBy.get(g.id) ?? 0), 0);

  return (
    <div>
      {goals === null ? (
        <div className="grid gap-3 sm:grid-cols-2" aria-busy="true"><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-28 rounded-2xl" /></div>
      ) : active.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl bg-sand-100/60 p-4 text-sm text-ink-soft"><PiggyBank className="size-6 shrink-0 text-accent-600" aria-hidden />{tr("savings.previewEmpty")}</div>
      ) : (
        <>
          <p className="mb-3 text-sm text-ink-soft">{tr("savings.total")}: <strong className="text-ink">{formatMoney(total)}</strong></p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {active.slice(0, LIMIT).map((g) => (
              <li key={g.id}>
                <GoalCard goal={g} saved={savedBy.get(g.id) ?? 0} ownerLabel={g.owner_id === profile.id ? tr("savings-view.2") : partnerName} isMine={g.owner_id === profile.id} partnerSees={partnerSees} onOpen={() => router.push("/savings")} />
              </li>
            ))}
          </ul>
          {active.length > LIMIT && <p className="mt-2 text-xs text-ink-faint">{tr("savings.moreGoals", { n: active.length - LIMIT })}</p>}
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Link href="/wishlist#savings-new" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent-600 px-4 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-700"><Plus className="size-4" aria-hidden /> {tr("savings.newGoal")}</Link>
        <Link href="/wishlist#savings" className="inline-flex items-center gap-1 text-sm font-semibold text-accent-700 underline-offset-4 hover:underline">{tr("savings.open")} <ArrowUpRight className="size-4" aria-hidden /></Link>
      </div>
    </div>
  );
}
