"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Images, Mail, PenLine, type LucideIcon } from "lucide-react";
import { AlbumView } from "@/components/album/album-view";
import { PageHeader } from "@/components/layout/page-header";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { FeatureOff } from "@/components/ui/feature-off";
import { PostcardAlbumPanel, PostcardComposer } from "@/components/postcards/postcard-panels";
import { HASH_EVENT } from "@/hooks/use-open-on-hash";
import { useLoad } from "@/hooks/use-load";
import { useRealtime } from "@/hooks/use-realtime";
import { lastDbFailure } from "@/lib/errors";
import { listPostcards, type PostcardRow } from "@/services/postcards";
import { featureOn, type FeatureKey } from "@/utils/features";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/utils/cn";

type Tab = "photos" | "cards" | "new";
const TABS: { id: Tab; feature: FeatureKey; icon: LucideIcon }[] = [
  { id: "photos", feature: "album", icon: Images },
  { id: "cards", feature: "cards", icon: Mail },
  { id: "new", feature: "cards", icon: PenLine },
];
const isTab = (x: string): x is Tab => TABS.some((t) => t.id === x);

/** Страница «Альбом»: фото и видео, открытки и редактор открыток. Вкладка запоминается в адресе (#cards). */
export function AlbumPage() {
  const { couple, profile } = useWorkspace();
  const [chosen, setChosen] = useState<Tab | null>(null);
  const [cards, setCards] = useState<PostcardRow[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const cardsOn = featureOn(couple, "cards");

  const load = useCallback(async () => {
    if (!couple || !cardsOn) return;
    const rows = await listPostcards(couple.id);
    if (!rows) { setError(lastDbFailure(tr("cards.error.load"))); return; }
    setError(""); setCards(rows);
  }, [couple, cardsOn]);
  useLoad(load);
  useRealtime("postcards", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) && cardsOn });

  const syncFromHash = useCallback(() => {
    const hash = window.location.hash.replace(/^#/, "");
    setChosen(isTab(hash) ? hash : (old) => old ?? "photos");
  }, []);
  useEffect(() => {
    const first = requestAnimationFrame(syncFromHash);
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener(HASH_EVENT, syncFromHash);
    return () => { cancelAnimationFrame(first); window.removeEventListener("hashchange", syncFromHash); window.removeEventListener(HASH_EVENT, syncFromHash); };
  }, [syncFromHash]);

  const available = TABS.filter((t) => featureOn(couple, t.feature));
  const unopened = useMemo(() => cards.filter((c) => c.to_id === profile?.id && !c.opened_at).length, [cards, profile?.id]);
  const tab = chosen && available.some((t) => t.id === chosen) ? chosen : available[0]?.id;

  function pick(id: Tab) {
    setChosen(id); setNotice("");
    window.history.replaceState(null, "", `#${id}`);
  }

  if (chosen === null) return <div className="mx-auto h-72 max-w-6xl" aria-hidden />;
  if (!tab) return <FeatureOff kind="wishlist" title={tr("album.title")} />;
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={tr("album.title")} description={tr("album.subtitle")} />
      {available.length > 1 && (
        <div className={cn("wishes-tabs", available.length === 2 && "two")} style={available.length === 3 ? { gridTemplateColumns: "repeat(3,minmax(0,1fr))" } : undefined} role="tablist" aria-label={tr("album.tabs.aria")}>
          {available.map(({ id, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={cn(tab === id && "active")} onClick={() => pick(id)}>
              <Icon size={18} aria-hidden /><span>{tr(`album.tab.${id}` as MessageKey)}</span>
              {id === "cards" && unopened > 0 && <b className="card-dot" aria-label={tr("cards.card.new")}>{unopened}</b>}
            </button>
          ))}
        </div>
      )}
      <div className="mt-5">
        {tab === "photos" && <AlbumView embedded />}
        {tab === "cards" && <div className="mx-auto max-w-4xl">{error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}<PostcardAlbumPanel cards={cards} notice={notice} onChanged={load} /></div>}
        {tab === "new" && <div className="mx-auto max-w-4xl"><PostcardComposer onSent={(text) => { void load(); pick("cards"); setNotice(text); }} /></div>}
      </div>
    </div>
  );
}
