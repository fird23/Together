"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ColorPicker } from "@/components/ui/color-picker";
import { Switch } from "@/components/ui/switch";
import { PlainImage } from "@/components/ui/plain-image";
import { TextField } from "@/components/ui/field";
import { genericError } from "@/lib/errors";
import { cn } from "@/utils/cn";
import { previewProduct } from "@/services/price";
import { normalizeLink } from "@/utils/link";
import { formatMoney, parseMoney } from "@/utils/savings";
import { getMoneyCurrency } from "@/utils/money";
import type { Goal, GoalFields, GoalScope } from "@/services/savings";
import type { EventColor } from "@/types";

import { tr } from "@/lib/i18n/tr";
type Props = {
  /** null — окно закрыто, пустая цель — создание. */
  open: boolean;
  goal: Goal | null;
  hasPartner: boolean;
  onClose: () => void;
  onSubmit: (fields: GoalFields) => Promise<void>;
};

const MAX_PRICE = 100_000_000;

/** Создание и правка цели: название, общая или личная, ссылка на товар, цена, срок и план пополнения. */
export function GoalFormDialog({ open, goal, hasPartner, onClose, onSubmit }: Props) {
  return (
    <Modal open={open} onClose={onClose} title={goal ? tr("goal-form.1") : tr("goal-form.2")} description={tr("goal-form.3")}>
      {open && <GoalForm key={goal?.id ?? "new"} goal={goal} hasPartner={hasPartner} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

function GoalForm({ goal, hasPartner, onClose, onSubmit }: Omit<Props, "open">) {
  const [title, setTitle] = useState(goal?.title ?? "");
  const [scope, setScope] = useState<GoalScope>(goal?.scope ?? (hasPartner ? "shared" : "personal"));
  const [link, setLink] = useState(goal?.link ?? "");
  const [price, setPrice] = useState(goal ? String(goal.price).replace(".", ",") : "");
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [planAmount, setPlanAmount] = useState(goal?.plan_amount ? String(goal.plan_amount).replace(".", ",") : "");
  const [planPeriod, setPlanPeriod] = useState<"week" | "month">(goal?.plan_period ?? "week");
  const [color, setColor] = useState<EventColor | null>((goal?.color as EventColor | null) ?? "rose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Цена по ссылке: найденная цена, фото и состояние проверки
  const [tracked, setTracked] = useState(goal?.price_mode === "tracked");
  const [image, setImage] = useState<string | null>(goal?.image_url ?? null);
  const [checking, setChecking] = useState(false);
  const [found, setFound] = useState<{ ok: boolean; text: string } | null>(null);
  // Цену по ссылке определяем только в рублях
  const canTrack = getMoneyCurrency() === "RUB";

  async function fetchFromLink() {
    setError(""); setFound(null);
    let href: string | null = null;
    try { href = normalizeLink(link); } catch { return setError(tr("goal-form.4")); }
    if (!href) return setError(tr("goal-form.5"));
    setChecking(true);
    try {
      const info = await previewProduct(href);
      if (info.error) { setFound({ ok: false, text: info.error }); setTracked(false); return; }
      if (info.image) setImage(info.image);
      if (info.title && !title.trim()) setTitle(info.title);
      if (info.price !== null) {
        setPrice(String(info.price).replace(".", ","));
        setTracked(true);
        setFound({ ok: true, text: tr("goal-form.6", { v: formatMoney(info.price) }) });
      } else {
        setTracked(false);
        setFound({ ok: false, text: info.problem === "not-rubles" ? tr("goal-form.7") : tr("goal-form.8") });
      }
    } catch (e) {
      setFound({ ok: false, text: e instanceof Error && e.message ? e.message : genericError() });
    } finally {
      setChecking(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const name = title.trim();
    if (!name) return setError(tr("goal-form.9"));
    const cost = parseMoney(price);
    if (cost === null || cost <= 0 || cost > MAX_PRICE) return setError(tr("goal-form.10"));
    let href: string | null = null;
    try { href = normalizeLink(link); } catch { return setError(tr("goal-form.4")); }
    const plan = planAmount.trim() ? parseMoney(planAmount) : null;
    if (planAmount.trim() && (plan === null || plan <= 0)) return setError(tr("goal-form.11"));
    setBusy(true);
    try {
      await onSubmit({
        title: name, scope,
        link: href, price: cost, price_mode: tracked && href ? "tracked" : "manual", image_url: href ? image : null, deadline: deadline || null,
        plan_amount: plan, plan_period: plan ? planPeriod : null, color,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : genericError());
    }
    setBusy(false);
  }

  const seg = (value: GoalScope, label: string) => (
    <button type="button" role="radio" aria-checked={scope === value} onClick={() => setScope(value)}
      className={cn("h-10 flex-1 rounded-control text-sm font-medium ring-1 transition", scope === value ? "bg-accent-600 text-on-accent ring-accent-600" : "bg-paper text-ink ring-sand-300 hover:bg-sand-100")}>
      {label}
    </button>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField label={tr("calendar-event-modal.10")} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={tr("goal-form.12")} autoFocus />

      {hasPartner && (
        <div>
          <p className="mb-1.5 text-sm font-medium">{tr("goal-form.13")}</p>
          <div className="flex gap-2" role="radiogroup" aria-label={tr("goal-form.13")}>{seg("shared", tr("habits-view.33"))}{seg("personal", tr("habits-view.34"))}</div>
          {scope === "personal" && <p className="mt-2 text-sm text-ink-soft">{tr("goal-form.14")}</p>}
        </div>
      )}

      <TextField label={tr("goal-form.15")} value={link} onChange={(e) => { setLink(e.target.value); setFound(null); }} inputMode="url" placeholder="https://" />
      {link.trim() && (
        <div className="-mt-1 rounded-2xl bg-milk p-3">
          {!canTrack && <p className="text-sm text-ink-soft">{tr("goal.link.rubOnly")}</p>}
          {canTrack && <><div className="flex flex-wrap items-center gap-3">
            {image && <PlainImage src={image} className="size-12 shrink-0 rounded-lg object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
            <Button type="button" variant="secondary" size="sm" onClick={() => void fetchFromLink()} loading={checking}>{tr("goal-form.16")}</Button>
          </div>
          {found && <p className={cn("mt-2 text-sm", found.ok ? "text-ink" : "text-ink-soft")}>{found.text}</p>}
          <label className="mt-3 flex items-center justify-between gap-4 text-sm">
            <span>{tr("goal-form.17")}<span className="block text-ink-soft">{tr("goal-form.18")}</span></span>
            <Switch checked={tracked} onChange={setTracked} label={tr("goal-form.17")} disabled={!found?.ok && !goal?.link} />
          </label></>}
        </div>
      )}
      <TextField label={tr("goal-form.19")} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="11 500" disabled={tracked}
        hint={tracked ? tr("goal-form.20") : tr("goal-form.21")} />
      <TextField label={tr("goal-form.22")} type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />

      <div>
        <p className="mb-1.5 text-sm font-medium">{tr("goal-form.23")}</p>
        <div className="flex gap-2">
          <input aria-label={tr("goal-form.24")} value={planAmount} onChange={(e) => setPlanAmount(e.target.value)} inputMode="decimal" placeholder="1 000"
            className="h-12 min-w-0 flex-1 rounded-control bg-paper px-3.5 text-[15px] ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600" />
          <select aria-label={tr("goal-form.25")} value={planPeriod} onChange={(e) => setPlanPeriod(e.target.value as "week" | "month")} className="h-12 rounded-control bg-paper px-3 text-[15px] ring-1 ring-sand-300">
            <option value="week">{tr("goal-form.26")}</option>
            <option value="month">{tr("goal-form.27")}</option>
          </select>
        </div>
      </div>

      <div><p className="mb-1.5 text-sm font-medium">{tr("calendar-context-menu.17")}</p><ColorPicker value={color} onChange={setColor} /></div>

      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>{tr("avatar-picker.8")}</Button>
        <Button type="submit" loading={busy}>{goal ? tr("calendar-event-modal.26") : tr("goal-form.28")}</Button>
      </div>
    </form>
  );
}
