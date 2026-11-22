/** Приводит ссылку к виду https://… и пропускает только http/https. Пустая строка даёт null, неверная ссылка бросает ошибку. */
export function normalizeLink(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("bad protocol");
  return url.href;
}

/** Адрес сайта без «www.» для подписи под ссылкой. */
export const hostOf = (href: string) => { try { return new URL(href).hostname.replace(/^www\./, ""); } catch { return href; } };
