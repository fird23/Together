import type { Metadata } from "next";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { ThanksForm } from "@/components/thanks/thanks-form";
import { SiteFooter } from "@/components/layout/site-footer";
import { HomeLink } from "@/components/layout/home-link";
import { thanksEnabled, walletEnabled } from "@/lib/thanks";

export const metadata: Metadata = { title: "Поблагодарить автора" };

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { paid } = await searchParams;
  return (
    <div className="min-h-dvh bg-milk">
      <header className="mx-auto flex h-16 max-w-2xl items-center justify-between px-5">
        <Logo />
        <HomeLink />
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-6">
        <span className="grid size-12 place-items-center rounded-full bg-accent-100 text-accent-700"><Heart className="size-6" aria-hidden /></span>
        <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Поблагодарить автора</h1>
        <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
          Together делает один человек: сервис бесплатный и без рекламы. Если он вам нравится, можно сказать спасибо любой суммой. Это добровольно: взамен ничего не открывается и не меняется, всем пользоваться можно так же, как раньше.
        </p>

        {paid === "1" && (
          <p role="status" className="mt-6 rounded-2xl bg-success-soft p-4 font-medium text-success">Спасибо вам! Если перевод прошёл, он уже у автора. Это очень приятно ♥</p>
        )}

        <div className="mt-8 space-y-6">
          {walletEnabled && <ThanksForm />}
          {!thanksEnabled && <p className="rounded-2xl bg-paper p-5 text-ink-soft ring-1 ring-sand-200">Приём благодарностей пока не подключён. Загляните позже.</p>}
        </div>

        <p className="mt-6 text-sm leading-relaxed text-ink-faint">
          Это добровольный перевод в знак благодарности, он ничего не даёт взамен. Если ошиблись суммой, напишите автору через раздел «Поддержка» в приложении. Подробнее о платежах: <Link href="/privacy" className="underline">Политика конфиденциальности</Link>.
        </p>
        <SiteFooter className="mt-12" />
      </main>
    </div>
  );
}
