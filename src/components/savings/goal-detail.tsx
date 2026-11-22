"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Archive, ExternalLink, Pencil, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { GENERIC_ERROR } from "@/lib/errors";
import { listPriceHistory, type PricePoint } from "@/services/price";
import { colorHex } from "@/utils/calendar";
import { todayISO } from "@/utils/days";
import { formatRub, goalProgress, parseRub } from "@/utils/savings";
import { goalHints } from "@/utils/savings-hints";
import { hostOf } from "@/utils/link";
import type { Goal, GoalContribution } from "@/services/savings";
import type { EventColor } from "@/types";

const QUICK = [500, 1000, 5000];
const MAX_AMOUNT = 100_000_000;
const dayLabel = (iso: string) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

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
    <Modal open={goal !== null} onClose={onClose} title={goal?.title ?? "Цель"} size="lg">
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
    const value = parseRub(amount);
    if (value === null || value <= 0 || value > MAX_AMOUNT) return setError("Введите сумму цифрами, например 1 000.");
    setBusy(true);
    try {
      await onAdd(goal, value, note.trim() || null);
      setAmount(""); setNote("");
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : GENERIC_ERROR);
    }
    setBusy(false);
  }

  async function run(task: () => Promise<void>) {
    setError("");
    try { await task(); } catch (e) { setError(e instanceof Error && e.message ? e.message : GENERIC_ERROR); }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-ink-soft">
          {goal.scope === "shared" ? "Общая цель" : canEdit ? "Ваша личная цель" : `Личная цель, ${ownerLabel}`}
          {goal.link && <> · <a href={goal.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-700 underline-offset-2 hover:underline">{hostOf(goal.link)} <ExternalLink className="size-3" aria-hidden /></a></>}
        </p>
        <p className="mt-2 text-2xl font-semibold">{formatRub(saved)} <span className="text-base font-normal text-ink-soft">из {formatRub(goal.price)}</span></p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label={`Накоплено ${progress.percent}%`}>
          <div className="h-full rounded-full transition-[width]" style={{ width: `${progress.percent}%`, background: hex }} />
        </div>
        <p className="mt-2 text-sm text-ink-soft">{progress.done ? "Цель достигнута." : `${progress.percent}%, осталось ${formatRub(progress.left)}`}</p>
        {hints.filter((h) => !progress.done || h !== "Цель достигнута.").map((hint) => <p key={hint} className="mt-1 text-sm">{hint}</p>)}
      </div>

      {goal.price_mode === "tracked" && (
        <div className="space-y-2 rounded-2xl bg-milk p-4">
          <p className="font-semibold">Цена по ссылке</p>
          <p className="text-sm text-ink-soft">
            {goal.price_checked_at ? `Проверена ${new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(goal.price_checked_at))}.` : "Пока не проверялась."} Обновляется раз в сутки.
          </p>
          {goal.price_error && <p className="text-sm">{goal.price_error} Остаётся последняя известная цена: {formatRub(goal.price)}.</p>}
          {goal.pending_price !== null && (
            <Alert tone="info">
              На сайте теперь {formatRub(goal.pending_price)}, а в цели {formatRub(goal.price)}. Изменение большое, поэтому нужно ваше подтверждение.
              {canEdit && (
                <span className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void run(() => onApplyPending(goal))}>Принять {formatRub(goal.pending_price)}</Button>
                  <Button size="sm" variant="secondary" onClick={() => void run(() => onDismissPending(goal))}>Оставить {formatRub(goal.price)}</Button>
                </span>
              )}
            </Alert>
          )}
          {canEdit && (
            <Button size="sm" variant="secondary" loading={refreshing} onClick={() => { setRefreshing(true); void run(() => onRefreshPrice(goal)).finally(() => setRefreshing(false)); }}>
              <RefreshCw className="size-4" aria-hidden /> Проверить цену сейчас
            </Button>
          )}
        </div>
      )}
      {history.length > 1 && (
        <div>
          <p className="mb-2 font-semibold">История цены</p>
          <ul className="space-y-1 text-sm">
            {history.map((h) => (
              <li key={`${h.seen_at}-${h.price}`} className="flex justify-between gap-3">
                <span><b>{formatRub(h.price)}</b> <span className="text-ink-soft">· {h.source === "link" ? "по ссылке" : "вручную"}</span></span>
                <span className="text-ink-soft">{dayLabel(h.seen_at.slice(0, 10))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canContribute && !goal.archived_at && (
        <form onSubmit={add} className="rounded-2xl bg-milk p-4">
          <p className="font-semibold">Добавить взнос</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK.map((q) => <button key={q} type="button" onClick={() => setAmount(String(q))} className="h-9 rounded-full bg-paper px-3.5 text-sm ring-1 ring-sand-300 hover:bg-sand-100">+{formatRub(q)}</button>)}
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input aria-label="Сумма взноса" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="Сумма, ₽"
              className="h-12 min-w-0 flex-1 rounded-control bg-paper px-3.5 text-[15px] ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600" />
            <input aria-label="Комментарий" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Комментарий (необязательно)"
              className="h-12 min-w-0 flex-[2] rounded-control bg-paper px-3.5 text-[15px] ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600" />
            <Button type="submit" loading={busy}>Добавить</Button>
          </div>
        </form>
      )}
      {!canContribute && <p className="rounded-2xl bg-milk p-4 text-sm text-ink-soft">Это личная цель партнёра: вы видите прогресс, но вносить и менять ничего не можете.</p>}
      {error && <Alert tone="error">{error}</Alert>}

      <div>
        <p className="mb-2 font-semibold">История взносов</p>
        {contributions.length === 0 ? <p className="text-sm text-ink-soft">Пока взносов нет.</p> : (
          <ul className="divide-y divide-sand-100">
            {contributions.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm"><b>{formatRub(c.amount)}</b> <span className="text-ink-soft">· {c.user_id === meId ? "вы" : nameOf(c.user_id)} · {dayLabel(c.day)}</span></p>
                  {c.note && <p className="truncate text-sm text-ink-soft">{c.note}</p>}
                </div>
                {c.user_id === meId && (
                  <button type="button" aria-label="Удалить взнос" className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-sand-100 hover:text-danger"
                    onClick={() => { if (window.confirm(`Удалить взнос ${formatRub(c.amount)}?`)) void run(() => onRemoveContribution(c)); }}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-sand-100 pt-4">
        {canEdit && <Button variant="secondary" size="sm" onClick={() => onEdit(goal)}><Pencil className="size-4" aria-hidden /> Изменить</Button>}
        {canEdit && (progress.done || goal.archived_at) && (
          <Button variant="secondary" size="sm" onClick={() => void run(() => onArchive(goal, !goal.archived_at))}>
            {goal.archived_at ? <><RotateCcw className="size-4" aria-hidden /> Вернуть из архива</> : <><Archive className="size-4" aria-hidden /> В архив</>}
          </Button>
        )}
        {canEdit && <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" aria-hidden /> Удалить</Button>}
        <Button variant="ghost" size="sm" onClick={onClose} className="ml-auto">Закрыть</Button>
      </div>

      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Удалить цель?" description="Цель и вся история взносов будут удалены без возможности восстановления." confirmLabel="Удалить"
        onConfirm={async () => { await onDelete(goal); onClose(); }} />
    </div>
  );
}
