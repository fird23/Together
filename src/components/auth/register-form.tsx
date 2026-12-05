"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, MailCheck, UserRound } from "lucide-react";
import { TextField, PasswordField } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { AuthHeading } from "@/components/layout/auth-shell";
import { ResendButton } from "@/components/auth/resend-button";
import { useValidatedForm } from "@/hooks/use-validated-form";
import { registerSchema } from "@/lib/validation";
import { signUp } from "@/services/auth";
import { authHref, extractInviteToken } from "@/lib/invite";

import { tr } from "@/lib/i18n/tr";
export function RegisterForm({ invite, next }: { invite?: string; next?: string }) {
  const token = extractInviteToken(invite);
  const redirectPath = token ? `/invite/${token}` : "/login";
  const [sentTo, setSentTo] = useState<string | null>(null);

  const { errors, formError, pending, handleSubmit } = useValidatedForm(registerSchema, async (data) => {
    const { signedIn } = await signUp({ ...data, redirectTo: `${window.location.origin}${redirectPath}` });
    // Если подтверждение email выключено, сессия уже есть, и GuestGate сам переведёт на подключение к паре.
    if (!signedIn) setSentTo(data.email);
  });

  if (sentTo) {
    return (
      <div>
        <span className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
          <MailCheck className="size-6" aria-hidden />
        </span>
        <AuthHeading
          title={tr("register-form.1")}
          description={tr("register-form.2", { sentTo })}
        />
        <ResendButton email={sentTo} redirectPath={redirectPath} />
        <ButtonLink href={authHref("/login", invite, next)} variant="ghost" fullWidth className="mt-3">
          {tr("forgot-password-form.4")}
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <AuthHeading title={tr("register-form.3")} description={tr("register-form.4")} />
      {token && (
        <Alert tone="info" className="mb-5" title={tr("login-form.4")}>
          {tr("register-form.5")}
        </Alert>
      )}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField
          name="name"
          label={tr("register-form.6")}
          icon={UserRound}
          autoComplete="given-name"
          placeholder={tr("register-form.7")}
          hint={tr("register-form.8")}
          error={errors.name}
          disabled={pending}
        />
        <TextField
          name="email"
          type="email"
          label="Email"
          icon={Mail}
          autoComplete="email"
          placeholder="name@example.com"
          error={errors.email}
          disabled={pending}
        />
        <PasswordField
          name="password"
          label={tr("login-form.5")}
          autoComplete="new-password"
          placeholder={tr("register-form.9")}
          hint={tr("register-form.10")}
          error={errors.password}
          disabled={pending}
        />
        <div>
          <label className="flex items-start gap-3 text-sm leading-relaxed text-ink-soft">
            <input type="checkbox" name="consent" disabled={pending} aria-invalid={Boolean(errors.consent)} className="mt-1 size-4 shrink-0 accent-[var(--c-accent-600,#4b57a0)]" />
            <span>
              {tr("register-form.11")} <Link href="/terms" target="_blank" className="font-medium text-accent-700 underline">{tr("page.71")}</Link> {tr("register-form.12")} <Link href="/privacy" target="_blank" className="font-medium text-accent-700 underline">{tr("page.91")}</Link>.
            </span>
          </label>
          {errors.consent && <p className="mt-1.5 text-sm text-danger" role="alert">{errors.consent}</p>}
        </div>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Button type="submit" size="lg" fullWidth loading={pending}>
          {tr("login-form.10")}
        </Button>
      </form>
      <p className="mt-8 text-center text-ink-soft">
        {tr("register-form.13", { v: " " })}
        <Link href={authHref("/login", invite, next)} className="font-medium text-accent-700 hover:underline">
          {tr("login-form.8")}
        </Link>
      </p>
    </>
  );
}
