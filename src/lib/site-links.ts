import { CONTACT_EMAIL } from "@/lib/legal";

/**
 * Принимает «@имя», «имя», «t.me/имя» или полную ссылку и возвращает безопасную ссылку https://t.me/… (или null).
 * Ссылки-приглашения вида t.me/+код тоже подходят.
 */
export function telegramUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const match = /^(?:https?:\/\/)?(?:t|telegram)\.me\/(\+?[A-Za-z0-9_-]{4,64})\/?$/i.exec(value) ?? /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(value);
  return match ? `https://t.me/${match[1]}` : null;
}

/** Подходит ли строка как адрес почты для ссылки mailto. */
export const isEmail = (value: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(value);

/** Контакты автора для подвала. Задаются переменными окружения (Vercel); пока пусто, пункт не показывается. */
export const AUTHOR_TELEGRAM_URL = telegramUrl(process.env.NEXT_PUBLIC_AUTHOR_TELEGRAM ?? "");
export const CHANNEL_TELEGRAM_URL = telegramUrl(process.env.NEXT_PUBLIC_CHANNEL_TELEGRAM ?? "");
export const SITE_EMAIL = isEmail(CONTACT_EMAIL) ? CONTACT_EMAIL : null;
