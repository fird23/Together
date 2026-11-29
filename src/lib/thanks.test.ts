import { describe, expect, it } from "vitest";
import { amountReceived, parseAmount, quickpayFields, quickpayUrl } from "@/lib/thanks";

describe("сумма благодарности", () => {
  it("понимает целые рубли в разной записи", () => {
    expect(parseAmount("300")).toBe(300);
    expect(parseAmount(" 1 500 ")).toBe(1500);
    expect(parseAmount("250 ₽")).toBe(250);
    expect(parseAmount("100,00")).toBe(100);
    expect(parseAmount("700 руб.")).toBe(700);
  });
  it("отвергает пустое, нечисловое, слишком малое и слишком большое", () => {
    for (const bad of ["", "abc", "9", "0", "-100", "100001", "1e3", "12.5.1", "12,5", "1.500"]) expect(parseAmount(bad)).toBeNull();
    expect(parseAmount("10")).toBe(10);
    expect(parseAmount("100000")).toBe(100000);
  });
});

describe("форма ЮMoney", () => {
  it("содержит обязательные поля из документации и ничего о плательщике", () => {
    const f = quickpayFields("4100111122223333", 500, "AC", "https://t.example/thanks?paid=1");
    expect(f).toEqual({ receiver: "4100111122223333", "quickpay-form": "button", paymentType: "AC", sum: "500", successURL: "https://t.example/thanks?paid=1" });
    expect(Object.keys(quickpayFields("4100111122223333", 10, "PC"))).not.toContain("successURL");
  });
  it("строит ссылку для внешнего браузера с теми же полями", () => {
    const url = new URL(quickpayUrl(quickpayFields("4100111122223333", 700, "PC")));
    expect(url.origin + url.pathname).toBe("https://yoomoney.ru/quickpay/confirm");
    expect(url.searchParams.get("sum")).toBe("700");
    expect(url.searchParams.get("paymentType")).toBe("PC");
  });
  it("считает, сколько дойдёт после комиссии (примеры из документации ЮMoney)", () => {
    expect(amountReceived(1000, "AC")).toBeCloseTo(970, 5);
    expect(amountReceived(1000, "PC")).toBeCloseTo(990.099, 2);
  });
});
