"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Clapperboard, Gift, PiggyBank, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { MediaListView } from "@/components/wishlist/media-list-view";
import { WishlistView } from "@/components/wishlist/wishlist-view";
import { SavingsView } from "@/components/savings/savings-view";
import { FeatureOff } from "@/components/ui/feature-off";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { HASH_EVENT } from "@/hooks/use-open-on-hash";
import { parseWishHash, type WishTab } from "@/lib/wishlist-tabs";
import { featureOn, type FeatureKey } from "@/utils/features";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/utils/cn";

const TABS: { id: WishTab; feature: FeatureKey; icon: LucideIcon }[] = [
  { id: "wishes", feature: "wishlist", icon: Gift },
  { id: "watch", feature: "watchlist", icon: Clapperboard },
  { id: "read", feature: "watchlist", icon: BookOpen },
  { id: "savings", feature: "savings", icon: PiggyBank },
];

/** Страница «Желания»: вишлист, «хотим посмотреть», «хотим почитать» и копилка. Вкладка запоминается в адресе (#watch). */
export function WishlistPage() {
  const { couple } = useWorkspace();
  const available = TABS.filter((t) => featureOn(couple, t.feature));
  // null, пока не прочитали адрес: так при открытии /wishlist#savings не мелькает вкладка вишлиста
  const [chosen, setChosen] = useState<WishTab | null>(null);
  const tab = chosen && available.some((t) => t.id === chosen) ? chosen : available[0]?.id;

  const syncFromHash = useCallback(() => {
    const route = parseWishHash(window.location.hash);
    if (route) setChosen(route.tab);
    else setChosen((old) => old ?? "wishes");
  }, []);
  useEffect(() => {
    // Первое чтение адреса откладываем на кадр: вкладка выбирается один раз, без лишней перерисовки
    const first = requestAnimationFrame(syncFromHash);
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener(HASH_EVENT, syncFromHash);
    return () => { cancelAnimationFrame(first); window.removeEventListener("hashchange", syncFromHash); window.removeEventListener(HASH_EVENT, syncFromHash); };
  }, [syncFromHash]);

  function pick(id: WishTab) {
    setChosen(id);
    // Адрес обновляем без прокрутки и без записи в историю: «назад» уходит со страницы, а не по вкладкам
    window.history.replaceState(null, "", `#${id}`);
  }

  if (chosen === null) return <div className="mx-auto h-72 max-w-3xl" aria-hidden />;
  if (!tab) return <FeatureOff kind="wishlist" title={tr("wishes.title")} />;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={tr("wishes.title")} description={tr("wishes.subtitle")} />

      {available.length > 1 && (
        <div className="wishes-tabs" role="tablist" aria-label={tr("wishes.tabs.aria")}>
          {available.map(({ id, icon: Icon }) => (
            <button key={id} type="button" role="tab" id={`wishes-tab-${id}`} aria-selected={tab === id} aria-controls="wishes-panel" className={cn(tab === id && "active")} onClick={() => pick(id)}>
              <Icon size={18} aria-hidden />
              <span>{tr(`wishes.tab.${id}` as MessageKey)}</span>
            </button>
          ))}
        </div>
      )}

      <div id="wishes-panel" role="tabpanel" aria-labelledby={`wishes-tab-${tab}`} className="mt-4">
        {tab === "wishes" && <WishlistView />}
        {tab === "watch" && <MediaListView kind="watch" />}
        {tab === "read" && <MediaListView kind="read" />}
        {tab === "savings" && <SavingsView />}
      </div>
    </div>
  );
}
