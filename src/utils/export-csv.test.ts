import { describe, expect, it } from "vitest";
import { buildCsvFiles, toCsv, type ExportData } from "@/utils/export-csv";
import { encodeTodoTitle } from "@/utils/todo-title";
import type { Todo } from "@/types";

describe("toCsv", () => {
  it("BOM, разделитель «;» и переводы строк для Excel", () => {
    const csv = toCsv(["A", "B"], [["x", 1]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toBe("\uFEFFA;B\r\nx;1\r\n");
  });
  it("экранирует кавычки, точку с запятой и переносы строк", () => {
    expect(toCsv(["T"], [['a "b"; c\nd']])).toContain('"a ""b""; c\nd"');
  });
  it("не даёт тексту стать формулой", () => {
    expect(toCsv(["T"], [["=1+1"], ["@cmd"], ["-5 дел"]])).toContain("'=1+1");
    expect(toCsv(["T"], [["@cmd"]])).toContain("'@cmd");
    expect(toCsv(["N"], [[-5]])).toContain("\r\n-5\r\n"); // настоящие числа не трогаем
  });
  it("пустые значения и булевы", () => {
    expect(toCsv(["A", "B", "C"], [[null, undefined, true]])).toBe("\uFEFFA;B;C\r\n;;да\r\n");
  });
});

const base = (): ExportData => ({
  me: { id: "me", name: "Аня" }, partner: { id: "p", name: "Макс" }, coupleStart: "2024-09-10",
  habits: [], checkins: [], progress: [], moods: [], todos: [], gratitude: [], wishes: [], events: [], threads: [], replies: [], album: [], goals: [], contributions: [],
});

describe("buildCsvFiles", () => {
  it("пустые разделы не создают файлов", () => {
    expect(buildCsvFiles(base(), new Map())).toEqual([]);
  });
  it("дело с подпунктами раскладывается по колонкам", () => {
    const stored = encodeTodoTitle("Поездка", "взять паспорта", [{ id: "1", title: "билеты", done: true }, { id: "2", title: "отель", done: false }]);
    const todo = { id: "t", couple_id: "c", created_by: "me", title: stored, assignee_id: "p", due_day: "2026-12-01", done_at: null, done_by: null, created_at: "2026-11-01T10:00:00Z", color: null, sort_order: 0 } as unknown as Todo;
    const file = buildCsvFiles({ ...base(), todos: [todo] }, new Map()).find((f) => f.name === "Дела.csv")!;
    // в ячейке есть «;», поэтому она в кавычках
    expect(file.content).toContain('Поездка;взять паспорта;"[x] билеты; [ ] отель"');
    expect(file.content).toContain("Макс");
  });
  it("настроение показывает название, а не внутренний код", () => {
    const file = buildCsvFiles({ ...base(), moods: [{ user_id: "p", day: "2026-11-18", mood: "good", note: null }] }, new Map())[0];
    expect(file.name).toBe("Настроение.csv");
    expect(file.content).toContain("Макс");
    expect(file.content).not.toContain(";good;");
  });
  it("разговор: обращение и ответ идут подряд, фото подставляется из карты файлов", () => {
    const data = { ...base(), threads: [{ id: "x", author_id: "me", kind: "say", body: "Привет", resolved: false, created_at: "2026-11-01T10:00:00Z", media_path: "c/1.jpg" }], replies: [{ thread_id: "x", author_id: "p", body: "Ответ", created_at: "2026-11-01T11:00:00Z" }] };
    const file = buildCsvFiles(data, new Map([["talk-media:c/1.jpg", "Фото/Разговоры/1.jpg"]])).find((f) => f.name === "Разговоры.csv")!;
    const rows = file.content.trim().split("\r\n");
    expect(rows[1]).toContain("Обращение");
    expect(rows[1]).toContain("Фото/Разговоры/1.jpg");
    expect(rows[2]).toContain("Ответ");
  });
});

describe("копилка в экспорте", () => {
  const goals = [{ id: "g1", owner_id: "me", scope: "shared" as const, title: "Отпуск", link: null, price: 10000, deadline: "2027-05-01", archived_at: null, created_at: "2026-11-01T10:00:00Z" }];
  const contributions = [{ goal_id: "g1", user_id: "p", amount: 2500, note: "с премии", day: "2026-11-10" }, { goal_id: "g1", user_id: "me", amount: 1000, note: null, day: "2026-11-12" }];
  it("считает накопленное и остаток по цели", () => {
    const file = buildCsvFiles({ ...base(), goals, contributions }, new Map()).find((f) => f.name === "Копилка.csv")!;
    expect(file.content).toContain("Отпуск;общая;10000;3500;6500;2027-05-01");
    expect(file.content).toContain("копим");
  });
  it("взносы идут по датам и с названием цели", () => {
    const file = buildCsvFiles({ ...base(), goals, contributions }, new Map()).find((f) => f.name === "Копилка - взносы.csv")!;
    const rows = file.content.trim().split("\r\n");
    expect(rows[1]).toBe("2026-11-10;Отпуск;Макс;2500;с премии");
    expect(rows[2]).toContain("Аня");
  });
});
