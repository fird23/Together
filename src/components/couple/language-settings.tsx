"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { LANGS } from "@/lib/i18n/store";

/** Выбор языка сайта. Запоминается на этом устройстве, у каждого из пары может быть свой. */
export function LanguageSettings() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="sr-only">{t("language.aria")}</legend>
        <div className="grid grid-cols-2 gap-1 rounded-control bg-sand-100 p-1">
          {LANGS.map((item) => (
            <label key={item.id} className="relative cursor-pointer">
              <input type="radio" name="lang" value={item.id} checked={lang === item.id} onChange={() => setLang(item.id)} className="peer sr-only" />
              <span className="flex h-11 items-center justify-center gap-2 rounded-[0.65rem] px-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink peer-checked:bg-paper peer-checked:text-ink peer-checked:shadow-soft peer-focus-visible:outline-2 peer-focus-visible:outline-accent-600">
                <Languages className="size-4 shrink-0" aria-hidden />
                <span lang={item.id} className="truncate">{item.label}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-sm text-ink-faint">{t("language.note")}</p>
      <p className="text-sm text-ink-soft">{t("language.partial")}</p>
    </div>
  );
}
