"use client";

import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TogetherNative } from "@/lib/native";

/** Виджеты на главный экран. Все маленькие по умолчанию, их можно растянуть: у списков тогда появляется больше строк. */
const WIDGETS: { kind: string; title: string; text: string }[] = [
  { kind: "flame", title: "Огонёк", text: "Сколько дней подряд вы отмечаете привычки. Растяните, чтобы увидеть подсказку." },
  { kind: "todos", title: "Дела", text: "Ваши и общие дела, ближайшие по сроку первыми. Чем выше виджет, тем больше дел." },
  { kind: "calendar", title: "Календарь", text: "Ближайшие события на две недели. Чем выше виджет, тем больше событий." },
  { kind: "mood", title: "Настроение", text: "Ваше настроение сегодня и настроение партнёра. Растяните, чтобы увидеть названия эмоций." },
  { kind: "weekly", title: "Итоги недели", text: "Привычки, дела, настроение и благодарности за 7 дней." },
  { kind: "together", title: "Мы вместе", text: "Дни вместе, сколько привычек осталось на сегодня и ближайшее событие." },
];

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
            <p className="font-semibold">Виджет «{w.title}»</p>
            <p className="text-sm text-ink-soft">{w.text}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void add(w.kind)} className="shrink-0"><LayoutDashboard className="size-4" aria-hidden /> Добавить</Button>
        </div>
      ))}
      {state === "asked" && <Alert tone="info">Подтвердите добавление в окне телефона. Размер можно менять: удерживайте виджет и тяните за края.</Alert>}
      {state === "manual" && <Alert tone="info">Ваш экран не поддерживает быстрое добавление. Удерживайте пустое место на главном экране, выберите «Виджеты» и найдите Together.</Alert>}
      {state === "old" && <Alert tone="info">Для этих виджетов нужна новая версия приложения. Обновите её в разделе «О приложении» или скачайте заново.</Alert>}
      <p className="text-sm text-ink-soft">Данные виджетов обновляются, когда вы открываете приложение или что-то меняется у пары, а при необходимости и сами примерно раз в полчаса.</p>
    </div>
  );
}
