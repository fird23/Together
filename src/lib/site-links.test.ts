import { describe, expect, it } from "vitest";
import { isEmail, telegramUrl } from "@/lib/site-links";

describe("ссылки на Telegram", () => {
  it("приводит разные записи к одной безопасной ссылке", () => {
    for (const raw of ["@together_app", "together_app", "t.me/together_app", "https://t.me/together_app", "http://telegram.me/together_app/"]) expect(telegramUrl(raw)).toBe("https://t.me/together_app");
    expect(telegramUrl("https://t.me/+AbCdEf123")).toBe("https://t.me/+AbCdEf123");
  });
  it("отвергает пустое и чужие или опасные адреса", () => {
    for (const bad of ["", "   ", "javascript:alert(1)", "https://evil.example/together", "https://t.me.evil.example/x", "ab", "@a b", "t.me/"]) expect(telegramUrl(bad)).toBeNull();
  });
});

describe("почта", () => {
  it("проверяет адрес", () => {
    expect(isEmail("hello@together.app")).toBe(true);
    for (const bad of ["", "hello", "a@b", "a b@c.de", "<a@b.cd>"]) expect(isEmail(bad)).toBe(false);
  });
});
