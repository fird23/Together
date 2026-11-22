"use client";

import { useEffect, useState } from "react";
import { Eye, PiggyBank } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { GENERIC_ERROR } from "@/lib/errors";
import { getShareSavings, getShareWishlistMarks, setShareSavings, setShareWishlistMarks } from "@/services/privacy";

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
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : GENERIC_ERROR); });
    return () => { alive = false; };
  }, [userId, load]);

  async function change(next: boolean) {
    if (!userId) return;
    setBusy(true); setError("");
    try { await save(userId, next); setShare(next); }
    catch (e) { setError(e instanceof Error ? e.message : GENERIC_ERROR); }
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
        userId={userId} icon={Eye} title="Партнёр видит мои отметки в вишлистах"
        onText="Партнёр видит, какие из его желаний вы отметили."
        offText="Сейчас отметки видите только вы: партнёр не узнает, что вы отметили."
        load={getShareWishlistMarks} save={setShareWishlistMarks}
      />
      <ShareRow
        userId={userId} icon={PiggyBank} title="Партнёр видит мои личные цели в копилке"
        onText="Партнёр видит ваши личные цели и прогресс, но менять их не может. Общие цели видны всегда."
        offText="Сейчас ваши личные цели видите только вы. Общие цели видны обоим."
        load={getShareSavings} save={setShareSavings}
      />
    </div>
  );
}
