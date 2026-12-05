"use client";

import { useRef, useState } from "react";
import { PasswordField } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useValidatedForm } from "@/hooks/use-validated-form";
import { changePasswordSchema } from "@/lib/validation";
import { changePassword } from "@/services/auth";

import { tr } from "@/lib/i18n/tr";
export function ChangePasswordForm({ email }: { email: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState(false);

  const { errors, formError, pending, handleSubmit } = useValidatedForm(changePasswordSchema, async (data) => {
    setSaved(false);
    await changePassword(email, data.currentPassword, data.newPassword);
    formRef.current?.reset();
    setSaved(true);
  });

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      <PasswordField name="currentPassword" label={tr("change-password-form.1")} autoComplete="current-password" error={errors.currentPassword} disabled={pending} />
      <PasswordField
        name="newPassword"
        label={tr("change-password-form.2")}
        autoComplete="new-password"
        hint={tr("change-password-form.3")}
        error={errors.newPassword}
        disabled={pending}
      />
      <PasswordField name="confirmPassword" label={tr("change-password-form.4")} autoComplete="new-password" error={errors.confirmPassword} disabled={pending} />
      {formError && <Alert tone="error">{formError}</Alert>}
      {saved && !formError && <Alert tone="success">{tr("change-password-form.5")}</Alert>}
      <Button type="submit" variant="secondary" loading={pending}>
        {tr("change-password-form.6")}
      </Button>
    </form>
  );
}
