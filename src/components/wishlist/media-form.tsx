"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Check, ImagePlus, Loader2, Plus, X } from "lucide-react";
import { compressImage } from "@/lib/image";
import { talkImageUrls } from "@/services/talk-media";
import { FORMATS, type MediaFormat, type MediaKind } from "@/utils/media";
import type { MediaRow } from "@/services/watchlist";
import { tr } from "@/lib/i18n/tr";
import { cn } from "@/utils/cn";
import type { MessageKey } from "@/lib/i18n/messages";

export type MediaValues = { format: MediaFormat; title: string; note: string; link: string; photo: Blob | null; removePhoto: boolean };

/** Форма записи: и для добавления, и для правки. Обложка необязательна. */
export function MediaForm({ kind, initial, busy, autoFocus, submitLabel, onSubmit, onCancel }: {
  kind: MediaKind;
  initial?: MediaRow;
  busy: boolean;
  autoFocus?: boolean;
  submitLabel: string;
  onSubmit: (values: MediaValues) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [format, setFormat] = useState<MediaFormat>(initial?.format ?? FORMATS[kind][0]);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [photo, setPhoto] = useState<{ blob: Blob; preview: string } | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [existingUrl, setExistingUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    const path = initial?.media_path;
    if (path) void talkImageUrls([path]).then((m) => { if (alive) setExistingUrl(m[path] ?? null); });
    return () => { alive = false; };
  }, [initial?.media_path]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.preview); }, [photo]);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError("");
    try {
      const blob = await compressImage(file, { maxSide: 900, maxBytes: 300 * 1024 });
      setPhoto({ blob, preview: URL.createObjectURL(blob) });
      setRemovePhoto(false);
    } catch (err) { setPhotoError(err instanceof Error ? err.message : tr("media.error.save")); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await onSubmit({ format, title, note, link, photo: photo?.blob ?? null, removePhoto });
    if (ok && !initial) { setTitle(""); setNote(""); setLink(""); setPhoto(null); setRemovePhoto(false); }
  }

  const shown = photo?.preview ?? (!removePhoto ? existingUrl : null);
  const key = (name: string) => `media.form.${name}.${kind}` as MessageKey;

  return (
    <form className="wishlist-form media-form" onSubmit={submit}>
      <div className="media-chips" role="radiogroup" aria-label={tr("media.form.format")}>
        {FORMATS[kind].map((f) => (
          <button key={f} type="button" role="radio" aria-checked={format === f} className={cn("media-chip", format === f && "active")} onClick={() => setFormat(f)}>
            {tr(`media.format.${f}` as MessageKey)}
          </button>
        ))}
      </div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={tr(key("titlePh"))} aria-label={tr(key("titlePh"))} required autoFocus={autoFocus} />
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={240} placeholder={tr(key("notePh"))} aria-label={tr(key("notePh"))} />
      <input value={link} onChange={(e) => setLink(e.target.value)} maxLength={500} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder={tr("media.form.link")} aria-label={tr("media.form.link")} />
      {shown && (
        <div className="talk-attach media-cover-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown} alt={tr("media.cover.alt", { title: title || "…" })} />
          <button type="button" aria-label={tr("media.cover.remove")} onClick={() => { setPhoto(null); setRemovePhoto(true); }}><X size={14} /></button>
        </div>
      )}
      <div className="wishlist-form-actions">
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={pick} />
        <button type="button" className="talk-attach-btn" onClick={() => fileInput.current?.click()}><ImagePlus size={15} />{shown ? tr("media.cover.change") : tr("media.cover.add")}</button>
        <span className="flex-1" />
        <button type="button" className="wishlist-cancel" onClick={onCancel}>{tr("avatar-picker.8")}</button>
        <button type="submit" className="wishlist-submit" disabled={!title.trim() || busy}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : initial ? <Check size={15} /> : <Plus size={15} />}{busy ? tr("habit-progress-modal.10") : submitLabel}
        </button>
      </div>
      {photoError && <p role="alert" className="text-sm text-danger">{photoError}</p>}
    </form>
  );
}
