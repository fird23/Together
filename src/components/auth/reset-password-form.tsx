"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LinkIcon } from "lucide-react";
import { PasswordField } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { AuthHeading } from "@/components/layout/auth-shell";
import { FullScreenLoader } from "@/components/providers/gates";
import { useWorkspace, homePathFor } from "@/components/providers/workspace-provider";
import { useValidatedForm } from "@/hooks/use-validated-form";
import { resetPasswordSchema } from "@/lib/validation";
import { setNewPassword } from "@/services/auth";

import { tr } from "@/lib/i18n/tr";
export function ResetPasswordForm() {
  const workspace = useWorkspace();
  const router = useRouter();
  const [done, setDone] = useState(false);

  const { errors, formError, pending, handleSubmit } = useValidatedForm(resetPasswordSchema, async (data) => {
    await setNewPassword(data.newPassword);
    setDone(true);
  });

  if (workspace.status === "loading") return <FullScreenLoader label={tr("reset-password-form.1")} />;

  if (done) {
    return (
      <div>
        <span className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="size-6" aria-hidden />
        </span>
        <AuthHeading title={tr("reset-password-form.2")} description={tr("reset-password-form.3")} />
        <Button size="lg" fullWidth onClick={() => router.replace(homePathFor(workspace))}>
          {tr("connect-view.10")}
        </Button>
      </div>
    );
  }

  // Форма нужна только тем, кто пришёл по ссылке из письма.
  if (!workspace.recovery) {
    return (
      <EmptyState
        icon={LinkIcon}
        tone="error"
        title={tr("reset-password-form.4")}
        description={tr("reset-password-form.5")}
        action={<ButtonLink href="/forgot-password">{tr("reset-password-form.6")}</ButtonLink>}
      />
    );
  }

  return (
    <>
      <AuthHeading title={tr("change-password-form.2")} description={tr("reset-password-form.7")} />
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <PasswordField
          name="newPassword"
          label={tr("change-password-form.2")}
          autoComplete="new-password"
          placeholder={tr("register-form.9")}
          hint={tr("register-form.10")}
          error={errors.newPassword}
          disabled={pending}
        />
        <PasswordField
          name="confirmPassword"
          label={tr("reset-password-form.8")}
          autoComplete="new-password"
          error={errors.confirmPassword}
          disabled={pending}
        />
        {formError && <Alert tone="error">{formError}</Alert>}
        <Button type="submit" size="lg" fullWidth loading={pending}>
          {tr("reset-password-form.9")}
        </Button>
      </form>
    </>
  );
}
