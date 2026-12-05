"use client";

import { useEffect, useState } from "react";
import { Eye, PiggyBank } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { genericError } from "@/lib/errors";
import { getShareSavings, getShareWishlistMarks, setShareSavings, setShareWishlistMarks } from "@/services/privacy";

import { tr } from "@/lib/i18n/tr";
type RowProps = {
  userId: string | undefined;
  icon: LucideIcon;
  title: string;
  onText: string;
  offText: string;
  load: (userId: string) => Promise<boolean>;
  save: (userId: string, share: boolean) => Promise<void>;
};

/** Одна настройка «показывать партнёру»: переключатель с понятной подписью текущего состояния. */
function ShareRow({ userId, icon: Icon, title, onText, offText, load, save }: RowProps) {
  const [share, setShare] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    load(userId)
      .then((v) => { if (alive) { setShare(v); setLoaded(true); } })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : genericError()); });
    return () => { alive = false; };
  }, [userId, load]);

  async function change(next: boolean) {
    if (!userId) return;
    setBusy(true); setError("");
    try { await save(userId, next); setShare(next); }
    catch (e) { setError(e instanceof Error ? e.message : genericError()); }
    setBusy(false);
  }

  return (
    <div>
      <div className="flex items-center gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-100 text-accent-700"><Icon className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-ink-soft">{share ? onText : offText}</p>
        </div>
        <Switch checked={share} onChange={(v) => void change(v)} disabled={busy || !loaded} label={title} />
      </div>
      {error && <Alert tone="error" className="mt-3">{error}</Alert>}
    </div>
  );
}

/** Личные настройки приватности: действуют только на ваши данные. */
export function PrivacySettings() {
  const { profile } = useWorkspace();
  const userId = profile?.id;
  return (
    <div className="space-y-5">
      <ShareRow
        userId={userId} icon={Eye} title={tr("privacy-settings.1")}
        onText={tr("privacy-settings.2")}
        offText={tr("privacy-settings.3")}
        load={getShareWishlistMarks} save={setShareWishlistMarks}
      />
      <ShareRow
        userId={userId} icon={PiggyBank} title={tr("privacy-settings.4")}
        onText={tr("privacy-settings.5")}
        offText={tr("privacy-settings.6")}
        load={getShareSavings} save={setShareSavings}
      />
    </div>
  );
}
