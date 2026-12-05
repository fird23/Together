"use client";

import { Fragment, useEffect } from "react";
import { useI18n } from "@/hooks/use-i18n";
import { setCurrentLang } from "@/lib/i18n/tr";
import { titleToEnglish } from "@/lib/i18n/titles";

/**
 * Держит текущий язык для tr() и пересоздаёт содержимое при смене языка, чтобы
 * каждый экран перерисовался на новом языке. Данные (WorkspaceProvider) при этом не перезагружаются.
 * Заодно переводит заголовок вкладки: Next задаёт его на сервере по-русски.
 */
export function LangRoot({ children }: { children: React.ReactNode }) {
  const { lang } = useI18n();
  setCurrentLang(lang);

  useEffect(() => {
    if (lang !== "en") return;
    const fix = () => {
      const next = titleToEnglish(document.title);
      if (next !== document.title) document.title = next;
    };
    fix();
    const node = document.querySelector("title");
    if (!node) return;
    const observer = new MutationObserver(fix);
    observer.observe(node, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [lang]);

  return <Fragment key={lang}>{children}</Fragment>;
}
