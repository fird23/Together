/**
 * Настройка, которая хранится на этом устройстве (localStorage) и не зависит от партнёра:
 * `get()` можно звать из любого места (в том числе не из компонента), `subscribe` нужен экрану настроек.
 */
export type DevicePref<T extends string> = { get: () => T; set: (value: T) => void; subscribe: (listener: () => void) => () => void };

export function devicePref<T extends string>(key: string, normalize: (raw: string | null) => T): DevicePref<T> {
  const listeners = new Set<() => void>();
  let cached: T | null = null;
  const read = (): T => {
    try { return normalize(window.localStorage.getItem(key)); } catch { return normalize(null); }
  };
  return {
    get: () => {
      if (typeof window === "undefined") return normalize(null);
      return (cached ??= read());
    },
    set: (value) => {
      cached = value;
      try { window.localStorage.setItem(key, value); } catch { /* без хранилища выбор не запомнится */ }
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      const onStorage = (e: StorageEvent) => { if (e.key === key || e.key === null) { cached = read(); listener(); } };
      window.addEventListener("storage", onStorage);
      return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
    },
  };
}
