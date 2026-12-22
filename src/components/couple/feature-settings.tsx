"use client";

import { useState } from "react";
import { BarChart3, Clapperboard, Mailbox, Shapes, History, Gift, Heart, Images, ListChecks, MessagesSquare, PiggyBank, Target, type LucideIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { genericError } from "@/lib/errors";
import { updateFeatures } from "@/services/features";
import { featureOn, type FeatureKey } from "@/utils/features";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const optional: { key: FeatureKey; title: string; text: string; icon: LucideIcon }[] = lazyI18n(() => ([
  { key: "habits", title: tr("feature-settings.1"), text: tr("feature-settings.2"), icon: Target },
  { key: "wishlist", title: tr("dashboard-view.13"), text: tr("feature-settings.3"), icon: Gift },
  { key: "watchlist", title: tr("feature.watchlist.title"), text: tr("feature.watchlist.text"), icon: Clapperboard },
  { key: "cards", title: tr("feature.cards.title"), text: tr("feature.cards.text"), icon: Mailbox },
  { key: "activity", title: tr("feature.activity.title"), text: tr("feature.activity.text"), icon: Shapes },
  { key: "todos", title: tr("dashboard-view.16"), text: tr("feature-settings.4"), icon: ListChecks },
  { key: "talk", title: tr("dashboard-view.19"), text: tr("feature-settings.5"), icon: MessagesSquare },
  { key: "gratitude", title: tr("dashboard-view.22"), text: tr("feature-settings.6"), icon: Heart },
  { key: "album", title: tr("dashboard-view.25"), text: tr("feature-settings.7"), icon: Images },
  { key: "memories", title: tr("dashboard-view.28"), text: tr("feature-settings.8"), icon: History },
  { key: "savings", title: tr("dashboard-view.31"), text: tr("feature-settings.9"), icon: PiggyBank },
  { key: "weekly", title: tr("dashboard-view.34"), text: tr("feature-settings.10"), icon: BarChart3 },
]));
/** Включение блоков для всей пары. Настройка общая: блок исчезает у обоих, данные при этом сохраняются. */
export function FeatureSettings() {
  const { couple, refresh } = useWorkspace();
  const [busy, setBusy] = useState<FeatureKey | null>(null);
  const [error, setError] = useState("");
  if (!couple) return null;

  async function toggle(key: FeatureKey, next: boolean) {
    if (!couple) return;
    setBusy(key); setError("");
    try {
      await updateFeatures(couple.id, { ...(couple.features ?? {}), [key]: next });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : genericError());
    }
    setBusy(null);
  }

  return (
    <div>
      <ul>
        {optional.map(({ key, title, text, icon: Icon }) => (
          <li key={key} className="flex items-center gap-4 border-b border-sand-100 py-3.5 first:pt-0 last:border-0 last:pb-0">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-100 text-accent-700"><Icon className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1"><p className="font-medium">{title}</p><p className="text-sm text-ink-soft">{text}</p></div>
            <Switch checked={featureOn(couple, key)} onChange={(v) => void toggle(key, v)} disabled={busy !== null} label={title} />
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm leading-relaxed text-ink-soft">{tr("feature-settings.11")}</p>
      {error && <Alert tone="error" className="mt-3">{error}</Alert>}
    </div>
  );
}
