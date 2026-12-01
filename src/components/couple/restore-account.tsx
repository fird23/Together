"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { daysLeft, purgeDate } from "@/lib/account-deletion";
import { AppError, GENERIC_ERROR } from "@/lib/errors";
import { restoreAccount } from "@/services/profile";
import { formatDateRu } from "@/utils/days";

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
      setError(e instanceof AppError ? e.message : GENERIC_ERROR);
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-milk px-6">
      <div className="max-w-md text-center">
        <Logo asText />
        <h1 className="mt-8 font-serif text-2xl font-semibold">Профиль скоро будет удалён</h1>
        <p className="mt-3 leading-relaxed text-ink-soft">
          Вы запросили удаление профиля. Он хранится замороженным до {formatDateRu(purgeDate(requestedAt).toISOString().slice(0, 10))}, осталось {left} дн. Пока этот срок не прошёл, можно вернуть всё как было: пару, привычки, настроение и остальное.
        </p>
        {error && <Alert tone="error" className="mt-4 text-left">{error}</Alert>}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button onClick={() => void restore()} loading={pending}><RotateCcw className="size-4" aria-hidden /> Восстановить профиль</Button>
          <Button variant="secondary" onClick={() => void signOut()} disabled={pending}>Выйти</Button>
        </div>
        <p className="mt-6 text-sm text-ink-faint">Если ничего не делать, через {left} дн. профиль и ваши личные данные будут удалены навсегда.</p>
      </div>
    </div>
  );
}
