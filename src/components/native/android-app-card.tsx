"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchLatestApk, installedApp, isApkNewer, openApk, type ApkInfo } from "@/lib/android-app";
import { platformName } from "@/lib/app-info";

type ApkState = { ready: boolean; latest: ApkInfo | null; installed: { versionName: string; versionCode: number } | null; inBrowser: boolean };

/** Последняя выложенная сборка, что установлено и где открыт сайт (браузер Android или само приложение). */
function useApk(): ApkState {
  const [state, setState] = useState<ApkState>({ ready: false, latest: null, installed: null, inBrowser: false });
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [latest, installed] = await Promise.all([fetchLatestApk(), installedApp()]);
      if (!cancelled) setState({ ready: true, latest, installed, inBrowser: !installed && platformName().startsWith("android") });
    })();
    return () => { cancelled = true; };
  }, []);
  return state;
}

const INSTALL_HINT = "После загрузки откройте файл. Android спросит разрешение на установку из этого источника: разрешите. Если приложение уже стоит, оно обновится с сохранением ваших данных.";

/** Раздел «О приложении»: скачать приложение (в браузере Android) или обновить его (внутри приложения). */
export function AndroidAppCard() {
  const { ready, latest, installed, inBrowser } = useApk();
  if (!ready) return null;

  if (installed) {
    const newer = latest ? isApkNewer(latest, installed.versionCode) : false;
    return (
      <div className="mt-6 rounded-2xl bg-milk p-4">
        <p className="font-semibold">Приложение для Android</p>
        <p className="mt-1 text-sm text-ink-soft">Установлено: версия {installed.versionName} (сборка {installed.versionCode}).</p>
        {latest && newer ? (
          <>
            <p className="mt-2 text-sm font-medium text-accent-700">Доступна версия {latest.versionName}{latest.sizeMb ? `, ${latest.sizeMb} МБ` : ""}.</p>
            {latest.notes && <p className="mt-1 text-sm leading-relaxed text-ink-soft">{latest.notes}</p>}
            <Button size="sm" className="mt-3" onClick={() => void openApk(latest)}><RefreshCw className="size-4" aria-hidden /> Скачать обновление</Button>
            <p className="mt-2 text-xs leading-relaxed text-ink-faint">{INSTALL_HINT}</p>
          </>
        ) : latest ? <p className="mt-1 text-sm text-ink-soft">Это последняя версия.</p> : null}
      </div>
    );
  }
  if (inBrowser && latest) {
    return (
      <div className="mt-6 rounded-2xl bg-milk p-4">
        <p className="font-semibold">Приложение для Android</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">То же самое, что на сайте, плюс виджеты на главный экран и уведомления. Версия {latest.versionName}{latest.sizeMb ? `, ${latest.sizeMb} МБ` : ""}.</p>
        <Button size="sm" className="mt-3" onClick={() => void openApk(latest)}><Download className="size-4" aria-hidden /> Скачать приложение</Button>
        <p className="mt-2 text-xs leading-relaxed text-ink-faint">{INSTALL_HINT}</p>
      </div>
    );
  }
  return null;
}

const KEY = "together-apk-banner";
const HIDE_DAYS = 14;
const readHidden = (code: number, promo: boolean) => {
  try {
    const raw = window.localStorage.getItem(KEY) ?? "";
    const [kind, value] = raw.split(":");
    if (promo) return kind === "promo" && Number(value) > Date.now();
    return kind === "update" && Number(value) >= code;
  } catch { return false; }
};

/** Заметка на главной: предложить скачать приложение (в браузере Android) или обновить его, когда вышла новая сборка. */
export function AndroidAppBanner() {
  const { ready, latest, installed, inBrowser } = useApk();
  const [dismissed, setDismissed] = useState(false);
  if (!ready || !latest || dismissed) return null;

  const update = Boolean(installed) && isApkNewer(latest, installed!.versionCode);
  const promo = inBrowser;
  if (!update && !promo) return null;
  if (readHidden(latest.versionCode, promo)) return null;

  function hide() {
    try { window.localStorage.setItem(KEY, promo ? `promo:${Date.now() + HIDE_DAYS * 86_400_000}` : `update:${latest!.versionCode}`); } catch { /* ignore */ }
    setDismissed(true);
  }

  return (
    <section aria-label="Приложение для Android" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-accent-50 p-4 ring-1 ring-accent-200">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-600 text-on-accent"><Smartphone className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold">{update ? `Вышло обновление приложения ${latest.versionName}` : "Приложение для Android"}</p>
        <p className="text-sm leading-relaxed text-ink-soft">{update ? (latest.notes || "Новые возможности и исправления.") : "Виджеты на главный экран и уведомления. Скачайте файл и установите."}</p>
      </div>
      <div className="flex items-center gap-1.5">
        <Button size="sm" onClick={() => void openApk(latest)}>{update ? "Обновить" : "Скачать"}</Button>
        <button type="button" aria-label={update ? "Скрыть до следующего обновления" : "Скрыть на две недели"} onClick={hide} className="grid size-9 place-items-center rounded-lg text-ink-faint hover:bg-accent-100 hover:text-ink"><X className="size-4" aria-hidden /></button>
      </div>
    </section>
  );
}

/** Ссылка «Скачать для Android» на главной странице сайта: только в браузере Android и когда приложение выложено. */
export function AndroidDownloadLink() {
  const { ready, latest, inBrowser } = useApk();
  if (!ready || !latest || !inBrowser) return null;
  return (
    <button type="button" onClick={() => void openApk(latest)} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-accent-700 hover:underline">
      <Download className="size-4" aria-hidden /> Скачать приложение для Android ({latest.versionName})
    </button>
  );
}
