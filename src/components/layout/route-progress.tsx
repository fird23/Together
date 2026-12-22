"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Тонкая полоса сверху: показывает, что страница открывается. Запускается нажатием на внутреннюю ссылку
 * и заканчивается, когда адрес сменился. Если страница не открылась за 10 секунд, полоса пропадает сама.
 */
export function RouteProgress() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const timers = useRef<number[]>([]);
  const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || (url.pathname === window.location.pathname && url.search === window.location.search)) return;
      clear();
      setPhase("loading");
      timers.current.push(window.setTimeout(() => setPhase("idle"), 10_000));
    };
    // Фаза перехвата: ссылки Next сами отменяют обычный переход и обрабатывают клик позже
    document.addEventListener("click", onClick, true);
    return () => { document.removeEventListener("click", onClick, true); clear(); };
  }, []);

  // Адрес сменился: дорисовываем полосу до конца и убираем
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setPhase((current) => {
        if (current !== "loading") return current;
        clear();
        timers.current.push(window.setTimeout(() => setPhase("idle"), 320));
        return "done";
      });
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  if (phase === "idle") return null;
  return <div className={`route-progress ${phase}`} role="progressbar" aria-hidden />;
}
