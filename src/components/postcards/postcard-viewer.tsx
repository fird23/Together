"use client";

import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { PostcardCanvas } from "@/components/postcards/postcard-canvas";
import { postcardToBlob } from "@/lib/postcard-render";
import type { PostcardRow } from "@/services/postcards";
import { tr } from "@/lib/i18n/tr";

/** Открытка на весь экран: скачать картинкой и (для автора) удалить. */
export function PostcardViewer({ card, title, canDelete, onClose, onDelete }: {
  card: PostcardRow | null; title: string; canDelete: boolean; onClose: () => void; onDelete: (card: PostcardRow) => void;
}) {
  const [error, setError] = useState("");

  async function download(c: PostcardRow) {
    setError("");
    try {
      const href = URL.createObjectURL(await postcardToBlob(c.design));
      const a = document.createElement("a");
      a.href = href; a.download = `together-card-${c.created_at.slice(0, 10)}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 10_000);
    } catch { setError(tr("cards.view.downloadError")); }
  }

  return (
    <Modal open={card !== null} onClose={() => { setError(""); onClose(); }} title={title}>
      {card && (
        <div className="card-view">
          <PostcardCanvas design={card.design} width={720} label={title} className="card-canvas card-reveal" />
          {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
          <div className="card-view-actions">
            <button type="button" className="wishlist-submit" onClick={() => void download(card)}><Download size={16} />{tr("cards.view.download")}</button>
            {canDelete && <button type="button" className="wishlist-cancel card-delete" onClick={() => onDelete(card)}><Trash2 size={16} />{tr("cards.view.delete")}</button>}
          </div>
        </div>
      )}
    </Modal>
  );
}
