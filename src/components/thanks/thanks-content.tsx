"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { ThanksForm } from "@/components/thanks/thanks-form";
import { HomeLink } from "@/components/layout/home-link";
import { thanksEnabled, walletEnabled } from "@/lib/thanks";

import { tr } from "@/lib/i18n/tr";
export function ThanksContent({ paid }: { paid?: string }) {
  return (
    <div className="min-h-dvh bg-milk">
      <header className="mx-auto flex h-16 max-w-2xl items-center justify-between px-5">
        <Logo />
        <HomeLink />
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-6">
        <span className="grid size-12 place-items-center rounded-full bg-accent-100 text-accent-700"><Heart className="size-6" aria-hidden /></span>
        <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{tr("about-app.16")}</h1>
        <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
          {tr("page.96")}
        </p>

        {paid === "1" && (
          <p role="status" className="mt-6 rounded-2xl bg-success-soft p-4 font-medium text-success">{tr("thanks-notice.1")}</p>
        )}

        <div className="mt-8 space-y-6">
          {walletEnabled && <ThanksForm />}
          {!thanksEnabled && <p className="rounded-2xl bg-paper p-5 text-ink-soft ring-1 ring-sand-200">{tr("page.97")}</p>}
        </div>

        <p className="mt-6 text-sm leading-relaxed text-ink-faint">
          {tr("page.98")} <Link href="/privacy" className="underline">{tr("about-app.14")}</Link>.
        </p>
      </main>
    </div>
  );
}
