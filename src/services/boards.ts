import { db } from "@/lib/supabase";
import { reportDbFailure } from "@/lib/errors";
import { cleanData, isKind, type BoardItem, type ItemData } from "@/utils/board";

export type BoardRow = { id: string; created_by: string; title: string; created_at: string; updated_at: string };

/** Строка таблицы board_items в виде объекта холста. Незнакомый вид объекта пропускается (null). */
export function rowToItem(row: { id: string; kind: string; data: unknown; created_by: string; created_at: string }): BoardItem | null {
  if (!isKind(row.kind)) return null;
  return { id: row.id, kind: row.kind, data: cleanData(row.kind, row.data), created_by: row.created_by, created_at: row.created_at };
}

/** Холсты пары, последние правки сверху. null — запрос не удался. */
export async function listBoards(coupleId: string): Promise<BoardRow[] | null> {
  const { data, error } = await db().from("boards").select("id,created_by,title,created_at,updated_at").eq("couple_id", coupleId).order("updated_at", { ascending: false });
  if (error) { reportDbFailure(error); return null; }
  return (data ?? []) as BoardRow[];
}

/** Создаёт холст и возвращает его номер. Бросает ошибку базы. */
export async function createBoard(coupleId: string, userId: string, title: string): Promise<string> {
  const { data, error } = await db().from("boards").insert({ couple_id: coupleId, created_by: userId, title }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

export async function renameBoard(id: string, title: string): Promise<boolean> {
  const { error } = await db().from("boards").update({ title }).eq("id", id);
  return !error;
}

export async function deleteBoard(id: string): Promise<boolean> {
  const { error } = await db().from("boards").delete().eq("id", id);
  return !error;
}

/** Все объекты холста в порядке создания (последний лежит выше всех). null — запрос не удался. */
export async function listItems(boardId: string): Promise<BoardItem[] | null> {
  const { data, error } = await db().from("board_items").select("id,kind,data,created_by,created_at").eq("board_id", boardId).order("created_at", { ascending: true }).order("id", { ascending: true }).limit(2000);
  if (error) { reportDbFailure(error); return null; }
  return (data ?? []).flatMap((row) => { const item = rowToItem(row); return item ? [item] : []; });
}

export async function insertItem(coupleId: string, boardId: string, item: BoardItem): Promise<boolean> {
  const { error } = await db().from("board_items").insert({ id: item.id, board_id: boardId, couple_id: coupleId, created_by: item.created_by, kind: item.kind, data: item.data, created_at: item.created_at });
  return !error;
}

export async function updateItem(id: string, data: ItemData): Promise<boolean> {
  const { error } = await db().from("board_items").update({ data }).eq("id", id);
  return !error;
}

export async function deleteItems(ids: string[]): Promise<boolean> {
  const { error } = await db().from("board_items").delete().in("id", ids);
  return !error;
}
