"use client";

import { AlertCircle, Link2, Lock, Users } from "lucide-react";
import { PlainImage } from "@/components/ui/plain-image";
import { colorHex } from "@/utils/calendar";
import { goalProgress } from "@/utils/savings";
import { formatMoney } from "@/utils/savings";
import { hostOf } from "@/utils/link";
import type { Goal } from "@/services/savings";
import type { EventColor } from "@/types";

import { tr } from "@/lib/i18n/tr";
type Props = {
  goal: Goal;
  saved: number;
  /** Чья это личная цель: «Ваша» или имя партнёра. */
  ownerLabel: string;
  isMine: boolean;
  /** Включён ли показ личных целей партнёру (настройки приватности). */
  partnerSees: boolean;
  onOpen: () => void;
};

/** Карточка цели в списке: название, полоса прогресса, накоплено из цены, сколько осталось. */
export function GoalCard({ goal, saved, ownerLabel, isMine, partnerSees, onOpen }: Props) {
  const progress = goalProgress(goal.price, saved);
  const hex = colorHex((goal.color as EventColor | null) ?? "rose");
  return (
    <button type="button" onClick={onOpen} className="group w-full rounded-2xl bg-paper p-4 text-left shadow-soft ring-1 ring-sand-200 transition hover:ring-sand-300">
      <div className="flex items-start gap-3">
        {goal.image_url
          ? <PlainImage src={goal.image_url} className="size-10 shrink-0 rounded-lg object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />
          : <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: hex }} aria-hidden />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{goal.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-soft">
            {goal.scope === "shared"
              ? <span className="inline-flex items-center gap-1"><Users className="size-3" aria-hidden /> {tr("habits-view.33")}</span>
              : <span className="inline-flex items-center gap-1"><Lock className="size-3" aria-hidden /> {isMine ? tr("habits-view.34") : tr("goal-card.1", { ownerLabel })}</span>}
            {goal.scope === "personal" && isMine && partnerSees && <span>{tr("goal-card.2")}</span>}
            {goal.link && <span className="inline-flex items-center gap-1"><Link2 className="size-3" aria-hidden /> {hostOf(goal.link)}{goal.price_mode === "tracked" ? tr("goal-card.3") : ""}</span>}
            {goal.pending_price !== null && <span className="inline-flex items-center gap-1 font-medium text-ink"><AlertCircle className="size-3" aria-hidden /> {tr("goal-card.4")}</span>}
          </p>
        </div>
        <span className="shrink-0 text-sm font-semibold" style={{ color: hex }}>{progress.percent}%</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label={tr("goal-card.5", { percent: progress.percent })}>
        <div className="h-full rounded-full transition-[width]" style={{ width: `${progress.percent}%`, background: hex }} />
      </div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm">
        <span><b>{formatMoney(saved)}</b> <span className="text-ink-soft">{tr("goal-card.6", { v: formatMoney(goal.price) })}</span></span>
        <span className="text-ink-soft">{progress.done ? tr("goal-card.7") : tr("goal-card.8", { v: formatMoney(progress.left) })}</span>
      </p>
    </button>
  );
}
