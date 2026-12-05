"use client";

import { CalendarDays, Link2, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { VennBackdrop } from "@/components/couple/venn-backdrop";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LandingActions } from "@/components/layout/landing-actions";
import { AndroidDownloadLink } from "@/components/native/android-app-card";
import { SiteFooter } from "@/components/layout/site-footer";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const points = lazyI18n(() => ([
  { icon: CalendarDays, title: tr("page.1"), text: tr("page.2") },
  { icon: Link2, title: tr("page.3"), text: tr("page.4") },
  { icon: ShieldCheck, title: tr("page.5"), text: tr("page.6") },
]));

export default function Home() {
  return (
    <div className="landing-root min-h-dvh bg-milk">
      {/* В оболочке приложения прячем главную сразу, без вспышки, пока не сработает переход в пространство */}
      <script dangerouslySetInnerHTML={{ __html: "try{var c=window.Capacitor;if(c&&c.isNativePlatform&&c.isNativePlatform())document.documentElement.classList.add('is-native')}catch(e){}" }} />
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <Logo />
        <ThemeToggle />
      </header>
      <main>
        <section className="relative isolate overflow-hidden">
          <VennBackdrop className="opacity-80" />
          <div className="relative mx-auto max-w-5xl px-5 pb-20 pt-16 sm:pb-28 sm:pt-24">
            <h1 className="max-w-2xl font-serif text-5xl font-semibold leading-[1.05] tracking-tight sm:text-7xl">
              {tr("page.7")}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
              {tr("page.8")}
            </p>
            <div className="mt-9">
              <LandingActions />
              <AndroidDownloadLink />
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-5xl px-5 pb-24">
          <ul className="grid gap-10 sm:grid-cols-3">
            {points.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon className="size-6 text-accent-600" aria-hidden />
                <h2 className="mt-4 font-serif text-xl font-semibold">{title}</h2>
                <p className="mt-2 leading-relaxed text-ink-soft">{text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter className="mb-10 max-w-5xl px-5" />
    </div>
  );
}
