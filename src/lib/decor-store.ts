/**
 * Украшения тем. Три режима, выбор хранится на этом устройстве:
 *  top (по умолчанию): украшения только в верхней панели;
 *  full: ещё и по всему экрану (летучие мыши, снег, шарики и т.д.);
 *  off: без украшений.
 * Значение переносится на <html data-decor>, а CSS решает, что показать.
 */
export type DecorMode = "top" | "full" | "off";
const KEY = "together-decor";
const listeners = new Set<() => void>();

export const normalizeDecor = (value: string | null): DecorMode => (value === "off" ? "off" : value === "full" || value === "on" ? "full" : "top");

export function getDecor(): DecorMode {
  try { return normalizeDecor(window.localStorage.getItem(KEY)); } catch { return "top"; }
}

export function setDecor(mode: DecorMode) {
  try { window.localStorage.setItem(KEY, mode); } catch { /* без хранилища выбор не запомнится */ }
  document.documentElement.dataset.decor = mode;
  listeners.forEach((l) => l());
}

export function subscribeDecor(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { document.documentElement.dataset.decor = getDecor(); listener(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}
