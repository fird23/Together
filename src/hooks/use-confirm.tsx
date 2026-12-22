"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { tr } from "@/lib/i18n/tr";

export type ConfirmOptions = { title: string; description?: string; confirmLabel?: string; tone?: "danger" | "primary" };

/**
 * Подтверждение вместо системного window.confirm: `if (await confirm({ title: "…" })) …`.
 * Окно нужно один раз вывести в разметке: `{confirmDialog}`. Ответ приходит как true (подтвердили) или false (отменили или закрыли).
 */
export function useConfirm(): { confirm: (options: ConfirmOptions) => Promise<boolean>; confirmDialog: ReactNode } {
  const [asking, setAsking] = useState<ConfirmOptions | null>(null);
  const answer = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => {
    answer.current?.(false); // прошлый вопрос, если он остался открытым, считается отменой
    answer.current = resolve;
    setAsking(options);
  }), []);

  const finish = (ok: boolean) => {
    answer.current?.(ok);
    answer.current = null;
    setAsking(null);
  };

  const tone = asking?.tone ?? "danger";
  const confirmDialog = asking && (
    <ConfirmDialog open title={asking.title} description={asking.description} tone={tone}
      confirmLabel={asking.confirmLabel ?? (tone === "danger" ? tr("confirm.delete") : tr("confirm.ok"))}
      onClose={() => finish(false)} onConfirm={async () => finish(true)} />
  );
  return { confirm, confirmDialog };
}
