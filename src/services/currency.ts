import { db } from "@/lib/supabase";
import { explainDb } from "@/lib/errors";
import { tr } from "@/lib/i18n/tr";
import type { CurrencyCode } from "@/utils/money";

/** Меняет валюту копилки для пары. Суммы не пересчитываются. Бросает понятную ошибку. */
export async function setCoupleCurrency(code: CurrencyCode): Promise<void> {
  const { error } = await db().rpc("set_couple_currency", { p_currency: code });
  if (error) throw explainDb(error, tr("currency.error"));
}
