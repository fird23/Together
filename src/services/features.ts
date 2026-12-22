import { db } from "@/lib/supabase";
import { dbError, explainDb } from "@/lib/errors";
import type { CoupleFeatures } from "@/types";

import { tr } from "@/lib/i18n/tr";
/** Включает или отключает блоки у обоих партнёров. Данные не удаляются. */
export async function updateFeatures(coupleId: string, features: CoupleFeatures) {
  const { data, error } = await db()
    .from("couples")
    .update({ features, updated_at: new Date().toISOString() })
    .eq("id", coupleId)
    .select("id");
  if (error) throw explainDb(error, tr("features.1"));
  if (!data?.length) throw dbError({ message: tr("features.2") });
}
