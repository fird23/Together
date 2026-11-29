/**
 * Благодарность автору через ЮMoney. Деньги идут напрямую на кошелёк автора через платёжную форму ЮMoney (Quickpay):
 * данные карты вводятся только на странице yoomoney.ru и до этого сайта не доходят. Ключей и секретов здесь нет.
 * Номер кошелька задаётся переменной NEXT_PUBLIC_YOOMONEY_WALLET; пока она пуста, форма и ссылки на неё скрыты.
 * Описание формы: https://yoomoney.ru/docs/payment-buttons/using-api/forms
 */
export const YOOMONEY_WALLET = (process.env.NEXT_PUBLIC_YOOMONEY_WALLET ?? "").trim();
export const thanksEnabled = /^\d{11,20}$/.test(YOOMONEY_WALLET);

export const YOOMONEY_ACTION = "https://yoomoney.ru/quickpay/confirm";
export const THANKS_MIN = 10;
export const THANKS_MAX = 100_000;
export const THANKS_PRESETS = [100, 300, 500, 1000] as const;

/** AC — банковская карта, PC — кошелёк ЮMoney. */
export type PayMethod = "AC" | "PC";

/** Сумма в целых рублях из текста («1 500», «300 ₽»). Неверная или вне допустимых пределов даёт null. */
export function parseAmount(raw: string): number | null {
  // Пробелы, знак рубля и «руб» убираем; копейки допускаются только нулевые («300,00»)
  const cleaned = raw.replace(/[\s\u00a0₽]|руб\.?|р\.?/gi, "").replace(/[.,]0{1,2}$/, "");
  if (!/^\d{1,7}$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value >= THANKS_MIN && value <= THANKS_MAX ? value : null;
}

/** Поля платёжной формы ЮMoney. Метки и данные о плательщике не передаются: мы не знаем, кто платил. */
export function quickpayFields(wallet: string, amount: number, method: PayMethod, successUrl?: string): Record<string, string> {
  const fields: Record<string, string> = { receiver: wallet, "quickpay-form": "button", paymentType: method, sum: String(amount) };
  if (successUrl) fields.successURL = successUrl;
  return fields;
}

/** То же самое одной ссылкой: для приложения Android, где форму отправить нельзя, поэтому ссылка открывается в браузере телефона. */
export function quickpayUrl(fields: Record<string, string>): string {
  return `${YOOMONEY_ACTION}?${new URLSearchParams(fields).toString()}`;
}

/** Сколько дойдёт до автора: ЮMoney удерживает комиссию с получателя (кошелёк 1%, карта 3%). */
export function amountReceived(amount: number, method: PayMethod): number {
  return method === "AC" ? amount * 0.97 : amount - amount * (0.01 / 1.01);
}
