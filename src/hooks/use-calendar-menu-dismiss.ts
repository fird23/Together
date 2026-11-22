"use client";

import { useEffect } from "react";
import type { RefObject } from "react";

/**
 * Служебные подписки календаря на окно:
 * отпускание кнопки мыши где угодно завершает выделение дней (onRelease),
 * а открытое меню закрывается по Esc, клику снаружи, прокрутке и изменению размера окна.
 */
export function useCalendarMenuDismiss(menu: unknown, menuRef: RefObject<HTMLElement | null>, close: () => void, onRelease: () => void) {
  useEffect(() => {
    window.addEventListener("pointerup", onRelease);
    window.addEventListener("pointercancel", onRelease);
    return () => { window.removeEventListener("pointerup", onRelease); window.removeEventListener("pointercancel", onRelease); };
  }, [onRelease]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const onDown = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) close(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menu, menuRef, close]);
}
