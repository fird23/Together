import { currentLocale } from "@/lib/i18n/tr";

/** Валюта копилки (одна на пару) и показ сумм. Чистая логика без доступа к базе. */
export const CURRENCIES = ["RUB", "USD", "EUR", "GBP", "UAH", "KZT", "BYN", "GEL", "AMD", "TRY", "PLN", "CNY", "ILS", "AED"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const isCurrency = (x: unknown): x is CurrencyCode => typeof x === "string" && (CURRENCIES as readonly string[]).includes(x);

let current: CurrencyCode = "RUB";
/** Валюта пары; её выставляет провайдер рабочего пространства, когда загрузилась пара. */
export function setMoneyCurrency(code: unknown) { current = isCurrency(code) ? code : "RUB"; }
export const getMoneyCurrency = () => current;

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(code: CurrencyCode, cents: boolean, locale: string): Intl.NumberFormat {
  const key = `${locale}|${code}|${cents}`;
  let f = formatters.get(key);
  if (!f) {
    const digits = cents ? 2 : 0;
    f = new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: "narrowSymbol", minimumFractionDigits: digits, maximumFractionDigits: digits });
    formatters.set(key, f);
  }
  return f;
}

/** «11 500 ₽», «11 499,90 ₽», «$11,500». Валюта берётся из настройки пары. */
export function formatMoney(amount: number, locale = currentLocale(), code: CurrencyCode = current): string {
  const value = Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  return formatter(code, !Number.isInteger(value), locale).format(value);
}

/** Знак или код валюты для подписей: «₽», «$», «BYN». */
export function currencySymbol(code: CurrencyCode, locale = currentLocale()): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? code;
}
