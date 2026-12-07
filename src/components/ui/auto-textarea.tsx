"use client";

import { useEffect, useRef } from "react";

/**
 * Поле ввода, которое растёт вместе с текстом, чтобы длинное сообщение было видно целиком.
 * Выше maxHeight появляется прокрутка. Работает в любых браузерах (без field-sizing).
 */
export function AutoTextarea({ value, maxHeight = 180, ...props }: React.ComponentProps<"textarea"> & { value: string; maxHeight?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight + 2 > maxHeight ? "auto" : "hidden";
  }, [value, maxHeight]);
  return <textarea ref={ref} value={value} {...props} />;
}
