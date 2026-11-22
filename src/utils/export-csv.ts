import { moodOf } from "@/lib/moods";
import { parseTodoTitle } from "@/utils/todo-title";
import { scheduleLabel } from "@/utils/habit-stats";
import type { CalendarEvent, Todo } from "@/types";

type Cell = string | number | boolean | null | undefined;

/**
 * Таблица в формате CSV, который сразу открывается в Excel и Google Таблицах:
 * разделитель «;» (как ждёт русская локаль), кодировка UTF-8 с меткой BOM.
 * Ячейки, начинающиеся с =, +, - или @, получают ведущий апостроф, чтобы чужой текст не выполнился как формула.
 */
export function toCsv(header: string[], rows: Cell[][]): string {
  const esc = (cell: Cell): string => {
    if (cell === null || cell === undefined) return "";
    let text = typeof cell === "boolean" ? (cell ? "да" : "нет") : String(cell);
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
  threads: { id: string; author_id: string; kind: string; body: string; resolved: boolean; created_at: string; media_path?: string | null }[];
  replies: { thread_id: string; author_id: string; body: string; created_at: string; media_path?: string | null }[];
  goals: { id: string; owner_id: string; scope: "shared" | "personal"; title: string; link: string | null; price: number; deadline: string | null; archived_at: string | null; created_at: string }[];
  contributions: { goal_id: string; user_id: string; amount: number; note: string | null; day: string }[];
  album: { uploaded_by: string; media_path: string; caption?: string | null; taken_on?: string | null; created_at: string; kind?: string | null }[];
};

/** Файл фото в архиве по ключу «бакет:путь». */
export type MediaNames = Map<string, string>;

const REPEAT: Record<string, string> = { weekly: "каждую неделю", monthly: "каждый месяц", yearly: "каждый год" };
const KIND: Record<string, string> = { complain: "Обидки", say: "Сказать", ask: "Спросить", suggest: "Предложить" };
const day10 = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");

/** Все таблицы архива: имя файла и содержимое. Пустые разделы пропускаются. */
export function buildCsvFiles(data: ExportData, media: MediaNames): { name: string; content: string }[] {
  const who = (id: string | null | undefined) => (id === data.me.id ? data.me.name : id && data.partner && id === data.partner.id ? data.partner.name : "Партнёр");
  const mediaFile = (bucket: string, path?: string | null) => (path ? media.get(`${bucket}:${path}`) ?? "" : "");
  const habitName = new Map(data.habits.map((h) => [h.id, h.title]));
  const files: { name: string; content: string }[] = [];
  const add = (name: string, header: string[], rows: Cell[][]) => { if (rows.length) files.push({ name, content: toCsv(header, rows) }); };

  add("Привычки.csv", ["Привычка", "Чья", "Расписание", "Норма за день", "Создана"],
    data.habits.map((h) => [h.title, h.scope === "shared" ? "общая" : who(h.owner_id), scheduleLabel(h) ?? "каждый день", h.target_value ? `${h.target_value} ${h.unit ?? ""}`.trim() : "", day10(h.created_at)]));
  add("Привычки - отметки.csv", ["Дата", "Привычка", "Кто отметил"],
    [...data.checkins].sort((a, b) => a.day.localeCompare(b.day)).map((m) => [m.day, habitName.get(m.habit_id) ?? "", who(m.user_id)]));
  add("Привычки - числа за день.csv", ["Дата", "Привычка", "Кто", "Значение"],
    [...data.progress].sort((a, b) => a.day.localeCompare(b.day)).map((p) => [p.day, habitName.get(p.habit_id) ?? "", who(p.user_id), p.value]));
  add("Настроение.csv", ["Дата", "Кто", "Настроение", "Заметка"],
    [...data.moods].sort((a, b) => a.day.localeCompare(b.day)).map((m) => [m.day, who(m.user_id), moodOf(m.mood)?.label ?? m.mood, m.note]));
  add("Дела.csv", ["Дело", "Комментарий", "Подпункты", "Для кого", "Срок", "Выполнено", "Кто выполнил", "Создано"],
    data.todos.map((t) => {
      const p = parseTodoTitle(t.title);
      return [p.cleanTitle, p.comment, p.subtasks.map((s) => `${s.done ? "[x]" : "[ ]"} ${s.title}`).join("; "),
        t.assignee_id ? who(t.assignee_id) : "оба", t.due_day, day10(t.done_at), t.done_at ? who(t.done_by) : "", day10(t.created_at)];
    }));
  add("Благодарности.csv", ["Дата", "Кто", "Текст"], [...data.gratitude].sort((a, b) => a.day.localeCompare(b.day)).map((g) => [g.day, who(g.user_id), g.text]));
  add("Желания.csv", ["Чьё желание", "Название", "Описание", "Ссылка", "Фото (файл в архиве)", "Добавлено"],
    data.wishes.map((w) => [who(w.owner_id), w.title, w.details, w.link, mediaFile("talk-media", w.media_path), day10(w.created_at)]));
  add("Календарь.csv", ["Название", "Заметка", "Начало", "Конец", "Время с", "Время до", "Повтор"],
    data.events.map((e) => [e.title, e.note, e.start_day, e.end_day, e.start_time, e.end_time, REPEAT[e.repeat ?? "none"] ?? ""]));

  const talkRows: Cell[][] = [];
  for (const t of [...data.threads].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    talkRows.push([KIND[t.kind] ?? t.kind, "Обращение", who(t.author_id), day10(t.created_at), t.body, t.resolved ? "решено" : "", mediaFile("talk-media", t.media_path)]);
    for (const r of data.replies.filter((x) => x.thread_id === t.id).sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      talkRows.push([KIND[t.kind] ?? t.kind, "Ответ", who(r.author_id), day10(r.created_at), r.body, "", mediaFile("talk-media", r.media_path)]);
    }
  }
  add("Разговоры.csv", ["Раздел", "Что это", "Автор", "Дата", "Текст", "Статус", "Фото (файл в архиве)"], talkRows);
  add("Альбом.csv", ["Файл в архиве", "Подпись", "Дата съёмки", "Кто загрузил", "Тип"],
    data.album.map((a) => [mediaFile("album-media", a.media_path), a.caption, a.taken_on ?? day10(a.created_at), who(a.uploaded_by), a.kind === "video" ? "видео" : "фото"]));

  const goalName = new Map(data.goals.map((g) => [g.id, g.title]));
  const savedOf = (id: string) => data.contributions.filter((c) => c.goal_id === id).reduce((sum, c) => sum + Number(c.amount), 0);
  add("Копилка.csv", ["Цель", "Чья", "Цена, ₽", "Накоплено, ₽", "Осталось, ₽", "Накопить к", "Ссылка", "Статус", "Создана"],
    data.goals.map((g) => [g.title, g.scope === "shared" ? "общая" : who(g.owner_id), g.price, savedOf(g.id), Math.max(0, Math.round((g.price - savedOf(g.id)) * 100) / 100), g.deadline, g.link, g.archived_at ? "в архиве" : savedOf(g.id) >= g.price && g.price > 0 ? "достигнута" : "копим", day10(g.created_at)]));
  add("Копилка - взносы.csv", ["Дата", "Цель", "Кто", "Сумма, ₽", "Комментарий"],
    [...data.contributions].sort((a, b) => a.day.localeCompare(b.day)).map((c) => [c.day, goalName.get(c.goal_id) ?? "", who(c.user_id), Number(c.amount), c.note]));
  return files;
}

/** Текст «Прочти меня» в начале архива. */
export function exportReadme(data: ExportData, createdAt: string, withMedia: boolean, skipped: number): string {
  const lines = [
    "Together: ваши данные",
    `Создано: ${createdAt}`,
    data.coupleStart ? `Вместе с: ${data.coupleStart}` : "",
    "",
    "Что внутри:",
    "• Таблицы .csv открываются в Excel, Numbers и Google Таблицах (кодировка UTF-8, разделитель «;»).",
    "• В архив попало всё, что вы видите в приложении: ваши записи и общие записи пары, в том числе партнёра.",
    withMedia ? "• Папка «Фото» содержит фото и видео. Имя файла указано в таблицах." : "• Фото и видео в этот архив не включены.",
    skipped > 0 ? `• Не удалось скачать файлов: ${skipped}. Список в файле «Не скачалось.txt».` : "",
    "",
    "Пароль, настройки уведомлений и технические данные в архив не входят.",
  ];
  return lines.filter((l, i) => l !== "" || lines[i - 1] !== "").join("\r\n");
}
