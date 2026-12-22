import { describe, expect, it } from "vitest";
import { CURRENCIES, currencySymbol, formatMoney, isCurrency, setMoneyCurrency } from "@/utils/money";
import { parseMoney } from "@/utils/savings";

const plain = (s: string) => s.replace(/[\u00A0\u202F]/g, " ");

describe("валюта копилки", () => {
  it("рубли показываются как раньше", () => {
    setMoneyCurrency("RUB");
    expect(plain(formatMoney(11500, "ru-RU"))).toBe("11 500 ₽");
    expect(plain(formatMoney(11499.9, "ru-RU"))).toBe("11 499,90 ₽");
  });
  it("другие валюты берутся из настройки пары", () => {
    setMoneyCurrency("USD");
    expect(plain(formatMoney(1500, "en-US"))).toBe("$1,500");
    expect(plain(formatMoney(2.5, "en-US"))).toBe("$2.50");
    expect(plain(formatMoney(100, "ru-RU"))).toContain("$");
    setMoneyCurrency("EUR");
    expect(plain(formatMoney(100, "ru-RU"))).toContain("€");
    setMoneyCurrency("RUB");
  });
  it("незнакомая валюта заменяется рублём", () => {
    setMoneyCurrency("XXX");
    expect(plain(formatMoney(1, "ru-RU"))).toContain("₽");
    expect(isCurrency("RUB")).toBe(true);
    expect(isCurrency("XXX")).toBe(false);
  });
  it("у каждой валюты из списка есть знак и она форматируется", () => {
    for (const code of CURRENCIES) {
      expect(currencySymbol(code, "ru-RU").length).toBeGreaterThan(0);
      expect(formatMoney(1234.5, "ru-RU", code)).toMatch(/\d/);
    }
  });
});

describe("ввод суммы с любым знаком валюты", () => {
  it("понимает знак слева и справа и подпись валюты", () => {
    expect(parseMoney("11 500 ₽")).toBe(11500);
    expect(parseMoney("$ 11,500.50")).toBe(null); // запятая как десятичная: «11,500.50» не сумма
    expect(parseMoney("$ 500")).toBe(500);
    expect(parseMoney("500 EUR")).toBe(500);
    expect(parseMoney("€1 200,5")).toBe(1200.5);
    expect(parseMoney("11 500 руб.")).toBe(11500);
    expect(parseMoney("1.500")).toBe(1500);
  });
  it("не принимает слова и пустое", () => {
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("много")).toBeNull();
    expect(parseMoney("12a3")).toBeNull();
  });
});
