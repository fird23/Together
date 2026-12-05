"use client";

import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TogetherNative } from "@/lib/native";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
/** Виджеты на главный экран. Все маленькие по умолчанию, их можно растянуть: у списков тогда появляется больше строк. */
const WIDGETS: { kind: string; title: string; text: string }[] = lazyI18n(() => ([
  { kind: "flame", title: tr("native-app-settings.1"), text: tr("native-app-settings.2") },
  { kind: "todos", title: tr("admin-overview.8"), text: tr("native-app-settings.3") },
  { kind: "calendar", title: tr("calendar-preview.1"), text: tr("native-app-settings.4") },
  { kind: "mood", title: tr("dashboard-view.8"), text: tr("native-app-settings.5") },
  { kind: "weekly", title: tr("dashboard-view.34"), text: tr("native-app-settings.6") },
  { kind: "together", title: tr("native-app-settings.7"), text: tr("native-app-settings.8") },
]));

/** Настройки, доступные только в Android-приложении: виджеты на главный экран. */
export function NativeAppSettings() {
  const [state, setState] = useState<"idle" | "asked" | "manual" | "old">("idle");

  async function add(kind: string) {
    try { setState((await TogetherNative.pinWidget({ kind })).requested ? "asked" : "manual"); }
    catch { setState("old"); }
  }

  return (
    <div className="space-y-3">
      {WIDGETS.map((w) => (
        <div key={w.kind} className="flex flex-col gap-3 rounded-2xl bg-milk p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">{tr("native-app-settings.9", { title: w.title })}</p>
            <p className="text-sm text-ink-soft">{w.text}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void add(w.kind)} className="shrink-0"><LayoutDashboard className="size-4" aria-hidden /> {tr("album-preview.4")}</Button>
        </div>
      ))}
      {state === "asked" && <Alert tone="info">{tr("native-app-settings.10")}</Alert>}
      {state === "manual" && <Alert tone="info">{tr("native-app-settings.11")}</Alert>}
      {state === "old" && <Alert tone="info">{tr("native-app-settings.12")}</Alert>}
      <p className="text-sm text-ink-soft">{tr("native-app-settings.13")}</p>
    </div>
  );
}
