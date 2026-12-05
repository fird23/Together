"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Copy, Share2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QrCode } from "@/components/ui/qr-code";
import { AndroidAppCard } from "@/components/native/android-app-card";
import { NativeAppSettings } from "@/components/native/native-app-settings";
import { isNativeApp } from "@/lib/native";
import { CHANNEL_TELEGRAM_URL, SITE_EMAIL } from "@/lib/site-links";

import { tr } from "@/lib/i18n/tr";
const subscribeNever = () => () => {};

/**
 * Раздел «Приложение»: где взять приложение (и где его нет), виджеты внутри приложения, поделиться сайтом по QR-коду.
 * Предупреждение нужно, чтобы никто не поставил подделку из случайного источника.
 */
export function AppSection() {
  const native = useSyncExternalStore(subscribeNever, isNativeApp, () => false);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Адрес сайта известен только в браузере
    const id = window.setTimeout(() => setOrigin(window.location.origin), 0);
    return () => window.clearTimeout(id);
  }, []);

  async function copySite() {
    try { await navigator.clipboard.writeText(origin); setCopied(true); window.setTimeout(() => setCopied(false), 2200); } catch { /* ссылка видна рядом, можно выделить */ }
  }
  async function shareSite() {
    try { await navigator.share({ title: "Together", text: tr("app-section.1"), url: origin }); } catch { /* закрыли окно или нет поддержки */ }
  }

  return (
    <div className="space-y-6">
      <div role="note" className="flex gap-3 rounded-2xl bg-accent-50 p-4 text-sm leading-relaxed ring-1 ring-accent-200">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-accent-700" aria-hidden />
        <div className="space-y-2">
          <p className="font-semibold">{tr("app-section.2")}</p>
          <p>{tr("app-section.3")}</p>
          {(CHANNEL_TELEGRAM_URL || SITE_EMAIL) && (
            <p>
              {tr("app-section.4")}
              {CHANNEL_TELEGRAM_URL && <> {tr("app-section.5")} <a href={CHANNEL_TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{CHANNEL_TELEGRAM_URL.replace("https://", "")}</a></>}
              {CHANNEL_TELEGRAM_URL && SITE_EMAIL && tr("app-section.6")}
              {SITE_EMAIL && <> {tr("app-section.7")} <a href={`mailto:${SITE_EMAIL}`} className="font-semibold underline">{SITE_EMAIL}</a></>}.
            </p>
          )}
        </div>
      </div>

      <AndroidAppCard />
      {native && <NativeAppSettings />}

      {origin && (
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-milk p-4 sm:flex-row sm:items-center">
          <QrCode value={origin} size={132} label={tr("app-section.8")} zoomable />
          <div className="text-center sm:text-left">
            <p className="font-semibold">{tr("app-section.9")}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{tr("app-section.10")}</p>
            <p className="mt-2 break-all text-xs text-ink-faint">{origin}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <Button variant="secondary" size="sm" onClick={() => void copySite()}>{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? tr("app-section.11") : tr("app-section.12")}</Button>
              {typeof navigator !== "undefined" && "share" in navigator && <Button variant="secondary" size="sm" onClick={() => void shareSite()}><Share2 className="size-4" aria-hidden /> {tr("app-section.13")}</Button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
