"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Gift, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useLoad } from "@/hooks/use-load";
import { useRealtime } from "@/hooks/use-realtime";
import { listWishes, type WishRow } from "@/services/wishlist";
import { tr } from "@/lib/i18n/tr";

const LIMIT = 3;

function Column({ title, items }: { title: string; items: WishRow[] }) {
  return (
    <div className="min-w-0 rounded-2xl bg-sand-100/60 p-3.5">
      <p className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-faint">
        <span className="truncate">{title}</span><span className="rounded-full bg-paper px-2 py-0.5 text-ink-soft">{items.length}</span>
      </p>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-ink-faint">{tr("wishlist.previewEmpty")}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {items.slice(0, LIMIT).map((w) => (
            <li key={w.id} className="flex items-center gap-2 text-sm"><Gift className="size-3.5 shrink-0 text-accent-600" aria-hidden /><span className="truncate">{w.title}</span></li>
          ))}
          {items.length > LIMIT && <li className="text-xs text-ink-faint">{tr("wishlist.more", { n: items.length - LIMIT })}</li>}
        </ul>
      )}
    </div>
  );
}

/** Короткий вид вишлистов для главной: по три последних желания у каждого и ссылки на полную страницу. */
export function WishlistPreview() {
  const { couple, profile, partner } = useWorkspace();
  const [items, setItems] = useState<WishRow[] | null>(null);
  const load = useCallback(async () => {
    if (!couple) return;
    setItems((await listWishes(couple.id)) ?? []);
  }, [couple]);
  useLoad(load);
  useRealtime("wishlist_items", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });
  if (!couple || !profile) return null;

  const newest = (list: WishRow[]) => [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const mine = newest((items ?? []).filter((w) => w.owner_id === profile.id));
  const theirs = newest((items ?? []).filter((w) => w.owner_id === partner?.id));

  return (
    <div>
      {items === null ? (
        <div className="grid gap-3 sm:grid-cols-2" aria-busy="true"><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-28 rounded-2xl" /></div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Column title={tr("wishlist.mine")} items={mine} />
          <Column title={tr("wishlist.theirs", { name: partner?.display_name ?? tr("couple-hero.7") })} items={theirs} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Link href="/wishlist#new" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent-600 px-4 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-700"><Plus className="size-4" aria-hidden /> {tr("wishlist.add")}</Link>
        <Link href="/wishlist" className="inline-flex items-center gap-1 text-sm font-semibold text-accent-700 underline-offset-4 hover:underline">{tr("wishlist.all")} <ArrowUpRight className="size-4" aria-hidden /></Link>
      </div>
    </div>
  );
}
