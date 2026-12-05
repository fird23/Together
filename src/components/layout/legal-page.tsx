import { HomeLink } from "@/components/layout/home-link";
import { Logo } from "@/components/layout/logo";
import { legalUpdated } from "@/lib/legal";

import { tr } from "@/lib/i18n/tr";
/** Каркас юридических страниц: открыты без входа, читаются на телефоне и компьютере. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-milk">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
        <Logo />
        <HomeLink />
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-6">
        <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-ink-faint">{tr("legal-page.1", { LEGAL_UPDATED: legalUpdated() })}</p>
        <div className="legal-text mt-8 space-y-8 leading-relaxed">{children}</div>
      </main>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-serif text-xl font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 text-ink-soft [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-semibold [&_strong]:text-ink">{children}</div>
    </section>
  );
}
