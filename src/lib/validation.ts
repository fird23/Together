import { z } from "zod";
import { todayISO } from "@/utils/days";
import { extractInviteToken } from "@/lib/invite";

import { tr } from "@/lib/i18n/tr";
/**
 * Схемы проверки данных. Используются и в формах (мгновенные подсказки),
 * и на сервере (настоящая защита) — правила в одном месте.
 */

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: () => tr("validation.1") }));

export const passwordSchema = z
  .string()
  .min(8, { error: () => tr("validation.2") })
  .max(72, { error: () => tr("validation.3") })
  .regex(/[A-Za-zА-Яа-яЁё]/, { error: () => tr("validation.4") })
  .regex(/\d/, { error: () => tr("validation.5") });

export const nameSchema = z
  .string()
  .trim()
  .min(2, { error: () => tr("validation.6") })
  .max(40, { error: () => tr("validation.7") });

/** Дата начала отношений: YYYY-MM-DD, существующая, не из будущего. */
export const startDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: () => tr("validation.8") })
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), { error: () => tr("validation.9") })
  .refine((v) => v >= "1950-01-01", { error: () => tr("validation.10") })
  .refine((v) => v <= todayISO(), { error: () => tr("validation.11") });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: () => tr("validation.12") }),
});

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  /** Галочка «Принимаю соглашение и политику»: без неё аккаунт не создаётся. */
  consent: z.any().refine((value) => value === "on", { error: () => tr("validation.13") }),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const profileNameSchema = z.object({ name: nameSchema });

export const joinInviteSchema = z.object({
  invite: z
    .string()
    .trim()
    .min(1, { error: () => tr("validation.14") })
    .refine((v) => extractInviteToken(v) !== null, { error: () => tr("validation.15") }),
});

export const createCoupleSchema = z.object({ startDate: startDateSchema });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: () => tr("validation.16") }),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, { error: () => tr("change-password-form.4") }),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    error: () => tr("validation.17"),
    path: ["confirmPassword"],
  });

export const resetPasswordSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, { error: () => tr("change-password-form.4") }),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    error: () => tr("validation.17"),
    path: ["confirmPassword"],
  });

/** Превращает ошибки Zod в { имяПоля: "первое сообщение" }. */
export function firstErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!(key in result)) result[key] = issue.message;
  }
  return result;
}
