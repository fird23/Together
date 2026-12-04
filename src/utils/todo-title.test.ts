import { describe, expect, it } from "vitest";
import { TODO_STORED_MAX, cleanTodoTitle, encodeTodoTitle, parseTodoTitle, type Subtask } from "@/utils/todo-title";

const sub = (n: number): Subtask[] => Array.from({ length: n }, (_, i) => ({ id: String(1763500000000 + i), title: `Подпункт ${i + 1}`, done: false }));

describe("название дела с подпунктами", () => {
  it("простое название остаётся строкой", () => {
    expect(encodeTodoTitle("  Купить хлеб ", "", [])).toBe("Купить хлеб");
    expect(parseTodoTitle("Купить хлеб")).toEqual({ cleanTitle: "Купить хлеб", comment: "", subtasks: [] });
  });
  it("комментарий и подпункты переживают сохранение и чтение", () => {
    const stored = encodeTodoTitle("Поездка", "взять паспорта", sub(3));
    const back = parseTodoTitle(stored);
    expect(back.cleanTitle).toBe("Поездка");
    expect(back.comment).toBe("взять паспорта");
    expect(back.subtasks).toHaveLength(3);
    expect(cleanTodoTitle(stored)).toBe("Поездка");
  });
  it("причина прежней ошибки: несколько подпунктов не умещались в 120 символов", () => {
    expect(encodeTodoTitle("Поездка", "", sub(3)).length).toBeGreaterThan(120);
  });
  it("новый лимит вмещает десятки подпунктов", () => {
    expect(encodeTodoTitle("Поездка", "заметка", sub(30)).length).toBeLessThan(TODO_STORED_MAX);
  });
});

describe("цвет подпунктов", () => {
  it("сохраняется при записи и чтении названия дела", () => {
    const raw = encodeTodoTitle("Поездка", "", [{ id: "1", title: "Билеты", done: false, color: "rose" }, { id: "2", title: "Отель", done: true }]);
    const parsed = parseTodoTitle(raw);
    expect(parsed.subtasks[0].color).toBe("rose");
    expect(parsed.subtasks[1].color).toBeUndefined();
    expect(parsed.cleanTitle).toBe("Поездка");
  });
});
