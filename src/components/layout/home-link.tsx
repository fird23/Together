"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";

import { tr } from "@/lib/i18n/tr";
/**
 * Ссылка «домой» в шапке открытых страниц (благодарность, документы): тем, кто вошёл, ведёт в приложение (/dashboard),
 * остальным на главную страницу сайта. Пока неизвестно, вошёл ли человек, показываем нейтральное «Назад».
 */
export function HomeLink() {
  const { status } = useWorkspace();
  const inApp = status === "ready";
  const label = status === "loading" ? tr("create-couple-view.6") : inApp ? tr("home-link.1") : tr("invite-view.10");
  return (
    <Link href={inApp ? "/dashboard" : "/"} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-700 hover:underline">
      <ArrowLeft className="size-4" aria-hidden /> {label}
    </Link>
  );
}
