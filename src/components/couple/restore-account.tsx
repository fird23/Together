"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { daysLeft, purgeDate } from "@/lib/account-deletion";
import { AppError, genericError } from "@/lib/errors";
import { restoreAccount } from "@/services/profile";
import { formatDateRu } from "@/utils/days";

import { tr } from "@/lib/i18n/tr";
/**
 * Экран для профиля, помеченного на удаление: до окончательного удаления его можно восстановить.
 * Пока профиль «заморожен», в приложение войти нельзя.
 */
export function RestoreAccount({ requestedAt }: { requestedAt: string }) {
  const { refresh, signOut } = useWorkspace();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = daysLeft(requestedAt);

  async function restore() {
    setPending(true);
    setError(null);
    try {
      await restoreAccount();
      await refresh();
    } catch (e) {
      setError(e instanceof AppError ? e.message : genericError());
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-milk px-6">
      <div className="max-w-md text-center">
        <Logo asText />
        <h1 className="mt-8 font-serif text-2xl font-semibold">{tr("restore-account.1")}</h1>
        <p className="mt-3 leading-relaxed text-ink-soft">
          {tr("restore-account.2", { v: formatDateRu(purgeDate(requestedAt).toISOString().slice(0, 10)), left })}
        </p>
        {error && <Alert tone="error" className="mt-4 text-left">{error}</Alert>}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button onClick={() => void restore()} loading={pending}><RotateCcw className="size-4" aria-hidden /> {tr("restore-account.3")}</Button>
          <Button variant="secondary" onClick={() => void signOut()} disabled={pending}>{tr("restore-account.4")}</Button>
        </div>
        <p className="mt-6 text-sm text-ink-faint">{tr("restore-account.5", { left })}</p>
      </div>
    </div>
  );
}
