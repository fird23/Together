import { downloadZip } from "client-zip";
import { db } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/paged";
import { signedUrls } from "@/lib/signed-urls";
import { AppError } from "@/lib/errors";
import { buildCsvFiles, exportReadme, type ExportData, type ExportPerson, type MediaNames } from "@/utils/export-csv";

import { tr, currentLocale } from "@/lib/i18n/tr";
const ALBUM = "album-media";
const TALK = "talk-media";
const HERO = "couple-photos";

type Row = Record<string, unknown>;

/** Читает таблицу пары целиком (постранично). Если таблицы нет (миграция не применена), возвращает пусто. */
async function all<T>(table: string, filter: { column: string; value: string } | { column: string; values: string[] }, orderBy: string[]): Promise<T[]> {
  const { rows } = await fetchAllRows<T>((from, to) => {
    let query = db().from(table).select("*");
    query = "values" in filter ? query.in(filter.column, filter.values) : query.eq(filter.column, filter.value);
    for (const column of orderBy) query = query.order(column);
    return query.range(from, to);
  });
  return rows;
}

/** Всё, что человек видит в приложении, одним набором. Доступ ограничивают политики базы (RLS). */
export async function loadExportData(coupleId: string, me: ExportPerson, partner: ExportPerson | null, coupleStart: string | null): Promise<ExportData> {
  const habits = await all<ExportData["habits"][number]>("habits", { column: "couple_id", value: coupleId }, ["created_at", "id"]);
  const habitIds = habits.map((h) => h.id);
  const [checkins, progress, moods, todos, gratitude, wishes, watchlist, postcards, boards, boardItems, events, threads, replies, album, goals, contributions] = await Promise.all([
    habitIds.length ? all<ExportData["checkins"][number]>("habit_checkins", { column: "habit_id", values: habitIds }, ["day", "habit_id", "user_id"]) : [],
    habitIds.length ? all<ExportData["progress"][number]>("habit_progress", { column: "habit_id", values: habitIds }, ["day", "habit_id", "user_id"]) : [],
    all<ExportData["moods"][number]>("mood_entries", { column: "couple_id", value: coupleId }, ["day", "user_id"]),
    all<ExportData["todos"][number]>("todos", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<ExportData["gratitude"][number]>("gratitude_notes", { column: "couple_id", value: coupleId }, ["day", "user_id"]),
    all<ExportData["wishes"][number]>("wishlist_items", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<NonNullable<ExportData["watchlist"]>[number]>("watchlist_items", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<NonNullable<ExportData["postcards"]>[number]>("postcards", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<NonNullable<ExportData["boards"]>[number]>("boards", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<NonNullable<ExportData["boardItems"]>[number]>("board_items", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<ExportData["events"][number]>("calendar_events", { column: "couple_id", value: coupleId }, ["start_day", "id"]),
    all<ExportData["threads"][number]>("talk_threads", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<ExportData["replies"][number]>("talk_replies", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<ExportData["album"][number]>("album_photos", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<ExportData["goals"][number]>("savings_goals", { column: "couple_id", value: coupleId }, ["created_at", "id"]),
    all<ExportData["contributions"][number]>("savings_contributions", { column: "couple_id", value: coupleId }, ["day", "id"]),
  ]);
  return { me, partner, coupleStart, habits, checkins, progress: progress.map((p) => ({ ...p, value: Number(p.value) })), moods, todos, gratitude, wishes, watchlist, postcards, boards, boardItems, events, threads, replies, album, goals: goals.map((g) => ({ ...g, price: Number(g.price) })), contributions: contributions.map((c) => ({ ...c, amount: Number(c.amount) })) };
}

export type MediaItem = { bucket: string; path: string; name: string };

const ext = (path: string) => (/\.(\w{2,5})$/.exec(path)?.[1] ?? "jpg").toLowerCase();

/** Какие файлы войдут в архив и как они там называются. Названия начинаются с даты, чтобы папки сортировались по времени. */
export function planMedia(data: ExportData, heroPaths: string[]): MediaItem[] {
  const items: MediaItem[] = [];
  const seen = new Set<string>();
  const add = (bucket: string, path: string | null | undefined, folder: string, date: string | null | undefined) => {
    if (!path || seen.has(`${bucket}:${path}`)) return;
    seen.add(`${bucket}:${path}`);
    const id = path.split("/").pop()!.replace(/\.\w+$/, "").slice(0, 8);
    items.push({ bucket, path, name: `${tr("export.1")}${folder}/${(date ?? "").slice(0, 10) || tr("export.2")}_${id}.${ext(path)}` });
  };
  for (const a of data.album) add(ALBUM, a.media_path, tr("admin-overview.17"), a.taken_on ?? a.created_at);
  for (const t of data.threads) add(TALK, t.media_path, tr("dashboard-view.19"), t.created_at);
  for (const r of data.replies) add(TALK, r.media_path, tr("dashboard-view.19"), r.created_at);
  for (const w of data.wishes) add(TALK, w.media_path, tr("export.3"), w.created_at);
  for (const w of data.watchlist ?? []) add(TALK, w.media_path, tr("export.watch.folder"), w.created_at);
  for (const path of heroPaths) add(HERO, path, tr("export.4"), null);
  return items;
}

export async function listHeroPaths(coupleId: string): Promise<string[]> {
  const { data } = await db().from("hero_photos").select("path").eq("couple_id", coupleId);
  return ((data ?? []) as Row[]).map((r) => r.path as string).filter(Boolean);
}

export type ExportProgress = { phase: "data" | "media" | "zip"; done: number; total: number };

/**
 * Собирает ZIP: таблицы CSV, файл «Прочти меня» и (по желанию) фото и видео.
 * Файлы скачиваются по несколько штук сразу; отмена через AbortSignal прерывает сборку.
 */
export async function buildExport(options: {
  coupleId: string; me: ExportPerson; partner: ExportPerson | null; coupleStart: string | null;
  withMedia: boolean; signal: AbortSignal; onProgress: (p: ExportProgress) => void;
}): Promise<{ blob: Blob; skipped: number }> {
  const { coupleId, me, partner, coupleStart, withMedia, signal, onProgress } = options;
  const check = () => { if (signal.aborted) throw new AppError(tr("export.5")); };

  onProgress({ phase: "data", done: 0, total: 1 });
  const data = await loadExportData(coupleId, me, partner, coupleStart);
  check();

  const planned = withMedia ? planMedia(data, await listHeroPaths(coupleId)) : [];
  const names: MediaNames = new Map(planned.map((m) => [`${m.bucket}:${m.path}`, m.name]));
  const csv = buildCsvFiles(data, names);

  // Скачиваем файлы заранее, а не внутри ZIP: так видно прогресс и можно пропустить недоступные
  const media: { name: string; blob: Blob }[] = [];
  const skippedNames: string[] = [];
  let done = 0;
  onProgress({ phase: "media", done, total: planned.length });
  const byBucket = new Map<string, MediaItem[]>();
  for (const item of planned) byBucket.set(item.bucket, [...(byBucket.get(item.bucket) ?? []), item]);
  for (const [bucket, items] of byBucket) {
    for (let i = 0; i < items.length; i += 100) {
      const chunk = items.slice(i, i + 100);
      const urls = await signedUrls(bucket, chunk.map((m) => m.path));
      let next = 0;
      const worker = async () => {
        while (next < chunk.length) {
          check();
          const item = chunk[next++];
          try {
            const url = urls[item.path];
            const response = url ? await fetch(url, { signal }) : null;
            if (!response || !response.ok) throw new Error("not ok");
            media.push({ name: item.name, blob: await response.blob() });
          } catch {
            if (signal.aborted) throw new AppError(tr("export.5"));
            skippedNames.push(item.name);
          }
          onProgress({ phase: "media", done: ++done, total: planned.length });
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    }
  }
  check();

  onProgress({ phase: "zip", done: 0, total: 1 });
  const stamp = new Date().toLocaleString(currentLocale());
  const files = [
    { name: tr("export.6"), input: exportReadme(data, stamp, withMedia, skippedNames.length) },
    ...csv.map((f) => ({ name: f.name, input: f.content })),
    ...media.map((m) => ({ name: m.name, input: m.blob })),
    ...(skippedNames.length ? [{ name: tr("export.7"), input: skippedNames.join("\r\n") }] : []),
  ];
  const blob = await downloadZip(files).blob();
  return { blob, skipped: skippedNames.length };
}

/** Размер фото и видео в альбоме (для подсказки перед скачиванием). Остальные фото небольшие. */
export async function estimateMediaBytes(coupleId: string): Promise<{ bytes: number; count: number }> {
  const { data } = await db().from("album_photos").select("size_bytes").eq("couple_id", coupleId);
  const rows = (data ?? []) as Row[];
  return { bytes: rows.reduce((sum, r) => sum + Number(r.size_bytes ?? 0), 0), count: rows.length };
}
