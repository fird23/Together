/**
 * Размер текста: обычный, крупный, очень крупный. Выбор хранится на этом устройстве и ставится на <html data-text-size>,
 * а CSS увеличивает базовый размер шрифта, поэтому растёт весь текст и кнопки.
 */
export const TEXT_SIZES = ["normal", "large", "xlarge"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export const TEXT_SIZE_KEY = "together-text-size";
const listeners = new Set<() => void>();

export const normalizeTextSize = (value: string | null): TextSize => (value === "large" || value === "xlarge" ? value : "normal");

export function getTextSize(): TextSize {
  try { return normalizeTextSize(window.localStorage.getItem(TEXT_SIZE_KEY)); } catch { return "normal"; }
}

export function setTextSize(size: TextSize) {
  try { window.localStorage.setItem(TEXT_SIZE_KEY, size); } catch { /* без хранилища выбор не запомнится */ }
  document.documentElement.dataset.textSize = size;
  listeners.forEach((l) => l());
}

export function subscribeTextSize(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === TEXT_SIZE_KEY || e.key === null) { document.documentElement.dataset.textSize = getTextSize(); listener(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}
