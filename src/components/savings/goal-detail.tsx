"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Archive, ExternalLink, Pencil, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { genericError } from "@/lib/errors";
import { listPriceHistory, type PricePoint } from "@/services/price";
import { colorHex } from "@/utils/calendar";
import { todayISO } from "@/utils/days";
import { formatMoney, goalProgress, parseMoney } from "@/utils/savings";
import { goalHints } from "@/utils/savings-hints";
import { hostOf } from "@/utils/link";
import type { Goal, GoalContribution } from "@/services/savings";
import type { EventColor } from "@/types";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { useConfirm } from "@/hooks/use-confirm";
const QUICK = [500, 1000, 5000];
const MAX_AMOUNT = 100_000_000;
const dayLabel = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

type Props = {
  goal: Goal | null;
  contributions: GoalContribution[];
  meId: string;
  nameOf: (userId: string) => string;
  ownerLabel: string;
  canEdit: boolean;
  canContribute: boolean;
  onClose: () => void;
  onAdd: (goal: Goal, amount: number, note: string | null) => Promise<void>;
  onRemoveContribution: (c: GoalContribution) => Promise<void>;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => Promise<void>;
  onArchive: (goal: Goal, archived: boolean) => Promise<void>;
  onRefreshPrice: (goal: Goal) => Promise<void>;
  onApplyPending: (goal: Goal) => Promise<void>;
  onDismissPending: (goal: Goal) => Promise<void>;
};

/** Подробности цели: прогресс, подсказки, добавление взноса, история и действия. */
export function GoalDetailDialog(props: Props) {
  const { goal, onClose } = props;
  return (
    <Modal open={goal !== null} onClose={onClose} title={goal?.title ?? tr("goal-detail.1")} size="lg">
      {goal && <GoalDetail key={goal.id} {...props} goal={goal} />}
    </Modal>
  );
}

function GoalDetail({ goal, contributions, meId, nameOf, ownerLabel, canEdit, canContribute, onAdd, onRemoveContribution, onEdit, onDelete, onArchive, onRefreshPrice, onApplyPending, onDismissPending, onClose }: Props & { goal: Goal }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { confirm, confirmDialog } = useConfirm();
  const [refreshing, setRefreshing] = useState(false);
  const [history, setHistory] = useState<PricePoint[]>([]);
  const goalId = goal.id, currentPrice = goal.price;
  // История цены перечитывается, когда цена меняется (вручную или проверкой ссылки)
  useEffect(() => {
    let alive = true;
    void listPriceHistory(goalId).then((rows) => { if (alive) setHistory(rows); });
    return () => { alive = false; };
  }, [goalId, currentPrice]);

  const today = todayISO();
  const saved = contributions.reduce((sum, c) => sum + c.amount, 0);
  const progress = goalProgress(goal.price, saved);
  const hex = colorHex((goal.color as EventColor | null) ?? "rose");
  const hints = goalHints({ price: goal.price, saved, deadline: goal.deadline, planAmount: goal.plan_amount, planPeriod: goal.plan_period, contributions, today });

  async function add(event: FormEvent) {
    event.preventDefault();
    setError("");
    const value = parseMoney(amount);
    if (value === null || value <= 0 || value > MAX_AMOUNT) return setError(tr("goal-detail.2"));
    setBusy(true);
    try {
      await onAdd(goal, value, note.trim() || null);
      setAmount(""); setNote("");
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : genericError());
    }
    setBusy(false);
  }

  async function run(task: () => Promise<void>) {
    setError("");
    try { await task(); } catch (e) { setError(e instanceof Error && e.message ? e.message : genericError()); }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-ink-soft">
          {goal.scope === "shared" ? tr("goal-detail.3") : canEdit ? tr("goal-detail.4") : tr("goal-detail.5", { ownerLabel })}
          {goal.link && <> · <a href={goal.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-700 underline-offset-2 hover:underline">{hostOf(goal.link)} <ExternalLink className="size-3" aria-hidden /></a></>}
        </p>
        <p className="mt-2 text-2xl font-semibold">{formatMoney(saved)} <span className="text-base font-normal text-ink-soft">{tr("goal-card.6", { v: formatMoney(goal.price) })}</span></p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label={tr("goal-card.5", { percent: progress.percent })}>
          <div className="h-full rounded-full transition-[width]" style={{ width: `${progress.percent}%`, background: hex }} />
        </div>
        <p className="mt-2 text-sm text-ink-soft">{progress.done ? tr("goal-detail.6") : tr("goal-detail.7", { percent: progress.percent, v: formatMoney(progress.left) })}</p>
        {hints.filter((h) => !progress.done || h !== tr("goal-detail.6")).map((hint) => <p key={hint} className="mt-1 text-sm">{hint}</p>)}
      </div>

      {goal.price_mode === "tracked" && (
        <div className="space-y-2 rounded-2xl bg-milk p-4">
          <p className="font-semibold">{tr("goal-detail.8")}</p>
          <p className="text-sm text-ink-soft">
            {goal.price_checked_at ? tr("goal-detail.10", { v: new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(goal.price_checked_at)) }) : tr("goal-detail.11")} {tr("goal-detail.9")}
          </p>
          {goal.price_error && <p className="text-sm">{tr("goal-detail.12", { price_error: goal.price_error, v: formatMoney(goal.price) })}</p>}
          {goal.pending_price !== null && (
            <Alert tone="info">
              {tr("goal-detail.13", { v: formatMoney(goal.pending_price), v2: formatMoney(goal.price) })}
              {canEdit && (
                <span className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void run(() => onApplyPending(goal))}>{tr("goal-detail.14", { v: formatMoney(goal.pending_price) })}</Button>
                  <Button size="sm" variant="secondary" onClick={() => void run(() => onDismissPending(goal))}>{tr("goal-detail.15", { v: formatMoney(goal.price) })}</Button>
                </span>
              )}
            </Alert>
          )}
          {canEdit && (
            <Button size="sm" variant="secondary" loading={refreshing} onClick={() => { setRefreshing(true); void run(() => onRefreshPrice(goal)).finally(() => setRefreshing(false)); }}>
              <RefreshCw className="size-4" aria-hidden /> {tr("goal-detail.16")}
            </Button>
          )}
        </div>
      )}
      {history.length > 1 && (
        <div>
          <p className="mb-2 font-semibold">{tr("goal-detail.17")}</p>
          <ul className="space-y-1 text-sm">
            {history.map((h) => (
              <li key={`${h.seen_at}-${h.price}`} className="flex justify-between gap-3">
                <span><b>{formatMoney(h.price)}</b> <span className="text-ink-soft">· {h.source === "link" ? tr("goal-detail.18") : tr("goal-detail.19")}</span></span>
                <span className="text-ink-soft">{dayLabel(h.seen_at.slice(0, 10))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canContribute && !goal.archived_at && (
        <form onSubmit={add} className="rounded-2xl bg-milk p-4">
          <p className="font-semibold">{tr("goal-detail.20")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK.map((q) => <button key={q} type="button" onClick={() => setAmount(String(q))} className="h-9 rounded-full bg-paper px-3.5 text-sm ring-1 ring-sand-300 hover:bg-sand-100">+{formatMoney(q)}</button>)}
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input aria-label={tr("goal-detail.21")} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder={tr("goal-detail.22")}
              className="h-12 min-w-0 flex-1 rounded-control bg-paper px-3.5 text-[15px] ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600" />
            <input aria-label={tr("goal-detail.23")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={tr("goal-detail.24")}
              className="h-12 min-w-0 flex-[2] rounded-control bg-paper px-3.5 text-[15px] ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600" />
            <Button type="submit" loading={busy}>{tr("album-preview.4")}</Button>
          </div>
        </form>
      )}
      {!canContribute && <p className="rounded-2xl bg-milk p-4 text-sm text-ink-soft">{tr("goal-detail.25")}</p>}
      {error && <Alert tone="error">{error}</Alert>}

      <div>
        <p className="mb-2 font-semibold">{tr("goal-detail.26")}</p>
        {contributions.length === 0 ? <p className="text-sm text-ink-soft">{tr("goal-detail.27")}</p> : (
          <ul className="divide-y divide-sand-100">
            {contributions.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm"><b>{formatMoney(c.amount)}</b> <span className="text-ink-soft">· {c.user_id === meId ? tr("hero-photo-settings.6") : nameOf(c.user_id)} · {dayLabel(c.day)}</span></p>
                  {c.note && <p className="truncate text-sm text-ink-soft">{c.note}</p>}
                </div>
                {c.user_id === meId && (
                  <button type="button" aria-label={tr("goal-detail.28")} className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-sand-100 hover:text-danger"
                    onClick={async () => { if (await confirm({ title: tr("goal-detail.29", { v: formatMoney(c.amount) }) })) void run(() => onRemoveContribution(c)); }}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-sand-100 pt-4">
        {canEdit && <Button variant="secondary" size="sm" onClick={() => onEdit(goal)}><Pencil className="size-4" aria-hidden /> {tr("calendar-context-menu.10")}</Button>}
        {canEdit && (progress.done || goal.archived_at) && (
          <Button variant="secondary" size="sm" onClick={() => void run(() => onArchive(goal, !goal.archived_at))}>
            {goal.archived_at ? <><RotateCcw className="size-4" aria-hidden /> {tr("goal-detail.30")}</> : <><Archive className="size-4" aria-hidden /> {tr("goal-detail.31")}</>}
          </Button>
        )}
        {canEdit && <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" aria-hidden /> {tr("avatar-picker.4")}</Button>}
        <Button variant="ghost" size="sm" onClick={onClose} className="ml-auto">{tr("about-app.20")}</Button>
      </div>

      {confirmDialog}
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title={tr("goal-detail.32")} description={tr("goal-detail.33")} confirmLabel={tr("avatar-picker.4")}
        onConfirm={async () => { await onDelete(goal); onClose(); }} />
    </div>
  );
}
