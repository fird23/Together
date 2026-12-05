/**
 * Хранилище языка интерфейса (ru / en) в localStorage браузера.
 * Подключается к React через useSyncExternalStore (см. hooks/use-i18n.ts):
 * на сервере и при гидратации используется русский, затем язык обновляется.
 */
export type Lang = "ru" | "en";

export const LANG_STORAGE_KEY = "together-lang";
export const DEFAULT_LANG: Lang = "ru";
export const LANGS: { id: Lang; label: string; locale: string }[] = [
  { id: "ru", label: "Русский", locale: "ru-RU" },
  { id: "en", label: "English", locale: "en-US" },
];

export const isLang = (value: unknown): value is Lang => value === "ru" || value === "en";

const listeners = new Set<() => void>();
let watching = false;

export function getLang(): Lang {
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    /* приватный режим или запрет хранилища */
  }
  return DEFAULT_LANG; // пока язык не выбран в настройках, сайт остаётся русским
}

function apply() {
  document.documentElement.lang = getLang();
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function setLang(lang: Lang) {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* без хранилища язык просто не запомнится после перезагрузки */
  }
  apply();
  notify();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!watching) {
    watching = true;
    window.addEventListener("storage", (event) => {
      if (event.key === LANG_STORAGE_KEY || event.key === null) {
        apply();
        notify();
      }
    });
  }
  return () => {
    listeners.delete(listener);
  };
}
