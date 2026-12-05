
import { tr } from "@/lib/i18n/tr";
export const genericError = () => tr("errors.1");

export type AppErrorCode = "email_not_confirmed" | "unknown";

/** Ошибка с понятным пользователю текстом. */
export class AppError extends Error {
  code: AppErrorCode;
  constructor(message: string, code: AppErrorCode = "unknown") {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

type LikeError = { message?: string; code?: string; status?: number } | null | undefined;

/** Переводит ошибки Supabase Auth на русский. */
export function authError(error: LikeError): AppError {
  const message = (error?.message ?? "").toLowerCase();
  const code = error?.code ?? "";

  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return new AppError(tr("errors.2"), "email_not_confirmed");
  }
  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return new AppError(tr("errors.3"));
  }
  if (code === "user_already_exists" || message.includes("already registered")) {
    return new AppError(tr("errors.4"));
  }
  if (code === "same_password" || message.includes("different from the old password")) {
    return new AppError(tr("errors.5"));
  }
  if (code === "weak_password" || message.includes("password should be")) {
    return new AppError(tr("errors.6"));
  }
  if (code.includes("rate_limit") || message.includes("rate limit") || error?.status === 429) {
    return new AppError(tr("errors.7"));
  }
  if (message.includes("failed to fetch") || message.includes("network")) {
    return new AppError(tr("errors.8"));
  }
  return new AppError(genericError());
}

/**
 * Ошибки наших SQL-функций уже написаны по-русски — их показываем как есть.
 * Всё остальное (технические сообщения базы) скрываем за общей фразой.
 */
export function dbError(error: LikeError): AppError {
  const message = error?.message ?? "";
  if (/[А-Яа-яЁё]/.test(message)) return new AppError(message);
  if (message.toLowerCase().includes("failed to fetch")) {
    return new AppError(tr("errors.8"));
  }
  // Лимит названия дела в базе: комментарий и подпункты хранятся внутри названия (миграция 038 расширяет лимит)
  if (message.includes("todos_title_check")) {
    return new AppError(tr("errors.9"));
  }
  return new AppError(genericError());
}
