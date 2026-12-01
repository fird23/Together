"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart, X } from "lucide-react";

function Notice() {
  const params = useSearchParams();
  const router = useRouter();
  if (params.get("thanks") !== "1") return null;
  return (
    <section role="status" className="mb-5 flex items-center gap-3 rounded-2xl bg-accent-50 p-4 ring-1 ring-accent-200">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-600 text-on-accent"><Heart className="size-5" aria-hidden /></span>
      <p className="min-w-0 flex-1 font-medium">Спасибо вам! Если перевод прошёл, он уже у автора. Это очень приятно ♥</p>
      <button type="button" aria-label="Закрыть" onClick={() => router.replace("/dashboard")} className="grid size-9 place-items-center rounded-lg text-ink-faint hover:bg-accent-100 hover:text-ink"><X className="size-4" aria-hidden /></button>
    </section>
  );
}

/** Сообщение на главной после возврата с оплаты (адрес /dashboard?thanks=1). */
export function ThanksNotice() {
  return <Suspense fallback={null}><Notice /></Suspense>;
}
