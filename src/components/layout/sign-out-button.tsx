"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { tr } from "@/lib/i18n/tr";

/** Кнопка «Выйти из аккаунта». После выхода провайдер сам ведёт на главную. */
export function SignOutButton({ className }: { className?: string }) {
  const { signOut } = useWorkspace();
  const [leaving, setLeaving] = useState(false);
  return (
    <Button variant="secondary" className={className} loading={leaving} onClick={() => { setLeaving(true); void signOut(); }}>
      <LogOut className="size-4" aria-hidden /> {leaving ? tr("menu.signingOut") : tr("menu.signOut")}
    </Button>
  );
}
