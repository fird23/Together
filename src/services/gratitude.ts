import { db } from "@/lib/supabase";
import { dbError, explainDb } from "@/lib/errors";
import type { GratitudeNote } from "@/types";

import { tr } from "@/lib/i18n/tr";
export async function listGratitude(coupleId: string): Promise<GratitudeNote[]> {
  const { data, error } = await db().from("gratitude_notes").select("id,user_id,day,text,created_at").eq("couple_id", coupleId).order("day", { ascending: false }).limit(120);
  if (error) throw explainDb(error, tr("gratitude.1"));
  return (data ?? []) as GratitudeNote[];
}

/** Одна запись в день на человека: повторное сохранение заменяет текст. */
export async function saveGratitude(coupleId: string, userId: string, day: string, text: string) {
  const { error } = await db().from("gratitude_notes").upsert({ couple_id: coupleId, user_id: userId, day, text: text.trim() }, { onConflict: "couple_id,user_id,day" });
  if (error) throw dbError(error);
}
