"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HeartCrack } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/field";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { dissolveCouple } from "@/services/couple";

import { tr } from "@/lib/i18n/tr";
const CONFIRM_WORD = () => tr("dissolve-couple.1");

/** Опасная зона: расформирование пары. Требует ввести слово, чтобы нельзя было нажать случайно. */
export function DissolveCouple() {
  const { refresh } = useWorkspace();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");

  function close() {
    setOpen(false);
    setTyped("");
  }

  async function confirm() {
    await dissolveCouple();
    await refresh();
    router.replace("/couple");
  }

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        <HeartCrack className="size-4" aria-hidden /> {tr("dissolve-couple.2")}
      </Button>
      <ConfirmDialog
        open={open}
        onClose={close}
        onConfirm={confirm}
        confirmDisabled={typed.trim().toLowerCase() !== CONFIRM_WORD()}
        title={tr("dissolve-couple.3")}
        description={tr("dissolve-couple.4")}
        confirmLabel={tr("dissolve-couple.5")}
      >
        <TextField
          label={tr("delete-account.10", { CONFIRM_WORD: CONFIRM_WORD() })}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
        />
      </ConfirmDialog>
    </>
  );
}
