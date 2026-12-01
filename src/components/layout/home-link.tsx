"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";

/**
 * Ссылка «домой» в шапке открытых страниц (благодарность, документы): тем, кто вошёл, ведёт в приложение (/dashboard),
 * остальным на главную страницу сайта. Пока неизвестно, вошёл ли человек, показываем нейтральное «Назад».
 */
export function HomeLink() {
  const { status } = useWorkspace();
  const inApp = status === "ready";
  const label = status === "loading" ? "Назад" : inApp ? "В приложение" : "На главную";
  return (
    <Link href={inApp ? "/dashboard" : "/"} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-700 hover:underline">
      <ArrowLeft className="size-4" aria-hidden /> {label}
    </Link>
  );
}
