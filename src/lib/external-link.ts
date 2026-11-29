import { TogetherNative, isNativeApp } from "@/lib/native";

/**
 * Открывает ссылку во внешнем браузере телефона. Внутри Android-приложения для этого нужен нативный метод (openExternal);
 * в старой сборке его нет, тогда пробуем обычное открытие. В браузере просто открываем новую вкладку.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (isNativeApp()) {
    try { await TogetherNative.openExternal({ url }); return; } catch { /* старая сборка без метода */ }
  }
  window.open(url, "_blank", "noopener");
}
