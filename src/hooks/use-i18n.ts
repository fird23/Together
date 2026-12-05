"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_LANG, LANGS, getLang, setLang, subscribe, type Lang } from "@/lib/i18n/store";
import { translate, type MessageKey, type Params } from "@/lib/i18n/messages";

/** Текущий язык и функция перевода t(). На сервере и при гидратации — русский, затем обновляется. */
export function useI18n() {
  const lang = useSyncExternalStore<Lang>(subscribe, getLang, () => DEFAULT_LANG);
  const t = useCallback((key: MessageKey, params?: Params) => translate(lang, key, params), [lang]);
  const locale = LANGS.find((item) => item.id === lang)?.locale ?? "ru-RU";
  return { lang, locale, t, setLang };
}
