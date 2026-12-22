
import { tr } from "@/lib/i18n/tr";
export const genericError = () => tr("errors.1");

export type AppErrorCode = "email_not_confirmed" | "unknown";

/** Ошибка с понятным пользователю текстом. */
export class AppError extends Error {
  code: AppErrorCode;
  /** Что случилось с запросом к базе (если ошибка пришла из базы). */
  issue: DbProblem = "other";
  constructor(message: string, code: AppErrorCode = "unknown") {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

type LikeError = { message?: string; code?: string; status?: number; details?: string } | null | undefined;

export type DbProblem = "schema" | "offline" | "denied" | "other";

/**
 * Что на самом деле случилось с запросом к базе. «Нет миграции» бывает только когда база сама говорит,
 * что не нашла таблицу, колонку или функцию: так её отличают от обрыва связи, отказа в доступе и прочих сбоев.
 */
export function diagnoseDb(error: LikeError): { problem: DbProblem; column: string | null } {
  const message = (error?.message ?? "").toLowerCase();
  const code = error?.code ?? "";
  const column = /'([a-z_0-9]+)' column/.exec(error?.message ?? "")?.[1] ?? /column "?([a-z_0-9.]+?)"? (?:of relation|does not exist)/.exec(error?.message ?? "")?.[1]?.split(".").pop() ?? null;
  if (["42P01", "42703", "42883", "PGRST200", "PGRST202", "PGRST204", "PGRST205"].includes(code)
    || /could not find the .* (column|table|function)|schema cache|relation ".*" does not exist|column .* does not exist|function .* does not exist|bucket not found/.test(message)) return { problem: "schema", column };
  if (message.includes("failed to fetch") || message.includes("network") || message.includes("load failed") || error?.status === 0) return { problem: "offline", column: null };
  if (code === "42501" || code === "PGRST301" || error?.status === 401 || error?.status === 403 || message.includes("row-level security") || message.includes("permission denied") || message.includes("jwt")) return { problem: "denied", column: null };
  return { problem: "other", column: null };
}

/**
 * Текст ошибки для человека. Подсказку про обновление базы (hint) показываем, только если база действительно
 * не нашла нужную таблицу или колонку. В остальных случаях говорим, что случилось на самом деле,
 * а технические подробности оставляем в консоли для разработчика.
 */
export function explainDb(error: LikeError, hint?: string): AppError {
  const { problem } = diagnoseDb(error);
  if (error && problem === "other") console.warn("[db]", error.code ?? "", error.message ?? error);
  const result = problem === "schema" && hint ? new AppError(hint) : problem === "offline" ? new AppError(tr("errors.8")) : problem === "denied" ? new AppError(tr("errors.denied")) : dbError(error);
  result.issue = problem;
  return result;
}

/**
 * Некоторые сервисы по старой схеме возвращают null или false, когда запрос не удался. Чтобы экран всё равно мог
 * сказать, что произошло на самом деле, сервис записывает ошибку сюда, а экран забирает готовый текст.
 */
let lastFailure: LikeError = null;
export function reportDbFailure(error: LikeError) { lastFailure = error ?? null; }
export function lastDbFailure(hint: string, fallback?: string): string {
  const error = lastFailure;
  lastFailure = null;
  const explained = explainDb(error, hint);
  return explained.issue === "other" && fallback && !/[А-Яа-яЁё]/.test(error?.message ?? "") ? fallback : explained.message;
}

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

/** Текст ошибки для показа человеку: у AppError он уже готов, у всего остального общая фраза. */
export const errorText = (e: unknown) => (e instanceof AppError ? e.message : genericError());
