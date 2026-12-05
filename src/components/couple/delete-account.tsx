"use client";

import { useState } from "react";
import { UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/field";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { requestAccountDeletion } from "@/services/profile";
import { GRACE_DAYS } from "@/lib/account-deletion";

import { tr } from "@/lib/i18n/tr";
const CONFIRM_WORD = () => tr("delete-account.1");

/** Удаление профиля. Двойная защита: объяснение последствий и ввод слова. */
export function DeleteAccount() {
  const { partner, signOut } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");

  function close() {
    setOpen(false);
    setTyped("");
  }

  async function confirm() {
    await requestAccountDeletion();
    await signOut(); // сессии больше нет, провайдер уведёт на главную
  }

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        <UserX className="size-4" aria-hidden /> {tr("delete-account.2")}
      </Button>
      <ConfirmDialog
        open={open}
        onClose={close}
        onConfirm={confirm}
        confirmDisabled={typed.trim().toLowerCase() !== CONFIRM_WORD()}
        title={tr("delete-account.3")}
        description={tr("delete-account.4", { GRACE_DAYS })}
        confirmLabel={tr("delete-account.2")}
      >
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>{tr("delete-account.5")}</li>
          <li>{tr("delete-account.6", { GRACE_DAYS })}</li>
          <li>{tr("delete-account.7", { GRACE_DAYS })}</li>
          <li>
            {partner
              ? tr("delete-account.8", { display_name: partner.display_name })
              : tr("delete-account.9")}
          </li>
        </ul>
        <TextField
          className="mt-5"
          label={tr("delete-account.10", { CONFIRM_WORD: CONFIRM_WORD() })}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
        />
      </ConfirmDialog>
    </>
  );
}
