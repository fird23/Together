"use client";

import { TriangleAlert } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { EmptyState } from "@/components/ui/empty-state";
import { Button, ButtonLink } from "@/components/ui/button";

import { tr } from "@/lib/i18n/tr";
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-milk px-5">
      <div className="flex flex-col items-center">
        <Logo className="mb-10" />
        <EmptyState
          icon={TriangleAlert}
          tone="error"
          title={tr("error.1")}
          description={tr("error.2")}
          action={
            <>
              <Button onClick={reset}>{tr("error.3")}</Button>
              <ButtonLink href="/" variant="secondary">
                {tr("invite-view.10")}
              </ButtonLink>
            </>
          }
        />
      </div>
    </div>
  );
}
