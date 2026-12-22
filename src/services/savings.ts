import { db } from "@/lib/supabase";
import { dbError, AppError, explainDb, reportDbFailure } from "@/lib/errors";
import { fetchAllRows } from "@/lib/paged";

import { tr } from "@/lib/i18n/tr";
export type GoalScope = "shared" | "personal";

export type Goal = {
  id: string; couple_id: string; owner_id: string; scope: GoalScope;
  title: string; link: string | null; image_url: string | null;
  price: number; price_mode: "manual" | "tracked"; price_checked_at: string | null; price_error: string | null; pending_price: number | null;
  deadline: string | null; plan_amount: number | null; plan_period: "week" | "month" | null;
  color: string | null; archived_at: string | null; created_at: string;
};
export type GoalContribution = { id: string; goal_id: string; user_id: string; amount: number; note: string | null; day: string; created_at: string };
export type GoalFields = {
  title: string; scope: GoalScope; link: string | null; price: number; price_mode: "manual" | "tracked"; image_url: string | null;
  deadline: string | null; plan_amount: number | null; plan_period: "week" | "month" | null; color: string | null;
};

const HINT = () => tr("savings.1");
const num = (v: unknown) => Number(v ?? 0);

const toGoal = (r: Record<string, unknown>): Goal => ({
  ...(r as unknown as Goal),
  price: num(r.price),
  pending_price: r.pending_price === null || r.pending_price === undefined ? null : num(r.pending_price),
  plan_amount: r.plan_amount === null || r.plan_amount === undefined ? null : num(r.plan_amount),
});

/** Цели пары, которые видит этот человек (политики базы скрывают чужие личные). null — копилка ещё не создана в базе. */
export async function listGoals(coupleId: string): Promise<Goal[] | null> {
  const { data, error } = await db().from("savings_goals").select("*").eq("couple_id", coupleId).order("created_at", { ascending: false });
  if (error) { reportDbFailure(error); return null; }
  return (data ?? []).map((r) => toGoal(r as Record<string, unknown>));
}

export async function listContributions(goalIds: string[]): Promise<GoalContribution[]> {
  if (goalIds.length === 0) return [];
  const { rows } = await fetchAllRows<Record<string, unknown>>((from, to) =>
    db().from("savings_contributions").select("*").in("goal_id", goalIds).order("day", { ascending: false }).order("created_at", { ascending: false }).order("id").range(from, to));
  return rows.map((r) => ({ ...(r as unknown as GoalContribution), amount: num(r.amount) }));
}

export async function createGoal(coupleId: string, ownerId: string, fields: GoalFields): Promise<Goal> {
  const { data, error } = await db().from("savings_goals").insert({ couple_id: coupleId, owner_id: ownerId, ...fields }).select("*").single();
  if (error) throw explainDb(error, HINT());
  return toGoal(data as Record<string, unknown>);
}

export async function updateGoal(id: string, fields: Partial<GoalFields> & { archived_at?: string | null }): Promise<void> {
  const { data, error } = await db().from("savings_goals").update(fields).eq("id", id).select("id");
  if (error) throw dbError(error);
  if (!data?.length) throw new AppError(tr("savings.2"));
}

export async function deleteGoal(id: string): Promise<void> {
  const { error } = await db().from("savings_goals").delete().eq("id", id);
  if (error) throw dbError(error);
}

export async function addContribution(goal: Goal, userId: string, amount: number, note: string | null, day: string): Promise<GoalContribution> {
  const { data, error } = await db().from("savings_contributions")
    .insert({ goal_id: goal.id, couple_id: goal.couple_id, user_id: userId, amount, note, day }).select("*").single();
  if (error) throw dbError(error);
  return { ...(data as unknown as GoalContribution), amount: num((data as Record<string, unknown>).amount) };
}

export async function removeContribution(id: string): Promise<void> {
  const { error } = await db().from("savings_contributions").delete().eq("id", id);
  if (error) throw dbError(error);
}
