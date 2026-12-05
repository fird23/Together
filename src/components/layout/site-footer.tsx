"use client";

import Link from "next/link";
import { Heart, LifeBuoy, Mail, Send } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { APP_VERSION } from "@/lib/changelog";
import { AUTHOR_TELEGRAM_URL, CHANNEL_TELEGRAM_URL, SITE_EMAIL } from "@/lib/site-links";
import { thanksEnabled } from "@/lib/thanks";

import { tr } from "@/lib/i18n/tr";
const pill = "inline-flex h-9 items-center gap-1.5 rounded-full bg-sand-100 px-3.5 text-sm font-medium text-ink hover:bg-sand-200";
const textLink = "hover:text-ink hover:underline";

/**
 * Подвал сайта: документы, контакты автора, поддержка и «Поблагодарить». Показывается на всех страницах.
 * Telegram и почта появляются, когда заданы переменные NEXT_PUBLIC_AUTHOR_TELEGRAM, NEXT_PUBLIC_CHANNEL_TELEGRAM и NEXT_PUBLIC_CONTACT_EMAIL.
 */
export function SiteFooter({ className = "" }: { className?: string }) {
  const { profile } = useWorkspace();
  return (
    <footer className={`site-footer mx-auto w-full max-w-7xl border-t border-sand-200 pt-6 text-sm text-ink-faint ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        {profile && <Link href="/support" className={pill}><LifeBuoy className="size-4" aria-hidden /> {tr("admin-overview.19")}</Link>}
        {thanksEnabled && <Link href="/thanks" className={pill}><Heart className="size-4 text-accent-600" aria-hidden /> {tr("about-app.16")}</Link>}
      </div>
      <nav aria-label={tr("site-footer.1")} className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/privacy" className={textLink}>{tr("about-app.14")}</Link>
        <Link href="/terms" className={textLink}>{tr("page.71")}</Link>
        {AUTHOR_TELEGRAM_URL && <a href={AUTHOR_TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className={`${textLink} inline-flex items-center gap-1`}><Send className="size-3.5" aria-hidden /> {tr("site-footer.2")}</a>}
        {CHANNEL_TELEGRAM_URL && <a href={CHANNEL_TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className={`${textLink} inline-flex items-center gap-1`}><Send className="size-3.5" aria-hidden /> {tr("app-section.5")}</a>}
        {SITE_EMAIL && <a href={`mailto:${SITE_EMAIL}`} className={`${textLink} inline-flex items-center gap-1`}><Mail className="size-3.5" aria-hidden /> {SITE_EMAIL}</a>}
        {!profile && <Link href="/login" className={textLink}>{tr("login-form.8")}</Link>}
      </nav>
      <p className="mt-4 text-xs">Together {APP_VERSION}</p>
    </footer>
  );
}
