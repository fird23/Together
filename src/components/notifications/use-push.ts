"use client";

import { useCallback, useEffect, useState } from "react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { genericError } from "@/lib/errors";
import { isNativeApp } from "@/lib/native";
import { disableNativePush, enableNativePush, nativePushAvailable, storedToken } from "@/lib/native-push";
import { VAPID_PUBLIC_KEY, currentSubscription, needsInstallOnIos, pushSupported, showLocalTest, subscribePush, unsubscribePush, webPermission } from "@/lib/push";
import { defaultPrefs, removeSubscription, savePrefs, saveSubscription, sendTestPush, getPrefs } from "@/services/notifications";
import { useLoad } from "@/hooks/use-load";

import { tr } from "@/lib/i18n/tr";
export type PushStatus = "loading" | "on" | "off" | "denied" | "ios-install" | "unsupported" | "unconfigured" | "native-unavailable";

const CHANGED = "together:push-changed";

async function nativePermission(): Promise<string> {
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    return (await PushNotifications.checkPermissions()).receive;
  } catch { return "prompt"; }
}

async function detect(): Promise<PushStatus> {
  if (isNativeApp()) {
    if (!(await nativePushAvailable())) return "native-unavailable";
    const permission = await nativePermission();
    if (permission === "denied") return "denied";
    return storedToken() && permission === "granted" ? "on" : "off";
  }
  if (needsInstallOnIos()) return "ios-install";
  if (!pushSupported()) return "unsupported";
  if (!VAPID_PUBLIC_KEY) return "unconfigured";
  if (webPermission() === "denied") return "denied";
  return (await currentSubscription()) && webPermission() === "granted" ? "on" : "off";
}

/** Тексты для каждого состояния: одни и те же в кнопке шапки, на главной и в настройках. */
export function statusCopy(status: PushStatus, native: boolean): { title: string; text: string } {
  switch (status) {
    case "on": return { title: tr("use-push.1"), text: tr("use-push.2") };
    case "off": return { title: tr("use-push.3"), text: tr("use-push.4") };
    case "denied": return native
      ? { title: tr("use-push.5"), text: tr("use-push.6") }
      : { title: tr("use-push.7"), text: tr("use-push.8") };
    case "ios-install": return { title: tr("use-push.9"), text: tr("use-push.10") };
    case "unsupported": return { title: tr("use-push.11"), text: tr("use-push.12") };
    // Служебные состояния (не хватает ключей или Firebase) пользователю не показываем: подсказки для настройки есть в SETUP.md.
    case "unconfigured":
    case "native-unavailable": return { title: "", text: "" };
    default: return { title: "", text: "" };
  }
}

/** Состояние уведомлений этого устройства и действия над ним. Все экземпляры хука синхронизируются между собой. */
export function usePush() {
  const { profile } = useWorkspace();
  const [status, setStatus] = useState<PushStatus>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const native = isNativeApp();

  const refresh = useCallback(async () => { setStatus(await detect()); }, []);

  useLoad(refresh);
  useEffect(() => {
    const onChange = () => void refresh();
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); }; // разрешение могли поменять в настройках
    window.addEventListener(CHANGED, onChange);
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.removeEventListener(CHANGED, onChange); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh]);

  async function run(task: () => Promise<void>) {
    setBusy(true); setError(""); setInfo("");
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : genericError()); }
    setBusy(false);
    window.dispatchEvent(new Event(CHANGED));
  }

  const enable = () => run(async () => {
    if (!profile) return;
    if (native) await enableNativePush(profile.id);
    else await saveSubscription(profile.id, await subscribePush());
    // Часовой пояс нужен серверу, чтобы присылать напоминания вовремя. Остальные настройки не трогаем.
    try { await savePrefs(profile.id, { ...(await getPrefs(profile.id)), timezone: defaultPrefs().timezone }); } catch { /* настройки применятся позже */ }
    setInfo(tr("use-push.13"));
  });

  const disable = () => run(async () => {
    if (native) await disableNativePush();
    else { const endpoint = await unsubscribePush(); if (endpoint) await removeSubscription(endpoint); }
  });

  const test = () => run(async () => {
    const result = await sendTestPush();
    if (!result.configured) {
      if (!native && pushSupported() && Notification.permission === "granted") await showLocalTest();
      throw new Error(tr("use-push.14"));
    }
    if (result.android + result.web === 0) throw new Error(tr("use-push.15"));
    setInfo(tr("use-push.16"));
  });

  return { status, busy, error, info, native, enable, disable, test, clearMessages: () => { setError(""); setInfo(""); } };
}
