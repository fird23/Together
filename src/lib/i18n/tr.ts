import { translate, type MessageKey, type Params } from "@/lib/i18n/messages";
import type { Lang } from "@/lib/i18n/store";

/**
 * Перевод вне хуков: для обычных функций, сервисов и сообщений об ошибках.
 * Текущий язык выставляет <LangRoot> при отрисовке (а при гидратации это русский, как на сервере),
 * поэтому и компоненты, и вспомогательные функции всегда показывают один и тот же язык.
 */
let current: Lang = "ru";

export const currentLang = (): Lang => current;
export const setCurrentLang = (lang: Lang) => {
  current = lang;
};

export function tr(key: MessageKey, params?: Params): string {
  return translate(current, key, params);
}

/** Локаль для Intl и toLocale*String: "ru-RU" или "en-US". */
export const currentLocale = () => (current === "en" ? "en-US" : "ru-RU");
