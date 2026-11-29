/**
 * Данные для юридических страниц. Версия меняется, когда текст политики или соглашения меняется по существу:
 * она записывается в профиль при регистрации вместе с моментом согласия.
 * Имя владельца и почту задайте в переменных окружения Vercel (NEXT_PUBLIC_OPERATOR_NAME, NEXT_PUBLIC_CONTACT_EMAIL).
 */
export const LEGAL_VERSION = "2026-11-29";
export const LEGAL_UPDATED = "29 ноября 2026 года";

export const OPERATOR_NAME = process.env.NEXT_PUBLIC_OPERATOR_NAME?.trim() || "владелец сервиса Together (физическое лицо)";
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";
/** Как связаться: почта, если задана, иначе обращение в поддержку внутри приложения. */
export const CONTACT_TEXT = CONTACT_EMAIL ? `по адресу ${CONTACT_EMAIL} или через раздел «Поддержка» в приложении` : "через раздел «Поддержка» в приложении";

/** Минимальный возраст. */
export const MIN_AGE = 18;
