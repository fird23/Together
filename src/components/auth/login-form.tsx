"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { TextField, PasswordField } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { AuthHeading } from "@/components/layout/auth-shell";
import { ResendButton } from "@/components/auth/resend-button";
import { useValidatedForm } from "@/hooks/use-validated-form";
import { loginSchema } from "@/lib/validation";
import { signIn } from "@/services/auth";
import { AppError } from "@/lib/errors";
import { authHref, extractInviteToken } from "@/lib/invite";

import { tr } from "@/lib/i18n/tr";
export function LoginForm({ invite, next }: { invite?: string; next?: string }) {
  const token = extractInviteToken(invite);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);

  const { errors, formError, pending, handleSubmit } = useValidatedForm(loginSchema, async (data) => {
    setUnconfirmedEmail(null);
    try {
      await signIn(data.email, data.password);
      // Дальше человека уводит GuestGate: на приглашение, на запомненную страницу или на подключение к паре.
    } catch (e) {
      if (e instanceof AppError && e.code === "email_not_confirmed") setUnconfirmedEmail(data.email);
      throw e;
    }
  });

  return (
    <>
      <AuthHeading title={tr("login-form.1")} description={tr("login-form.2")} />
      {token && (
        <Alert tone="info" className="mb-5" title={tr("login-form.4")}>
          {tr("login-form.3")}
        </Alert>
      )}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
          autoComplete="current-password"
          placeholder={tr("login-form.6")}
          error={errors.password}
          disabled={pending}
        />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-accent-700 hover:underline">
            {tr("login-form.7")}
          </Link>
        </div>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Button type="submit" size="lg" fullWidth loading={pending}>
          {tr("login-form.8")}
        </Button>
      </form>
      {unconfirmedEmail && (
        <div className="mt-4">
          <ResendButton email={unconfirmedEmail} redirectPath={token ? `/invite/${token}` : "/login"} />
        </div>
      )}
      <p className="mt-8 text-center text-ink-soft">
        {tr("login-form.9", { v: " " })}
        <Link href={authHref("/register", invite, next)} className="font-medium text-accent-700 hover:underline">
          {tr("login-form.10")}
        </Link>
      </p>
    </>
  );
}
