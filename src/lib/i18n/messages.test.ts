import { describe, expect, it } from "vitest";
import { MESSAGES, translate, type MessageKey } from "@/lib/i18n/messages";

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(",");

describe("словари интерфейса", () => {
  const keys = Object.keys(MESSAGES.ru) as MessageKey[];

  it("в английском словаре те же ключи, что и в русском", () => {
    expect(Object.keys(MESSAGES.en).sort()).toEqual([...keys].sort());
  });

  it("нет пустых текстов", () => {
    for (const key of keys) {
      expect(MESSAGES.ru[key].trim(), `ru: ${key}`).not.toBe("");
      expect(MESSAGES.en[key].trim(), `en: ${key}`).not.toBe("");
    }
  });

  it("подстановки {name} совпадают в обоих языках", () => {
    for (const key of keys) expect(placeholders(MESSAGES.en[key]), key).toBe(placeholders(MESSAGES.ru[key]));
  });

  it("подставляет значения", () => {
    expect(translate("en", "appearance.dialogTitle", { name: "Rose" })).toBe("“Rose” theme");
    expect(translate("ru", "appearance.dialogTitle", { name: "Роза" })).toBe("Тема «Роза»");
  });
});
