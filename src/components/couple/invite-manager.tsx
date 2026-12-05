"use client";

import { useEffect, useState } from "react";
import { Link2, RefreshCw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InviteLinkCard } from "@/components/couple/invite-link-card";
import { getPendingInvitationExpiry, regenerateInvitation, revokeInvitation } from "@/services/couple";
import { genericError } from "@/lib/errors";
import { formatDateRu, todayISO } from "@/utils/days";

import { tr } from "@/lib/i18n/tr";
const untilText = (iso: string) => tr("invite-manager.1", { v: formatDateRu(todayISO(new Date(iso))) });

/** Что с приглашением: активно, не создано или только что выпущено новое. */
export function InviteManager({ coupleId }: { coupleId: string }) {
  const [expiry, setExpiry] = useState<string | null | undefined>(undefined); // undefined — ещё грузим
  const [freshUrl, setFreshUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getPendingInvitationExpiry()
      .then((value) => !cancelled && setExpiry(value))
      .catch((e: unknown) => {
        if (cancelled) return;
        setExpiry(null);
        setError(e instanceof Error ? e.message : genericError());
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const token = await regenerateInvitation(coupleId);
      setFreshUrl(`${window.location.origin}/invite/${token}`);
      setExpiry(await getPendingInvitationExpiry());
    } catch (e) {
      setError(e instanceof Error ? e.message : genericError());
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    await revokeInvitation();
    setFreshUrl(null);
    setExpiry(null);
    setError(null);
  }

  return (
    <Card padding="lg" className="mt-6">
      <h2 className="flex items-center gap-2.5 font-serif text-xl font-semibold">
        <Link2 className="size-5 text-accent-600" aria-hidden /> {tr("invite-manager.2")}
      </h2>

      <div className="mt-5 space-y-4">
        {error && <Alert tone="error">{error}</Alert>}

        {expiry === undefined ? (
          <Skeleton className="h-24 w-full" />
        ) : freshUrl ? (
          <InviteLinkCard
            url={freshUrl}
            note={`${tr("invite-manager.3")} ${expiry ? untilText(expiry) : tr("invite-manager.5")} ${tr("invite-manager.4")}`}
          />
        ) : expiry ? (
          <Alert tone="info" title={tr("invite-manager.7", { v: untilText(expiry) })}>
            {tr("invite-manager.6")}
          </Alert>
        ) : (
          <Alert tone="info" title={tr("invite-manager.9")}>
            {tr("invite-manager.8")}
          </Alert>
        )}

        {expiry !== undefined && (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button variant={expiry || freshUrl ? "secondary" : "primary"} onClick={create} loading={busy}>
              <RefreshCw className="size-4" aria-hidden /> {expiry || freshUrl ? tr("invite-manager.10") : tr("invite-manager.11")}
            </Button>
            {(expiry || freshUrl) && (
              <Button variant="ghost" onClick={() => setConfirmOpen(true)} disabled={busy}>
                <XCircle className="size-4" aria-hidden /> {tr("invite-manager.12")}
              </Button>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={revoke}
        title={tr("invite-manager.13")}
        description={tr("invite-manager.14")}
        confirmLabel={tr("invite-manager.12")}
      />
    </Card>
  );
}
