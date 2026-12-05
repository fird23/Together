/**
 * Данные для юридических страниц. Версия меняется, когда текст политики или соглашения меняется по существу:
 * она записывается в профиль при регистрации вместе с моментом согласия.
 * Имя владельца и почту задайте в переменных окружения Vercel (NEXT_PUBLIC_OPERATOR_NAME, NEXT_PUBLIC_CONTACT_EMAIL).
 */
import { tr } from "@/lib/i18n/tr";

export const LEGAL_VERSION = "2026-11-29";
export const LEGAL_UPDATED = "29 ноября 2026 года";

export const OPERATOR_NAME = process.env.NEXT_PUBLIC_OPERATOR_NAME?.trim() || "владелец сервиса Together (физическое лицо)";
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";
/** Как связаться: почта, если задана, иначе обращение в поддержку внутри приложения. */
export const CONTACT_TEXT = CONTACT_EMAIL ? `по адресу ${CONTACT_EMAIL} или через раздел «Поддержка» в приложении` : "через раздел «Поддержка» в приложении";

/** Версии для текущего языка интерфейса (константы выше остаются русскими для записи в профиль). */
export const legalUpdated = () => tr("legal.updated");
export const operatorName = () => (process.env.NEXT_PUBLIC_OPERATOR_NAME?.trim() || tr("legal.operator"));
export const contactText = () => (CONTACT_EMAIL ? tr("legal.contactEmail", { email: CONTACT_EMAIL }) : tr("legal.contact"));
