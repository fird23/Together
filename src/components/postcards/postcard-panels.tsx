"use client";

import { useState } from "react";
import { Gift, Mail } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PostcardCanvas } from "@/components/postcards/postcard-canvas";
import { PostcardEditor } from "@/components/postcards/postcard-editor";
import { PostcardViewer } from "@/components/postcards/postcard-viewer";
import { deletePostcard, markPostcardOpened, sendPostcard, type PostcardRow } from "@/services/postcards";
import type { CardDesign } from "@/utils/postcard";
import { formatDateRu } from "@/utils/days";
import { tr } from "@/lib/i18n/tr";
import { cn } from "@/utils/cn";

type Filter = "all" | "toMe" | "fromMe";
const FILTERS: Filter[] = ["all", "toMe", "fromMe"];

/** Вкладка «Создать»: редактор. После отправки сообщает странице, что делать дальше. */
export function PostcardComposer({ onSent }: { onSent: (notice: string) => void }) {
  const { couple, profile, partner } = useWorkspace();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editorKey, setEditorKey] = useState(0);
  if (!couple || !profile) return null;

  async function send(design: CardDesign, toPartner: boolean): Promise<boolean> {
    if (!couple || !profile) return false;
    setSaving(true); setError("");
    try {
      await sendPostcard(couple.id, profile.id, toPartner ? partner?.id ?? null : null, design);
      setEditorKey((k) => k + 1);
      onSent(toPartner && partner ? tr("cards.send.sentTo", { name: partner.display_name }) : tr("cards.send.kept"));
      return true;
    } catch { setError(tr("cards.send.error")); return false; }
    finally { setSaving(false); }
  }

  return (
    <section className="dashboard-card">
      <PostcardEditor key={editorKey} signature={profile.display_name} partnerName={partner?.display_name ?? null} busy={saving} error={error} onSend={send} />
    </section>
  );
}

/** Вкладка «Открытки»: альбом подаренных, полученных и своих открыток. */
export function PostcardAlbumPanel({ cards, notice, onChanged }: { cards: PostcardRow[]; notice: string; onChanged: () => Promise<void> | void }) {
  const { profile, partner } = useWorkspace();
  const [filter, setFilter] = useState<Filter>("all");
  const [viewing, setViewing] = useState<PostcardRow | null>(null);
  const [removing, setRemoving] = useState<PostcardRow | null>(null);
  const [error, setError] = useState("");
  const meId = profile?.id ?? "";

  const nameOf = (id: string | null) => (id === meId ? tr("menu.you") : partner?.display_name ?? tr("couple-hero.7"));
  const titleOf = (c: PostcardRow) => (c.to_id === meId ? tr("cards.view.fromTitle", { name: nameOf(c.author_id) }) : c.to_id ? tr("cards.view.toTitle", { name: nameOf(c.to_id) }) : tr("cards.view.selfTitle"));
  const filtered = cards.filter((c) => filter === "all" || (filter === "toMe" ? c.to_id === meId : c.author_id === meId));

  async function open(card: PostcardRow) {
    setViewing(card); setError("");
    if (card.to_id === meId && !card.opened_at) {
      if (await markPostcardOpened(card.id)) await onChanged();
      else setError(tr("cards.error.open"));
    }
  }

  return (
    <section className="dashboard-card">
      {notice && <p role="status" className="card-notice">{notice}</p>}
      {error && <p role="alert" className="card-notice text-danger">{error}</p>}
      <div className="media-chips" role="radiogroup" aria-label={tr("cards.filter.aria")}>
        {FILTERS.map((f) => <button key={f} type="button" role="radio" aria-checked={filter === f} className={cn("media-chip", filter === f && "active")} onClick={() => setFilter(f)}>{tr(`cards.filter.${f}`)}</button>)}
      </div>
      {filtered.length === 0 ? (
        <div className="wishlist-empty"><Mail size={32} aria-hidden /><p>{tr("cards.album.empty")}</p></div>
      ) : (
        <ul className="card-grid">
          {filtered.map((c) => {
            const gift = c.to_id === meId && !c.opened_at;
            return (
              <li key={c.id}>
                <button type="button" className={cn("card-tile", gift && "is-gift")} onClick={() => void open(c)} aria-label={gift ? tr("cards.card.open") : titleOf(c)}>
                  {gift ? (
                    <span className="card-gift"><Gift size={44} aria-hidden /><strong>{tr("cards.card.gift")}</strong><small>{tr("cards.card.tapToOpen")}</small></span>
                  ) : <PostcardCanvas design={c.design} width={300} label={titleOf(c)} className="card-thumb" />}
                </button>
                <p className="card-caption">
                  <span>{c.to_id === meId ? tr("cards.card.from", { name: nameOf(c.author_id) }) : c.to_id ? tr("cards.card.to", { name: nameOf(c.to_id) }) : tr("cards.card.self")}</span>
                  <small>{formatDateRu(c.created_at.slice(0, 10))}{c.author_id === meId && c.to_id ? ` · ${c.opened_at ? tr("cards.card.opened") : tr("cards.card.unopened")}` : ""}</small>
                </p>
              </li>
            );
          })}
        </ul>
      )}

      <PostcardViewer card={viewing} title={viewing ? titleOf(viewing) : ""} canDelete={viewing?.author_id === meId} onClose={() => setViewing(null)} onDelete={(c) => setRemoving(c)} />
      <ConfirmDialog open={removing !== null} onClose={() => setRemoving(null)} title={tr("cards.delete.title")} description={tr("cards.delete.text")} confirmLabel={tr("cards.view.delete")}
        onConfirm={async () => { if (removing && !(await deletePostcard(removing.id))) throw new Error(tr("cards.error.open")); setViewing(null); await onChanged(); }} />
    </section>
  );
}
