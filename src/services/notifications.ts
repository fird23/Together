import { db } from "@/lib/supabase";
import { AppError, dbError, diagnoseDb, explainDb, genericError } from "@/lib/errors";
import type { NotificationPrefs } from "@/types";

import { tr } from "@/lib/i18n/tr";
const HINT = () => tr("notifications.1");

/** Какой миграцией появилась каждая необязательная настройка (остальные есть с самого начала, миграция 013). */
export const PREF_MIGRATION: Partial<Record<keyof NotificationPrefs, string>> = {
  support_replies: "039", morning_hour: "039", quiet_enabled: "039", quiet_from: "039", quiet_to: "039", paused_until: "039",
  savings: "041", event_reminders: "046",
  partner_talk: "052", partner_todos: "052", partner_gratitude: "052", partner_wishes: "052", partner_album: "052", partner_calendar: "052", partner_cards: "052",
  partner_boards: "053", hide_previews: "053",
};

export const defaultPrefs = (): NotificationPrefs => ({
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  habits: true, habits_hour: 20, dates: true, events: true, partner_mood: true, partner_habits: false,
  support_replies: true, event_reminders: true, savings: true,
  partner_talk: true, partner_todos: true, partner_gratitude: true, partner_wishes: true, partner_album: true, partner_calendar: true, partner_cards: true, partner_boards: true, hide_previews: false, morning_hour: 9, quiet_enabled: false, quiet_from: 23, quiet_to: 8, paused_until: null,
});

export async function getPrefs(userId: string): Promise<NotificationPrefs> {
  const { data, error } = await db().from("notification_prefs").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw explainDb(error, HINT());
  return { ...defaultPrefs(), ...(data ?? {}) } as NotificationPrefs;
}

export type SaveResult = { unsaved: (keyof NotificationPrefs)[] };

/**
 * Сохраняет настройки. Если в базе нет какой-то из необязательных колонок (не применена её миграция),
 * остальные настройки всё равно сохраняются, а в ответе перечислено, что не сохранилось.
 * Любая другая ошибка (нет связи, нет доступа) пробрасывается как есть и миграциями не объясняется.
 */
export async function savePrefs(userId: string, prefs: NotificationPrefs): Promise<SaveResult> {
  const payload: Record<string, unknown> = { user_id: userId, ...prefs, updated_at: new Date().toISOString() };
  const unsaved: (keyof NotificationPrefs)[] = [];
  for (let attempt = 0; attempt < 8; attempt++) {
    const { error } = await db().from("notification_prefs").upsert(payload, { onConflict: "user_id" });
    if (!error) return { unsaved };
    const { problem, column } = diagnoseDb(error);
    if (problem === "schema" && column && column in PREF_MIGRATION && column in payload) {
      delete payload[column];
      unsaved.push(column as keyof NotificationPrefs);
      continue;
    }
    throw explainDb(error, HINT());
  }
  throw new AppError(genericError());
}

export async function saveSubscription(userId: string, sub: PushSubscription) {
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new AppError(tr("notifications.3"));
  const { error } = await db().from("push_subscriptions").upsert(
    { user_id: userId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth },
    { onConflict: "endpoint" },
  );
  if (error) throw dbError(error);
}

export async function removeSubscription(endpoint: string) {
  const { error } = await db().from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) throw dbError(error);
}
