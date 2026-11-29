import { Capacitor, registerPlugin } from "@capacitor/core";

/** Запущено ли приложение внутри Android-оболочки (Capacitor), а не в браузере. */
export const isNativeApp = () => typeof window !== "undefined" && Capacitor.isNativePlatform();
export const nativePlatform = () => (typeof window === "undefined" ? "web" : Capacitor.getPlatform());

/** Свой нативный плагин (android/.../TogetherNativePlugin.java). В старой сборке приложения его нет, поэтому вызовы всегда в try/catch. */
export type TogetherNativePlugin = {
  isPushAvailable(): Promise<{ available: boolean }>;
  setWidgetData(options: { json: string }): Promise<void>;
  /** kind: together, flame, todos, calendar, mood, weekly. Без него добавляется «Мы вместе». */
  pinWidget(options?: { kind?: string }): Promise<{ requested: boolean }>;
  /** Смена иконки приложения (id: classic, night, sunset, mint, rose, graphite). */
  setAppIcon(options: { icon: string }): Promise<void>;
  getAppIcon(): Promise<{ icon: string }>;
  /** Открыть ссылку во внешнем браузере телефона (загрузка обновления). Нет в старых сборках. */
  openExternal(options: { url: string }): Promise<void>;
};
export const TogetherNative = registerPlugin<TogetherNativePlugin>("TogetherNative");
