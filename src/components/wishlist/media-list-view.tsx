"use client";

import { useCallback, useEffect, useState } from "react";
import { Clapperboard, BookOpen, Plus, Sparkles } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Illustration } from "@/components/ui/illustrations";
import { MediaCard } from "@/components/wishlist/media-card";
import { MediaForm, type MediaValues } from "@/components/wishlist/media-form";
import { useLoad } from "@/hooks/use-load";
import { useOpenOnHash } from "@/hooks/use-open-on-hash";
import { useRealtime } from "@/hooks/use-realtime";
import { lastDbFailure } from "@/lib/errors";
import { removeTalkImages, talkImageUrls, uploadTalkImage } from "@/services/talk-media";
import { deleteMedia, listMedia, saveMedia, setMediaRatings, setMediaStatus, type MediaRow } from "@/services/watchlist";
import { MEDIA_STATUSES, countByStatus, visibleItems, withRating, type MediaKind, type MediaStatus } from "@/utils/media";
import { normalizeLink } from "@/utils/link";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";

/** Список «Хотим посмотреть» или «Хотим почитать»: три статуса, оценки сердечками, обложки. */
export function MediaListView({ kind }: { kind: MediaKind }) {
  const { couple, profile, partner } = useWorkspace();
  const [items, setItems] = useState<MediaRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<MediaStatus>("want");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [removing, setRemoving] = useState<MediaRow | null>(null);

  const load = useCallback(async () => {
    if (!couple) return;
    const rows = await listMedia(couple.id, kind);
    if (!rows) { setError(lastDbFailure(tr("media.error.load"))); setLoaded(true); return; }
    setItems(rows);
    setLoaded(true);
  }, [couple, kind]);
  useLoad(load);
  useRealtime("watchlist_items", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });
  // /wishlist#watch-new и #read-new (кнопка быстрых действий) сразу открывают форму
  useOpenOnHash(`#${kind}-new`, useCallback(() => { setStatus("want"); setAdding(true); }, []));

  // Временные ссылки на обложки (бакет закрытый)
  useEffect(() => {
    const missing = items.map((i) => i.media_path).filter((p): p is string => Boolean(p) && !urls[p as string]);
    if (missing.length === 0) return;
    let alive = true;
    void talkImageUrls(missing).then((m) => { if (alive) setUrls((old) => ({ ...old, ...m })); });
    return () => { alive = false; };
  }, [items, urls]);

  async function save(values: MediaValues, existing?: MediaRow): Promise<boolean> {
    if (!couple || !profile || !values.title.trim()) return false;
    let link: string | null;
    try { link = normalizeLink(values.link); } catch { setError(tr("media.error.link")); return false; }
    setSaving(true); setError("");
    let uploaded: string | null = null;
    try {
      let mediaPath = existing?.media_path ?? null;
      if (values.photo) { uploaded = await uploadTalkImage(couple.id, values.photo); mediaPath = uploaded; }
      else if (values.removePhoto) mediaPath = null;
      await saveMedia(couple.id, profile.id, kind, existing?.id ?? null, {
        format: values.format, title: values.title.trim(), note: values.note.trim() || null, link, media_path: mediaPath,
      });
      if (existing?.media_path && existing.media_path !== mediaPath) await removeTalkImages([existing.media_path]).catch(() => {});
      setEditing(null);
      await load();
      return true;
    } catch {
      if (uploaded) await removeTalkImages([uploaded]).catch(() => {});
      setError(tr("media.error.save"));
      return false;
    } finally { setSaving(false); }
  }

  async function move(item: MediaRow, to: MediaStatus) {
    setBusy(item.id); setError("");
    if (await setMediaStatus(item.id, to)) {
      // Следом за записью переключаем вкладку, чтобы она не «пропала» из виду
      setStatus(to);
      await load();
    } else setError(tr("media.error.update"));
    setBusy(null);
  }

  async function rate(item: MediaRow, n: number) {
    if (!profile) return;
    const ratings = withRating(item.ratings, profile.id, n);
    setItems((old) => old.map((x) => (x.id === item.id ? { ...x, ratings } : x)));
    if (!(await setMediaRatings(item.id, ratings))) { setError(tr("media.error.update")); await load(); }
  }

  async function remove(item: MediaRow) {
    if (!(await deleteMedia(item.id))) throw new Error(tr("media.error.update"));
    if (item.media_path) await removeTalkImages([item.media_path]).catch(() => {});
    await load();
  }

  const counts = countByStatus(items);
  const shown = visibleItems(items, status);
  const nameOf = (id: string) => (id === profile?.id ? tr("menu.you") : partner?.display_name ?? tr("couple-hero.7"));
  const Icon = kind === "watch" ? Clapperboard : BookOpen;
  const statusLabel = (s: MediaStatus) => tr((s === "want" ? "media.status.want" : `media.status.${s}.${kind}`) as MessageKey);

  return (
    <section className="dashboard-card wishlist-card">
      <div className="wishlist-heading">
        <div className="flex items-center gap-3">
          <span className="dashboard-icon icon-peach"><Icon size={19} /></span>
          <div>
            <h2 className="font-serif text-xl font-semibold">{tr(`media.title.${kind}` as MessageKey)}</h2>
            <p className="text-sm text-ink-soft">{tr(`media.subtitle.${kind}` as MessageKey)}</p>
          </div>
        </div>
        <span className="wishlist-count"><Sparkles size={13} />{tr("media.wantCount", { n: counts.want })}</span>
      </div>

      <div className="wishlist-tabs media-status-tabs" role="tablist" aria-label={tr("media.status.aria")}>
        {MEDIA_STATUSES.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={status === s} className={status === s ? "active" : ""} onClick={() => setStatus(s)}>
            {statusLabel(s)} <span>{counts[s]}</span>
          </button>
        ))}
      </div>

      {adding
        ? <MediaForm kind={kind} autoFocus busy={saving && editing === null} submitLabel={tr("media.form.add")} onCancel={() => setAdding(false)}
            onSubmit={async (v) => { const ok = await save(v); if (ok) { setAdding(false); setStatus("want"); } return ok; }} />
        : <button type="button" className="wishlist-add-btn" onClick={() => setAdding(true)}><span aria-hidden><Plus size={18} /></span>{tr("media.add")}</button>}

      <div className="media-list">
        {loaded && shown.length === 0 && (
          <div className="wishlist-empty">
            <Illustration kind="wishlist" />
            <p>{tr(`media.empty.${status}.${kind}` as MessageKey)}</p>
          </div>
        )}
        {shown.map((item) => editing === item.id ? (
          <article className="media-card is-editing" key={item.id}>
            <MediaForm kind={kind} initial={item} busy={saving} submitLabel={tr("media.form.save")} onCancel={() => setEditing(null)} onSubmit={(v) => save(v, item)} />
          </article>
        ) : (
          <MediaCard key={item.id} item={item} kind={kind} coverUrl={item.media_path ? urls[item.media_path] : undefined}
            meId={profile?.id ?? ""} partnerId={partner?.id} partnerName={partner?.display_name ?? tr("couple-hero.7")} adderName={nameOf(item.added_by)}
            busy={busy === item.id} onStatus={(to) => void move(item, to)} onRate={(n) => void rate(item, n)}
            onEdit={() => setEditing(item.id)} onDelete={() => setRemoving(item)} />
        ))}
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      <ConfirmDialog open={removing !== null} onClose={() => setRemoving(null)} onConfirm={() => remove(removing!)}
        title={tr("media.delete.title")} description={removing ? tr("media.delete.text", { title: removing.title }) : undefined} confirmLabel={tr("media.delete.confirm")} />
    </section>
  );
}
