"use client";

import { useEffect } from "react";

/** Имя события, которое быстрые действия отправляют после перехода на ту же страницу с новым #якорем. */
export const HASH_EVENT = "together:hash";

/**
 * Вызывает open(), когда в адресе стоит нужный якорь (например #new): при открытии страницы
 * и когда якорь меняется, пока человек уже на этой странице (кнопка «+» в нижней панели).
 */
export function useOpenOnHash(hash: string, open: () => void) {
  useEffect(() => {
    const check = () => { if (window.location.hash === hash) open(); };
    const id = requestAnimationFrame(check);
    window.addEventListener("hashchange", check);
    window.addEventListener(HASH_EVENT, check);
    return () => { cancelAnimationFrame(id); window.removeEventListener("hashchange", check); window.removeEventListener(HASH_EVENT, check); };
  }, [hash, open]);
}
