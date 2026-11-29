import { isNativeApp } from "@/lib/native";
import { openExternalUrl } from "@/lib/external-link";

/** Описание последней сборки приложения для Android: файл /android/version.json на самом сайте. */
export type ApkInfo = { versionCode: number; versionName: string; apkUrl: string; notes: string; sizeMb: number | null };

/** Проверяет содержимое version.json. Пустой apkUrl означает «приложение ещё не выложено». */
export function parseApkInfo(raw: unknown): ApkInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const code = Number(r.versionCode);
  const url = typeof r.apkUrl === "string" ? r.apkUrl.trim() : "";
  const okUrl = url.startsWith("/") && !url.startsWith("//") ? true : /^https:\/\//i.test(url);
  if (!Number.isInteger(code) || code < 1 || typeof r.versionName !== "string" || !r.versionName || !okUrl) return null;
  const size = Number(r.sizeMb);
  return { versionCode: code, versionName: r.versionName, apkUrl: url, notes: typeof r.notes === "string" ? r.notes.slice(0, 600) : "", sizeMb: Number.isFinite(size) && size > 0 ? size : null };
}

/** Последняя выложенная сборка или null (нет файла, нет сети, приложение ещё не выложено). */
export async function fetchLatestApk(): Promise<ApkInfo | null> {
  try {
    const response = await fetch("/android/version.json", { cache: "no-store" });
    return response.ok ? parseApkInfo(await response.json()) : null;
  } catch { return null; }
}

/** Вышла ли сборка новее установленной. */
export const isApkNewer = (latest: ApkInfo, installedCode: number) => latest.versionCode > installedCode;

/** Версия установленного приложения (только внутри Android-приложения). */
export async function installedApp(): Promise<{ versionName: string; versionCode: number } | null> {
  if (!isNativeApp()) return null;
  try {
    const { App } = await import("@capacitor/app");
    const info = await App.getInfo();
    return { versionName: info.version, versionCode: Number(info.build) || 0 };
  } catch { return null; }
}

/** Полный адрес файла: относительный путь превращается в адрес этого сайта. */
export const apkHref = (info: ApkInfo) => new URL(info.apkUrl, window.location.origin).href;

/**
 * Открывает загрузку APK во внешнем браузере телефона (оттуда её запускает система и предлагает установку).
 * Внутри приложения для этого нужен нативный метод; если сборка старая и его нет, пробуем обычное открытие ссылки.
 */
export async function openApk(info: ApkInfo): Promise<void> {
  await openExternalUrl(apkHref(info));
}
