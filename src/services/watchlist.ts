import { db } from "@/lib/supabase";
import { reportDbFailure } from "@/lib/errors";
import { cleanRatings, type MediaFormat, type MediaKind, type MediaStatus } from "@/utils/media";

export type MediaRow = {
  id: string; added_by: string; kind: MediaKind; format: MediaFormat | null; title: string; note: string | null;
  link: string | null; media_path: string | null; status: MediaStatus; ratings: Record<string, number>;
  done_at: string | null; created_at: string;
};
export type MediaFields = { format: MediaFormat | null; title: string; note: string | null; link: string | null; media_path: string | null };

const COLUMNS = "id,added_by,kind,format,title,note,link,media_path,status,ratings,done_at,created_at";

/** Все записи одного списка пары. null — запрос не удался. */
export async function listMedia(coupleId: string, kind: MediaKind): Promise<MediaRow[] | null> {
  const { data, error } = await db().from("watchlist_items").select(COLUMNS).eq("couple_id", coupleId).eq("kind", kind).order("created_at", { ascending: false });
  if (error) { reportDbFailure(error); return null; }
  return (data ?? []).map((row) => ({ ...(row as unknown as MediaRow), ratings: cleanRatings(row.ratings) }));
}

/** Создаёт запись (existingId пусто) или меняет существующую. Бросает ошибку базы. */
export async function saveMedia(coupleId: string, userId: string, kind: MediaKind, existingId: string | null, fields: MediaFields): Promise<void> {
  const { error } = existingId
    ? await db().from("watchlist_items").update(fields).eq("id", existingId)
    : await db().from("watchlist_items").insert({ couple_id: coupleId, added_by: userId, kind, ...fields });
  if (error) throw error;
}

/** Переводит запись в другой статус. «Готово» запоминает дату, возврат в планы её стирает. */
export async function setMediaStatus(id: string, status: MediaStatus): Promise<boolean> {
  const { error } = await db().from("watchlist_items").update({ status, done_at: status === "done" ? new Date().toISOString() : null }).eq("id", id);
  return !error;
}

/** Записывает оценки целиком. База не даст изменить чужую оценку. */
export async function setMediaRatings(id: string, ratings: Record<string, number>): Promise<boolean> {
  const { error } = await db().from("watchlist_items").update({ ratings }).eq("id", id);
  return !error;
}

export async function deleteMedia(id: string): Promise<boolean> {
  const { error } = await db().from("watchlist_items").delete().eq("id", id);
  return !error;
}
