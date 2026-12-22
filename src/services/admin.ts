import { db } from "@/lib/supabase";
import { AppError, dbError, explainDb } from "@/lib/errors";
import { buildLabel, platformName } from "@/lib/app-info";
import type { AdminOverview, AdminStats, AdminTicket, AdminUserDetail, AdminUserRow, AuditEntry, ErrorGroup, TicketStatus } from "@/types";

import { tr } from "@/lib/i18n/tr";
/** Администратор ли текущий пользователь. Любая ошибка (например, миграция не применена) значит «нет». */
export async function isAdmin(): Promise<boolean> {
  try {
    const { data, error } = await db().rpc("is_admin");
    return !error && data === true;
  } catch {
    return false;
  }
}

/** Отмечает, что пользователь открыл приложение (для счётчиков активности). Тихо, не чаще раза в 30 минут. */
export async function touchLastSeen(): Promise<void> {
  try {
    const key = "together:last-seen";
    const last = Number(window.localStorage.getItem(key) ?? 0);
    if (Date.now() - last < 30 * 60_000) return;
    const { error } = await db().rpc("touch_last_seen", { p_platform: platformName(), p_build: await buildLabel() });
    if (!error) window.localStorage.setItem(key, String(Date.now()));
  } catch {
    /* не критично */
  }
}

export async function getAdminStats(): Promise<AdminStats> {
  const { data, error } = await db().rpc("admin_stats");
  if (error) throw explainDb(error);
  return data as AdminStats;
}

export async function listAllTickets(status: TicketStatus | "all"): Promise<AdminTicket[]> {
  const base = "id,kind,message,status,admin_reply,created_at,updated_at,email,display_name,meta";
  const run = async (columns: string) => {
    let query = db().from("support_tickets").select(columns).order("created_at", { ascending: false }).limit(100);
    if (status !== "all") query = query.eq("status", status);
    return query;
  };
  let { data, error } = await run(`${base},attachments`);
  if (error) ({ data, error } = await run(base)); // миграция 030 ещё не применена
  if (error) throw dbError(error);
  return (data ?? []) as unknown as AdminTicket[];
}

/** Ответ и/или новый статус. При новом ответе автору уходит уведомление (триггер в базе). */
export async function updateTicket(id: string, patch: { status?: TicketStatus; admin_reply?: string | null }) {
  const { error, data } = await db().from("support_tickets").update(patch).eq("id", id).select("id");
  if (error) throw dbError(error);
  if (!data?.length) throw new AppError(tr("admin.2"));
}

export async function listAudit(): Promise<AuditEntry[]> {
  const { data, error } = await db()
    .from("admin_audit_log")
    .select("id,action,target,details,created_at")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw dbError(error);
  return (data ?? []) as AuditEntry[];
}

/** Общий отчёт (миграция 035). Если её ещё нет, возвращает null, и панель покажет прежнюю сводку. */
export async function getAdminOverview(): Promise<AdminOverview | null> {
  const { data, error } = await db().rpc("admin_overview");
  if (error) return null;
  return data as AdminOverview;
}

export async function getAdminErrors(): Promise<ErrorGroup[]> {
  const { data, error } = await db().rpc("admin_errors");
  if (error) return [];
  return (data ?? []) as ErrorGroup[];
}

/** Список пользователей с поиском по имени и почте (миграция 048). Показывает только данные аккаунта. */
export async function listAdminUsers(search: string, offset: number): Promise<{ total: number; users: AdminUserRow[] }> {
  const { data, error } = await db().rpc("admin_users", { p_search: search.trim() || null, p_limit: 30, p_offset: offset });
  if (error) throw explainDb(error, tr("adminu.migration"));
  return data as { total: number; users: AdminUserRow[] };
}

/** Профиль одного человека: аккаунт, пара, устройства, обращения. Каждое открытие попадает в журнал действий. */
export async function getAdminUser(id: string): Promise<AdminUserDetail> {
  const { data, error } = await db().rpc("admin_user_detail", { p_user: id });
  if (error) throw explainDb(error, tr("admin.1"));
  return data as AdminUserDetail;
}
