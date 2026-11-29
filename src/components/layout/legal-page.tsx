import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { LEGAL_UPDATED } from "@/lib/legal";

/** Каркас юридических страниц: открыты без входа, читаются на телефоне и компьютере. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-milk">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
        <Logo />
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-700 hover:underline"><ArrowLeft className="size-4" aria-hidden /> На главную</Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-6">
        <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-ink-faint">Действует с {LEGAL_UPDATED}</p>
        <div className="legal-text mt-8 space-y-8 leading-relaxed">{children}</div>
        <nav className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-sand-200 pt-6 text-sm" aria-label="Документы">
          <Link href="/privacy" className="text-accent-700 hover:underline">Политика конфиденциальности</Link>
          <Link href="/terms" className="text-accent-700 hover:underline">Пользовательское соглашение</Link>
        </nav>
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
