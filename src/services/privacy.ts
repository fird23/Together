import { db } from "@/lib/supabase";
import { AppError, explainDb } from "@/lib/errors";

import { tr } from "@/lib/i18n/tr";
/** Видит ли партнёр мои отметки в вишлистах. По умолчанию — нет. */
export async function getShareWishlistMarks(userId: string): Promise<boolean> {
  const { data, error } = await db().from("wishlist_mark_sharing").select("share").eq("user_id", userId).maybeSingle();
  if (error) throw explainDb(error, tr("privacy.1"));
  return data?.share === true;
}

export async function setShareWishlistMarks(userId: string, share: boolean) {
  const { error } = await db().from("wishlist_mark_sharing").upsert({ user_id: userId, share, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new AppError(tr("privacy.2"));
}

/** Видит ли партнёр мои личные цели в копилке. По умолчанию нет. */
export async function getShareSavings(userId: string): Promise<boolean> {
  const { data, error } = await db().from("savings_sharing").select("share").eq("user_id", userId).maybeSingle();
  if (error) throw explainDb(error, tr("privacy.3"));
  return data?.share === true;
}

export async function setShareSavings(userId: string, share: boolean) {
  const { error } = await db().from("savings_sharing").upsert({ user_id: userId, share, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new AppError(tr("privacy.2"));
}
