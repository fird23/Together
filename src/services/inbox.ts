import { db } from "@/lib/supabase";
import { dbError, explainDb } from "@/lib/errors";

import { tr } from "@/lib/i18n/tr";
export type InboxItem = { id: string; title: string; body: string; url: string | null; tag: string | null; created_at: string; read_at: string | null };

const HINT = () => tr("inbox.1");

export async function listInbox(): Promise<InboxItem[]> {
  const { data, error } = await db().from("notifications").select("id,title,body,url,tag,created_at,read_at").order("created_at", { ascending: false }).limit(40);
  if (error) throw explainDb(error, HINT());
  return (data ?? []) as InboxItem[];
}

export async function markRead(ids: string[]) {
  if (ids.length === 0) return;
  const { error } = await db().from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids).is("read_at", null);
  if (error) throw dbError(error);
}

export async function clearInbox() {
  const { error } = await db().from("notifications").delete().not("id", "is", null);
  if (error) throw dbError(error);
}
