"use client";

import { ArrowLeft, ExternalLink, Heart, Link2, Pencil, Trash2 } from "lucide-react";
import { ViewableImage } from "@/components/ui/viewable-image";
import { hostOf } from "@/utils/link";
import { nextStatus, type MediaKind } from "@/utils/media";
import type { MediaRow } from "@/services/watchlist";
import { tr } from "@/lib/i18n/tr";
import { cn } from "@/utils/cn";
import type { MessageKey } from "@/lib/i18n/messages";

/** Пять сердечек. Своя оценка нажимается, оценка партнёра только показывается. */
function Hearts({ value, label, onPick }: { value: number; label: string; onPick?: (n: number) => void }) {
  return (
    <div className="media-rating" role={onPick ? "group" : "img"} aria-label={onPick ? label : `${label}: ${value || "—"}`}>
      <span className="media-rating-label">{label}</span>
      <span className="media-hearts">
        {[1, 2, 3, 4, 5].map((n) => {
          const on = n <= value;
          const icon = <Heart size={18} className={cn(on && "fill-current")} aria-hidden />;
          return onPick
            ? <button key={n} type="button" className={cn("media-heart", on && "on")} aria-label={tr("media.rating.set", { n })} aria-pressed={n === value} onClick={() => onPick(n)}>{icon}</button>
            : <span key={n} className={cn("media-heart", on && "on")}>{icon}</span>;
        })}
      </span>
    </div>
  );
}

export function MediaCard({ item, kind, coverUrl, meId, partnerName, partnerId, adderName, busy, onStatus, onRate, onEdit, onDelete }: {
  item: MediaRow; kind: MediaKind; coverUrl?: string; meId: string; partnerId?: string; partnerName: string; adderName: string; busy: boolean;
  onStatus: (status: MediaRow["status"]) => void; onRate: (n: number) => void; onEdit: () => void; onDelete: () => void;
}) {
  const next = nextStatus(item.status);
  const startKey = `media.action.start.${kind}` as MessageKey;
  const finishKey = `media.action.finish.${kind}` as MessageKey;
  return (
    <article className="media-card">
      {coverUrl
        ? <ViewableImage className="media-cover" src={coverUrl} alt={tr("media.cover.alt", { title: item.title })} />
        : <div className="media-cover media-cover-empty" aria-hidden><Heart size={20} /></div>}
      <div className="media-body">
        <div className="media-head">
          <div className="min-w-0">
            <strong>{item.title}</strong>
            <div className="media-meta">
              {item.format && <span className="media-tag">{tr(`media.format.${item.format}` as MessageKey)}</span>}
              <small>{tr("media.addedBy", { name: adderName })}</small>
            </div>
          </div>
          <div className="wishlist-actions">
            <button type="button" onClick={onEdit} disabled={busy} aria-label={tr("calendar-selected-panel.12", { title: item.title })}><Pencil size={15} /></button>
            <button type="button" className="wishlist-delete" onClick={onDelete} disabled={busy} aria-label={tr("calendar-selected-panel.13", { title: item.title })}><Trash2 size={15} /></button>
          </div>
        </div>
        {item.note && <p className="media-note">{item.note}</p>}
        {item.link && (
          <a className="wishlist-link" href={item.link} target="_blank" rel="noopener noreferrer nofollow">
            <Link2 size={12} /><span>{hostOf(item.link)}</span><ExternalLink size={11} />
          </a>
        )}
        {item.status === "done" && (
          <div className="media-ratings">
            <Hearts value={item.ratings[meId] ?? 0} label={tr("media.rating.you")} onPick={onRate} />
            {partnerId && <Hearts value={item.ratings[partnerId] ?? 0} label={tr("media.rating.partner", { name: partnerName })} />}
          </div>
        )}
        <div className="media-actions">
          {next && <button type="button" className="media-step" disabled={busy} onClick={() => onStatus(next)}>{tr(next === "doing" ? startKey : finishKey)}</button>}
          {item.status !== "want" && <button type="button" className="media-back" disabled={busy} onClick={() => onStatus("want")}><ArrowLeft size={14} />{tr("media.action.back")}</button>}
        </div>
      </div>
    </article>
  );
}
