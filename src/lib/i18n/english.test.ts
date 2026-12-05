import { afterEach, describe, expect, it } from "vitest";
import { lazyI18n } from "@/lib/i18n/lazy";
import { setCurrentLang, tr } from "@/lib/i18n/tr";
import { moodOf, MOOD_GROUPS } from "@/lib/moods";
import { RELEASES, kindLabel, localizeRelease } from "@/lib/changelog";
import { formatDateRu, pluralRu } from "@/utils/days";
import { emailSchema } from "@/lib/validation";

afterEach(() => setCurrentLang("ru"));

describe("английский интерфейс", () => {
  it("tr берёт текст по текущему языку", () => {
    expect(tr("nav.calendar")).toBe("Календарь");
    setCurrentLang("en");
    expect(tr("nav.calendar")).toBe("Calendar");
  });

  it("lazyI18n пересобирает значение при смене языка и ведёт себя как массив", () => {
    const items = lazyI18n(() => [tr("nav.habits"), tr("nav.todos")]);
    expect([...items]).toEqual(["Привычки", "Дела"]);
    setCurrentLang("en");
    expect(items.map((x) => x.toUpperCase())).toEqual(["HABITS", "TO-DOS"]);
    expect(items.length).toBe(2);
  });

  it("названия настроений и групп переводятся", () => {
    expect(moodOf("sad")?.label).toBe("Грустно");
    setCurrentLang("en");
    expect(moodOf("sad")?.label).toBe("Sad");
    expect(MOOD_GROUPS[0].label).toBe("Positive");
  });

  it("склонение и даты зависят от языка", () => {
    expect(pluralRu(5, ["день", "дня", "дней"])).toBe("дней");
    setCurrentLang("en");
    expect(pluralRu(1, ["day", "days", "days"])).toBe("day");
    expect(pluralRu(21, ["day", "days", "days"])).toBe("days");
    expect(formatDateRu("2024-02-14")).toBe("February 14, 2024");
  });

  it("список изменений и сообщения проверки берутся на английском", () => {
    setCurrentLang("en");
    expect(localizeRelease(RELEASES[0]).title).toBe("Pre-release version");
    expect(kindLabel("new")).toBe("New");
    const result = emailSchema.safeParse("not-an-email");
    expect(result.success ? "" : result.error.issues[0].message).toBe("Enter an email in the format name@example.com");
  });
});
