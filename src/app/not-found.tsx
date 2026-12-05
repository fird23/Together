import { Compass } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";

import { tr } from "@/lib/i18n/tr";
export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-milk px-5">
      <div className="flex flex-col items-center">
        <Logo className="mb-10" />
        <EmptyState
          icon={Compass}
          title={tr("not-found.1")}
          description={tr("not-found.2")}
          action={<ButtonLink href="/">{tr("invite-view.10")}</ButtonLink>}
        />
      </div>
    </div>
  );
}
