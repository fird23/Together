"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const KEY = "together-notice-v1";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
/** «1» — уведомление уже показано (или хранилище недоступно, тогда не навязываем). На сервере тоже «1», чтобы не мигало при загрузке. */
const read = () => { try { return window.localStorage.getItem(KEY) ? "1" : "0"; } catch { return "1"; } };

/**
 * Одноразовое уведомление о том, что сайт хранит на устройстве, и о персональных данных.
 * Реклама и аналитика не используются, поэтому выбора «принять/отклонить» нет: только ознакомиться.
 */
export function ConsentNotice() {
  const seen = useSyncExternalStore(subscribe, read, () => "1");
  if (seen === "1") return null;

  function dismiss() {
    try { window.localStorage.setItem(KEY, new Date().toISOString()); } catch { /* ignore */ }
    listeners.forEach((cb) => cb());
  }

  return (
    <div className="consent-notice" role="region" aria-label="Уведомление о хранении данных">
      <p>
        Together хранит на вашем устройстве только необходимое: вход, оформление и настройки. Рекламы и сторонней аналитики нет. Какие данные мы обрабатываем и как ими управлять, написано в{" "}
        <Link href="/privacy" className="font-semibold underline">Политике конфиденциальности</Link>.
      </p>
      <Button size="sm" onClick={dismiss}>Понятно</Button>
    </div>
  );
}
