"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LockScreen } from "@/components/couple/lock-screen";
import { HIDDEN_KEY, getLock, isUnlocked, markLocked, markUnlocked, shouldLock } from "@/lib/app-lock";

export const LOCK_CHANGED = "together-lock-changed";

/**
 * Закрывает приложение кодом, если он включён на этом устройстве. Код просят при запуске
 * и когда человек вернулся в приложение через столько минут, сколько выбрано в настройках.
 * Пока приложение закрыто кодом, содержимое страниц даже не отрисовывается.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"checking" | "locked" | "open">("checking");

  const evaluate = useCallback(() => setState(getLock() && !isUnlocked() ? "locked" : "open"), []);
  useEffect(() => {
    const frame = requestAnimationFrame(evaluate);
    const onVisibility = () => {
      const lock = getLock();
      if (document.visibilityState === "hidden") { window.sessionStorage.setItem(HIDDEN_KEY, String(Date.now())); return; }
      const hiddenAt = Number(window.sessionStorage.getItem(HIDDEN_KEY)) || null;
      window.sessionStorage.removeItem(HIDDEN_KEY);
      if (lock && shouldLock(hiddenAt, Date.now(), lock.delay)) { markLocked(); setState("locked"); }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(LOCK_CHANGED, evaluate);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener(LOCK_CHANGED, evaluate); };
  }, [evaluate]);

  if (state === "checking") return null;
  if (state === "locked") return <LockScreen onUnlock={() => { markUnlocked(); setState("open"); }} />;
  return <>{children}</>;
}
