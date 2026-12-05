"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, Clock, Link2, LinkIcon, Users, XCircle, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace, homePathFor } from "@/components/providers/workspace-provider";
import { acceptInvitation, previewInvitation } from "@/services/couple";
import { authHref, extractInviteToken } from "@/lib/invite";
import { genericError } from "@/lib/errors";
import { formatDateRu } from "@/utils/days";
import type { InvitePreview, InviteState } from "@/types";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const dead: Record<Exclude<InviteState, "valid" | "own" | "in_couple">, { icon: LucideIcon; title: string; text: string }> = lazyI18n(() => ({
  expired: {
    icon: Clock,
    title: tr("invite-view.1"),
    text: tr("invite-view.2"),
  },
  used: {
    icon: CheckCircle2,
    title: tr("invite-view.3"),
    text: tr("invite-view.4"),
  },
  revoked: {
    icon: XCircle,
    title: tr("invite-view.5"),
    text: tr("invite-view.6"),
  },
  not_found: {
    icon: LinkIcon,
    title: tr("invite-view.7"),
    text: tr("invite-view.8"),
  },
}));

export function InviteView({ token }: { token: string }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const tokenOk = extractInviteToken(token) === token.toLowerCase() && token.length === 64;
  const userId = workspace.session?.user.id ?? null;
  const settled = workspace.status === "ready" || workspace.status === "signed-out";

  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ждём, пока станет ясно, вошёл ли человек: ответ зависит от того, чей это аккаунт.
  useEffect(() => {
    if (!settled || !tokenOk) return;
    let cancelled = false;
    previewInvitation(token.toLowerCase())
      .then((result) => {
        if (cancelled) return;
        setPreview(result);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token, tokenOk, settled, userId, attempt]);

  async function accept() {
    setPending(true);
    setError(null);
    try {
      await acceptInvitation(token.toLowerCase());
      await workspace.refresh();
      router.replace("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : genericError());
      setPending(false);
    }
  }

  const homeHref = workspace.status === "ready" ? homePathFor(workspace) : "/";
  const homeLabel = workspace.status === "ready" ? tr("invite-view.9") : tr("invite-view.10");

  if (!tokenOk) return <DeadEnd state="not_found" href={homeHref} label={homeLabel} />;

  if (failed) {
    return (
      <EmptyState
        icon={LinkIcon}
        tone="error"
        title={tr("invite-view.11")}
        description={tr("invite-view.12")}
        action={<Button onClick={() => setAttempt((n) => n + 1)}>{tr("invite-view.13")}</Button>}
      />
    );
  }

  if (!settled || !preview) {
    return (
      <div className="flex flex-col items-center gap-4" aria-busy="true">
        <Skeleton className="size-20 rounded-full" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-5 w-72" />
        <Skeleton className="mt-4 h-12 w-full" />
      </div>
    );
  }

  const { state } = preview;

  if (state === "own") {
    return (
      <EmptyState
        icon={Link2}
        title={tr("invite-view.14")}
        description={tr("invite-view.15")}
        action={<ButtonLink href="/dashboard">{tr("create-couple-view.5")}</ButtonLink>}
      />
    );
  }

  if (state === "in_couple") {
    return (
      <EmptyState
        icon={Users}
        title={tr("invite-view.16")}
        description={tr("invite-view.17")}
        action={
          <>
            <ButtonLink href="/settings">{tr("invite-view.18")}</ButtonLink>
            <ButtonLink href="/dashboard" variant="secondary">
              {tr("create-couple-view.6")}
            </ButtonLink>
          </>
        }
      />
    );
  }

  if (state !== "valid") return <DeadEnd state={state} href={homeHref} label={homeLabel} />;

  const inviter = preview.inviterName ?? tr("invite-view.19");
  const signedIn = Boolean(workspace.session);

  return (
    <div className="flex flex-col items-center text-center">
      <Avatar name={inviter} size="lg" />
      <h1 className="mt-6 font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        {tr("invite-view.20", { inviter })}
      </h1>
      <p className="mt-3 max-w-sm leading-relaxed text-ink-soft">
        {tr("invite-view.21")}
      </p>
      {preview.startDate && (
        <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent-50 px-4 py-2 text-sm ring-1 ring-accent-100">
          <CalendarDays className="size-4 text-accent-600" aria-hidden />
          {tr("dashboard-view.3", { v: formatDateRu(preview.startDate) })}
        </p>
      )}

      <div className="mt-8 w-full space-y-3">
        {signedIn ? (
          <>
            {error && <Alert tone="error" className="text-left">{error}</Alert>}
            <Button size="lg" fullWidth onClick={accept} loading={pending}>
              {tr("invite-view.22")}
            </Button>
            <p className="pt-1 text-sm text-ink-soft">
              {tr("invite-view.23", { v: workspace.profile?.display_name ?? workspace.session?.user.email, v2: " " })}
              <button type="button" onClick={() => void workspace.signOut()} className="font-medium text-accent-700 hover:underline">
                {tr("invite-view.24")}
              </button>
            </p>
          </>
        ) : (
          <>
            <ButtonLink href={authHref("/register", token)} size="lg" fullWidth>
              {tr("invite-view.25")}
            </ButtonLink>
            <ButtonLink href={authHref("/login", token)} variant="secondary" size="lg" fullWidth>
              {tr("invite-view.26")}
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  );
}

function DeadEnd({ state, href, label }: { state: keyof typeof dead; href: string; label: string }) {
  const { icon, title, text } = dead[state];
  return <EmptyState icon={icon} tone="error" title={title} description={text} action={<ButtonLink href={href}>{label}</ButtonLink>} />;
}
