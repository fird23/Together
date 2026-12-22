import { moodOf } from "@/lib/moods";
import { parseTodoTitle } from "@/utils/todo-title";
import { scheduleLabel } from "@/utils/habit-stats";
import type { CalendarEvent, Todo } from "@/types";

import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";
import { lazyI18n } from "@/lib/i18n/lazy";
type Cell = string | number | boolean | null | undefined;

/**
 * Таблица в формате CSV, который сразу открывается в Excel и Google Таблицах:
 * разделитель «;» (как ждёт русская локаль), кодировка UTF-8 с меткой BOM.
 * Ячейки, начинающиеся с =, +, - или @, получают ведущий апостроф, чтобы чужой текст не выполнился как формула.
 */
export function toCsv(header: string[], rows: Cell[][]): string {
  const esc = (cell: Cell): string => {
    if (cell === null || cell === undefined) return "";
    let text = typeof cell === "boolean" ? (cell ? tr("export-csv.1") : tr("admin-overview.60")) : String(cell);
    if (typeof cell === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return "\uFEFF" + [header, ...rows].map((row) => row.map(esc).join(";")).join("\r\n") + "\r\n";
}

export type ExportPerson = { id: string; name: string };
export type ExportHabit = { id: string; owner_id: string | null; scope: "shared" | "personal"; title: string; created_at: string; week_days?: number[] | null; per_week?: number | null; target_value?: number | null; unit?: string | null };
export type ExportData = {
  me: ExportPerson;
  partner: ExportPerson | null;
  coupleStart: string | null;
  habits: ExportHabit[];
  checkins: { habit_id: string; user_id: string; day: string }[];
  progress: { habit_id: string; user_id: string; day: string; value: number }[];
  moods: { user_id: string; day: string; mood: string; note: string | null }[];
  todos: Todo[];
  gratitude: { user_id: string; day: string; text: string }[];
  wishes: { owner_id: string; title: string; details: string | null; link: string | null; media_path: string | null; created_at: string }[];
  events: CalendarEvent[];
  /** Списки «посмотреть» и «почитать». Поле необязательное: у старых наборов данных его нет. */
  /** Открытки, которые видел этот человек (текст и подпись; картинку можно скачать в приложении). */
  postcards?: { author_id: string; to_id: string | null; design: { text?: string; sign?: string }; created_at: string; opened_at: string | null }[];
  /** Холсты и объекты на них с подписями (рисунки и фигуры без текста тоже перечислены). */
  boards?: { id: string; title: string }[];
  boardItems?: { board_id: string; kind: string; data: { text?: string }; created_by: string; created_at: string }[];
  watchlist?: { added_by: string; kind: "watch" | "read"; format: string | null; title: string; note: string | null; link: string | null; media_path: string | null; status: "want" | "doing" | "done"; ratings: Record<string, number>; done_at: string | null; created_at: string }[];
  threads: { id: string; author_id: string; kind: string; body: string; resolved: boolean; created_at: string; media_path?: string | null }[];
  replies: { thread_id: string; author_id: string; body: string; created_at: string; media_path?: string | null }[];
  goals: { id: string; owner_id: string; scope: "shared" | "personal"; title: string; link: string | null; price: number; deadline: string | null; archived_at: string | null; created_at: string }[];
  contributions: { goal_id: string; user_id: string; amount: number; note: string | null; day: string }[];
  album: { uploaded_by: string; media_path: string; caption?: string | null; taken_on?: string | null; created_at: string; kind?: string | null }[];
};

/** Файл фото в архиве по ключу «бакет:путь». */
export type MediaNames = Map<string, string>;

const REPEAT: Record<string, string> = lazyI18n(() => ({ daily: tr("export-csv.11"), weekly: tr("export-csv.2"), monthly: tr("export-csv.3"), yearly: tr("export-csv.4") }));
const KIND: Record<string, string> = lazyI18n(() => ({ complain: tr("talk-preview.1"), say: tr("talk-preview.2"), ask: tr("talk-preview.3"), suggest: tr("talk-preview.4") }));
const day10 = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");

/** Все таблицы архива: имя файла и содержимое. Пустые разделы пропускаются. */
export function buildCsvFiles(data: ExportData, media: MediaNames): { name: string; content: string }[] {
  const who = (id: string | null | undefined) => (id === data.me.id ? data.me.name : id && data.partner && id === data.partner.id ? data.partner.name : tr("couple-hero.7"));
  const mediaFile = (bucket: string, path?: string | null) => (path ? media.get(`${bucket}:${path}`) ?? "" : "");
  const habitName = new Map(data.habits.map((h) => [h.id, h.title]));
  const files: { name: string; content: string }[] = [];
  const add = (name: string, header: string[], rows: Cell[][]) => { if (rows.length) files.push({ name, content: toCsv(header, rows) }); };

  add(tr("export-csv.5"), [tr("export-csv.6"), tr("export-csv.7"), tr("habit-form.26"), tr("export-csv.8"), tr("export-csv.9")],
    data.habits.map((h) => [h.title, h.scope === "shared" ? tr("export-csv.10") : who(h.owner_id), scheduleLabel(h) ?? tr("export-csv.11"), h.target_value ? `${h.target_value} ${h.unit ?? ""}`.trim() : "", day10(h.created_at)]));
  add(tr("export-csv.12"), [tr("edit-start-date.2"), tr("export-csv.6"), tr("export-csv.13")],
    [...data.checkins].sort((a, b) => a.day.localeCompare(b.day)).map((m) => [m.day, habitName.get(m.habit_id) ?? "", who(m.user_id)]));
  add(tr("export-csv.14"), [tr("edit-start-date.2"), tr("export-csv.6"), tr("export-csv.15"), tr("export-csv.16")],
    [...data.progress].sort((a, b) => a.day.localeCompare(b.day)).map((p) => [p.day, habitName.get(p.habit_id) ?? "", who(p.user_id), p.value]));
  add(tr("export-csv.17"), [tr("edit-start-date.2"), tr("export-csv.15"), tr("dashboard-view.8"), tr("calendar-event-modal.23")],
    [...data.moods].sort((a, b) => a.day.localeCompare(b.day)).map((m) => [m.day, who(m.user_id), moodOf(m.mood)?.label ?? m.mood, m.note]));
  add(tr("export-csv.18"), [tr("export-csv.19"), tr("goal-detail.23"), tr("todo-edit-form.3"), tr("export-csv.20"), tr("due-date-button.3"), tr("habit-detail.22"), tr("export-csv.21"), tr("export-csv.22")],
    data.todos.map((t) => {
      const p = parseTodoTitle(t.title);
      return [p.cleanTitle, p.comment, p.subtasks.map((s) => `${s.done ? "[x]" : "[ ]"} ${s.title}`).join("; "),
        t.assignee_id ? who(t.assignee_id) : tr("export-csv.23"), t.due_day, day10(t.done_at), t.done_at ? who(t.done_by) : "", day10(t.created_at)];
    }));
  add(tr("export-csv.24"), [tr("edit-start-date.2"), tr("export-csv.15"), tr("export-csv.25")], [...data.gratitude].sort((a, b) => a.day.localeCompare(b.day)).map((g) => [g.day, who(g.user_id), g.text]));
  add(tr("export-csv.26"), [tr("export-csv.27"), tr("calendar-event-modal.10"), tr("export-csv.28"), tr("export-csv.29"), tr("export-csv.30"), tr("export-csv.31")],
    data.wishes.map((w) => [who(w.owner_id), w.title, w.details, w.link, mediaFile("talk-media", w.media_path), day10(w.created_at)]));
  add(tr("export.watch.file"), [tr("export.watch.list"), tr("export.watch.format"), tr("export.watch.title"), tr("export.watch.note"), tr("export-csv.29"), tr("export.watch.status"), tr("export.watch.ratings"), tr("export.watch.by"), tr("export-csv.31"), tr("export.watch.done"), tr("export-csv.30")],
    (data.watchlist ?? []).map((w) => [w.kind === "watch" ? tr("export.watch.listWatch") : tr("export.watch.listRead"), w.format ? tr(`media.format.${w.format}` as MessageKey) : "", w.title, w.note, w.link,
      tr((w.status === "want" ? "media.status.want" : `media.status.${w.status}.${w.kind}`) as MessageKey),
      Object.entries(w.ratings).map(([id, n]) => `${who(id)}: ${n}/5`).join("; "), who(w.added_by), day10(w.created_at), day10(w.done_at), mediaFile("talk-media", w.media_path)]));
  add(tr("export.cards.file"), [tr("export.cards.from"), tr("export.cards.to"), tr("export.cards.text"), tr("export.cards.sign"), tr("export-csv.31"), tr("export.cards.opened")],
    (data.postcards ?? []).map((c) => [who(c.author_id), c.to_id ? who(c.to_id) : tr("cards.card.self"), c.design.text ?? "", c.design.sign ?? "", day10(c.created_at), day10(c.opened_at)]));
  const boardTitle = new Map((data.boards ?? []).map((b) => [b.id, b.title]));
  add(tr("export.boards.file"), [tr("export.boards.board"), tr("export.boards.kind"), tr("export.boards.text"), tr("export.boards.by"), tr("export-csv.31")],
    (data.boardItems ?? []).map((i) => [boardTitle.get(i.board_id) ?? "", tr(`export.boards.kind.${i.kind}` as MessageKey), i.data.text ?? "", who(i.created_by), day10(i.created_at)]));
  add(tr("export-csv.32"), [tr("calendar-event-modal.10"), tr("calendar-event-modal.23"), tr("calendar-event-modal.19"), tr("calendar-event-modal.20"), tr("export-csv.33"), tr("export-csv.34"), tr("calendar-event-modal.21")],
    data.events.map((e) => [e.title, e.note, e.start_day, e.end_day, e.start_time, e.end_time, REPEAT[e.repeat ?? "none"] ?? ""]));

  const talkRows: Cell[][] = [];
  for (const t of [...data.threads].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    talkRows.push([KIND[t.kind] ?? t.kind, tr("admin-view.29"), who(t.author_id), day10(t.created_at), t.body, t.resolved ? tr("export-csv.35") : "", mediaFile("talk-media", t.media_path)]);
    for (const r of data.replies.filter((x) => x.thread_id === t.id).sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      talkRows.push([KIND[t.kind] ?? t.kind, tr("support-view.22"), who(r.author_id), day10(r.created_at), r.body, "", mediaFile("talk-media", r.media_path)]);
    }
  }
  add(tr("export-csv.36"), [tr("export-csv.37"), tr("export-csv.38"), tr("export-csv.39"), tr("edit-start-date.2"), tr("export-csv.25"), tr("export-csv.40"), tr("export-csv.30")], talkRows);
  add(tr("export-csv.41"), [tr("export-csv.42"), tr("album-lightbox.11"), tr("export-csv.43"), tr("export-csv.44"), tr("export-csv.45")],
    data.album.map((a) => [mediaFile("album-media", a.media_path), a.caption, a.taken_on ?? day10(a.created_at), who(a.uploaded_by), a.kind === "video" ? tr("export-csv.46") : tr("talk-view.28")]));

  const goalName = new Map(data.goals.map((g) => [g.id, g.title]));
  const savedOf = (id: string) => data.contributions.filter((c) => c.goal_id === id).reduce((sum, c) => sum + Number(c.amount), 0);
  add(tr("export-csv.47"), [tr("goal-detail.1"), tr("export-csv.7"), tr("goal-form.19"), tr("export-csv.48"), tr("export-csv.49"), tr("export-csv.50"), tr("export-csv.29"), tr("export-csv.40"), tr("export-csv.9")],
    data.goals.map((g) => [g.title, g.scope === "shared" ? tr("export-csv.10") : who(g.owner_id), g.price, savedOf(g.id), Math.max(0, Math.round((g.price - savedOf(g.id)) * 100) / 100), g.deadline, g.link, g.archived_at ? tr("export-csv.51") : savedOf(g.id) >= g.price && g.price > 0 ? tr("export-csv.52") : tr("export-csv.53"), day10(g.created_at)]));
  add(tr("export-csv.54"), [tr("edit-start-date.2"), tr("goal-detail.1"), tr("export-csv.15"), tr("goal-detail.22"), tr("goal-detail.23")],
    [...data.contributions].sort((a, b) => a.day.localeCompare(b.day)).map((c) => [c.day, goalName.get(c.goal_id) ?? "", who(c.user_id), Number(c.amount), c.note]));
  return files;
}

/** Текст «Прочти меня» в начале архива. */
export function exportReadme(data: ExportData, createdAt: string, withMedia: boolean, skipped: number): string {
  const lines = [
    tr("export-csv.55"),
    tr("export-csv.56", { createdAt }),
    data.coupleStart ? tr("export-csv.57", { coupleStart: data.coupleStart }) : "",
    "",
    tr("export-csv.58"),
    tr("export-csv.59"),
    tr("export-csv.60"),
    withMedia ? tr("export-csv.61") : tr("export-csv.62"),
    skipped > 0 ? tr("export-csv.63", { skipped }) : "",
    "",
    tr("export-csv.64"),
  ];
  return lines.filter((l, i) => l !== "" || lines[i - 1] !== "").join("\r\n");
}
