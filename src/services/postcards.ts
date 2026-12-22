import { db } from "@/lib/supabase";
import { reportDbFailure } from "@/lib/errors";
import { cleanDesign, type CardDesign } from "@/utils/postcard";

export type PostcardRow = { id: string; author_id: string; to_id: string | null; design: CardDesign; created_at: string; opened_at: string | null };

/** Открытки, которые видит этот человек: подаренные ему и созданные им. null — запрос не удался. */
export async function listPostcards(coupleId: string): Promise<PostcardRow[] | null> {
  const { data, error } = await db().from("postcards").select("id,author_id,to_id,design,created_at,opened_at").eq("couple_id", coupleId).order("created_at", { ascending: false });
  if (error) { reportDbFailure(error); return null; }
  return (data ?? []).map((row) => ({ ...(row as unknown as PostcardRow), design: cleanDesign(row.design) }));
}

/** Сохраняет открытку: toId пусто — остаётся у автора. Бросает ошибку базы. */
export async function sendPostcard(coupleId: string, authorId: string, toId: string | null, design: CardDesign): Promise<void> {
  const { error } = await db().from("postcards").insert({ couple_id: coupleId, author_id: authorId, to_id: toId, design: cleanDesign(design) });
  if (error) throw error;
}

/** Получатель открыл подарок. Повторное открытие дату не меняет. */
export async function markPostcardOpened(id: string): Promise<boolean> {
  const { error } = await db().from("postcards").update({ opened_at: new Date().toISOString() }).eq("id", id).is("opened_at", null);
  return !error;
}

export async function deletePostcard(id: string): Promise<boolean> {
  const { error } = await db().from("postcards").delete().eq("id", id);
  return !error;
}
