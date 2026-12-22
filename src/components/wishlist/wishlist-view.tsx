"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Check, ChevronDown, ChevronsDownUp, ChevronsUpDown, ExternalLink, Gift, ImagePlus, Link2, Loader2, Lock, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Illustration } from "@/components/ui/illustrations";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { deleteWish, listMarkedIds, listPartnerMarkedIds, listWishes, saveWish, setWishMark } from "@/services/wishlist";
import { compressImage } from "@/lib/image";
import { getShareWishlistMarks } from "@/services/privacy";
import { removeTalkImages, talkImageUrls, uploadTalkImage } from "@/services/talk-media";
import { useRealtime } from "@/hooks/use-realtime";
import { ViewableImage } from "@/components/ui/viewable-image";
import { useLoad } from "@/hooks/use-load";
import { hostOf, normalizeLink } from "@/utils/link";

import { tr } from "@/lib/i18n/tr";
import { useOpenOnHash } from "@/hooks/use-open-on-hash";
import { lastDbFailure } from "@/lib/errors";
type Wish = {
  id: string; owner_id: string; title: string; details: string | null;
  link: string | null; media_path: string | null; created_at: string;
};
type Attachment = { blob: Blob; preview: string };

/** Форма желания: используется и для добавления, и для редактирования. */
function WishForm({ initial, submitLabel, busy, onSubmit, onCancel, autoFocus }: {
  autoFocus?: boolean;
  initial?: Wish;
  submitLabel: string;
  busy: boolean;
  onSubmit: (v: { title: string; details: string; link: string; photo: Attachment | null; removePhoto: boolean }) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [details, setDetails] = useState(initial?.details ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [photo, setPhoto] = useState<Attachment | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [existingUrl, setExistingUrl] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    if (initial?.media_path) void talkImageUrls([initial.media_path]).then((m) => { if (alive) setExistingUrl(m[initial.media_path!] ?? null); });
    return () => { alive = false; };
  }, [initial?.media_path]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.preview); }, [photo]);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError("");
    try {
      const blob = await compressImage(file, { maxSide: 1200, maxBytes: 400 * 1024 });
      setPhoto({ blob, preview: URL.createObjectURL(blob) });
      setRemovePhoto(false);
    } catch (err) { setPhotoError(err instanceof Error ? err.message : tr("wishlist-view.1")); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await onSubmit({ title, details, link, photo, removePhoto });
    if (ok && !initial) { setTitle(""); setDetails(""); setLink(""); setPhoto(null); setRemovePhoto(false); }
  }

  const shownPhoto = photo?.preview ?? (!removePhoto ? existingUrl : null);

  return (
    <form className="wishlist-form" onSubmit={submit}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder={tr("wishlist-view.2")} aria-label={tr("wishlist-view.3")} required autoFocus={autoFocus} />
      <input value={details} onChange={(e) => setDetails(e.target.value)} maxLength={240} placeholder={tr("goal-detail.23")} aria-label={tr("wishlist-view.4")} />
      <input value={link} onChange={(e) => setLink(e.target.value)} maxLength={500} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder={tr("goal-form.15")} aria-label={tr("wishlist-view.5")} />
      {shownPhoto && (
        <div className="talk-attach">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shownPhoto} alt={tr("wishlist-view.6")} />
          <button type="button" aria-label={tr("support-view.17")} onClick={() => { setPhoto(null); setRemovePhoto(true); }}><X size={14} /></button>
        </div>
      )}
      <div className="wishlist-form-actions">
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={pick} />
        <button type="button" className="talk-attach-btn" onClick={() => fileInput.current?.click()}><ImagePlus size={15} />{shownPhoto ? tr("wishlist-view.7") : tr("talk-view.39")}</button>
        <span className="flex-1" />
        {onCancel && <button type="button" className="wishlist-cancel" onClick={onCancel}>{tr("avatar-picker.8")}</button>}
        <button type="submit" className="wishlist-submit" disabled={!title.trim() || busy}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : initial ? <Check size={15} /> : <Plus size={15} />}{busy ? tr("habit-progress-modal.10") : submitLabel}
        </button>
      </div>
      {photoError && <p role="alert" className="text-sm text-danger">{photoError}</p>}
    </form>
  );
}

export function WishlistView({ page = false }: { page?: boolean }) {
  const { couple, profile, partner } = useWorkspace();
  const [items, setItems] = useState<Wish[]>([]);
  /** Мои личные отметки на желаниях партнёра. Сами отметки лежат в wishlist_private_marks, партнёр их не видит. */
  const [marks, setMarks] = useState<Set<string>>(new Set());
  /** Отметки партнёра на моих желаниях: приходят только если партнёр разрешил их показывать. */
  const [partnerMarks, setPartnerMarks] = useState<Set<string>>(new Set());
  /** Разрешил ли я партнёру видеть мои отметки (настройки → Приватность). */
  const [shareMine, setShareMine] = useState(false);
  const [tab, setTab] = useState<"mine" | "partner">("mine");
  const [saving, setSaving] = useState(false);
  /** Форма «Добавить желание» спрятана за кнопкой и открывается по нажатию */
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Wish | null>(null);
  const [error, setError] = useState("");
  const [urls, setUrls] = useState<Record<string, string>>({});
  /** Какие желания свёрнуты. Запоминается на этом устройстве. */
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    try { return new Set<string>(JSON.parse(window.localStorage.getItem("together:wish-collapsed") ?? "[]")); } catch { return new Set<string>(); }
  });
  const saveCollapsed = (next: Set<string>) => {
    setCollapsed(next);
    try { window.localStorage.setItem("together:wish-collapsed", JSON.stringify([...next])); } catch { /* ignore */ }
  };
  const toggleItem = (id: string) => { const next = new Set(collapsed); if (!next.delete(id)) next.add(id); saveCollapsed(next); };

  const load = useCallback(async () => {
    if (!couple || !profile) return;
    const wishes = await listWishes(couple.id);
    if (!wishes) { setError(lastDbFailure(tr("wishlist-view.8"))); return; }
    setItems(wishes as Wish[]);
    // Остальные данные не зависят друг от друга, поэтому грузим их одновременно.
    // Отметки партнёра и настройка приватности необязательны: без миграции 021 список всё равно работает.
    const [mine, theirsMarked, share] = await Promise.all([
      listMarkedIds(profile.id),
      partner ? listPartnerMarkedIds(partner.id) : Promise.resolve<string[]>([]),
      getShareWishlistMarks(profile.id).catch(() => false),
    ]);
    if (!mine) { setError(lastDbFailure(tr("wishlist-view.9"))); return; }
    setMarks(new Set(mine));
    setPartnerMarks(new Set(theirsMarked));
    setShareMine(share);
  }, [couple, profile, partner]);

  useLoad(load);
  // /wishlist#new (быстрые действия) сразу открывает форму
  useOpenOnHash("#new", useCallback(() => { setTab("mine"); setAdding(true); }, []));
  useRealtime("wishlist_items", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });

  // Временные ссылки на фото (бакет закрытый).
  useEffect(() => {
    const missing = items.map((i) => i.media_path).filter((p): p is string => Boolean(p) && !urls[p as string]);
    if (missing.length === 0) return;
    let alive = true;
    void talkImageUrls(missing).then((m) => { if (alive) setUrls((old) => ({ ...old, ...m })); });
    return () => { alive = false; };
  }, [items, urls]);

  const mine = items.filter((x) => x.owner_id === profile?.id);
  const theirs = items.filter((x) => x.owner_id === partner?.id);
  const visible = tab === "mine" ? mine : theirs;
  const markedCount = theirs.filter((x) => marks.has(x.id)).length;
  const hasMore = (x: Wish) => Boolean(x.details || x.link || x.media_path);
  const foldable = visible.filter(hasMore);
  const allCollapsed = foldable.length > 0 && foldable.every((x) => collapsed.has(x.id));
  const toggleAll = () => {
    const next = new Set(collapsed);
    for (const x of foldable) { if (allCollapsed) next.delete(x.id); else next.add(x.id); }
    saveCollapsed(next);
  };

  /** Общая часть добавления и правки: проверяет ссылку, грузит фото, пишет в базу. */
  async function save(
    values: { title: string; details: string; link: string; photo: Attachment | null; removePhoto: boolean },
    existing?: Wish,
  ): Promise<boolean> {
    if (!couple || !profile || !values.title.trim()) return false;
    let link: string | null;
    try { link = normalizeLink(values.link); }
    catch { setError(tr("wishlist-view.10")); return false; }

    setSaving(true); setError("");
    let uploaded: string | null = null;
    try {
      let mediaPath = existing?.media_path ?? null;
      if (values.photo) { uploaded = await uploadTalkImage(couple.id, values.photo.blob); mediaPath = uploaded; }
      else if (values.removePhoto) mediaPath = null;

      const fields = { title: values.title.trim(), details: values.details.trim() || null, link, media_path: mediaPath };
      await saveWish(couple.id, profile.id, existing?.id ?? null, fields);

      if (existing?.media_path && existing.media_path !== mediaPath) await removeTalkImages([existing.media_path]).catch(() => {});
      setEditing(null);
      await load();
      return true;
    } catch (e) {
      if (uploaded) await removeTalkImages([uploaded]).catch(() => {});
      setError(e instanceof Error && e.message.includes(tr("talk-view.28")) ? e.message : existing ? tr("wishlist-view.11") : tr("wishlist-view.12"));
      return false;
    } finally { setSaving(false); }
  }

  async function toggle(item: Wish) {
    if (!profile) return;
    setBusy(item.id); setError("");
    const marked = marks.has(item.id);
    const done = await setWishMark(item.id, profile.id, !marked);
    if (!done) setError(tr("wishlist-view.13"));
    else setMarks((old) => { const next = new Set(old); if (marked) next.delete(item.id); else next.add(item.id); return next; });
    setBusy(null);
  }

  async function remove(item: Wish) {
    setBusy(item.id);
    const removed = await deleteWish(item.id);
    if (!removed) setError(tr("wishlist-view.15"));
    else {
      if (item.media_path) await removeTalkImages([item.media_path]).catch(() => {});
      await load();
    }
    setBusy(null);
  }

  return (
    <section className={page ? "dashboard-card wishlist-card mx-auto max-w-3xl" : "dashboard-card wishlist-card"}>
      <div className="wishlist-heading">
        <div className="flex items-center gap-3">
          <span className="dashboard-icon icon-peach"><Gift size={19} /></span>
          <div>
            <h2 className="font-serif text-xl font-semibold">{tr("wishlist-view.16")}</h2>
            <p className="text-sm text-ink-soft">{tr("wishlist-view.17")}</p>
          </div>
        </div>
        <span className="wishlist-count"><Sparkles size={13} />{tr("wishlist-view.18", { v: mine.length + theirs.length })}</span>
      </div>

      <div className="wishlist-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "mine"} className={tab === "mine" ? "active" : ""} onClick={() => setTab("mine")}>{tr("wishlist-view.19")} <span>{mine.length}</span></button>
        <button role="tab" aria-selected={tab === "partner"} className={tab === "partner" ? "active" : ""} onClick={() => setTab("partner")}>{tr("wishlist-view.20")} <span>{theirs.length}</span></button>
      </div>

      {tab === "partner" && (
        <p className="wishlist-privacy" role="note">
          <Lock size={14} />
          <span>
            {shareMine
              ? <><strong>{tr("wishlist-view.22")}</strong> {tr("wishlist-view.21")}</>
              : <><strong>{tr("wishlist-view.24")}</strong> {tr("wishlist-view.23")}</>}
            {theirs.length > 0 && <em> {tr("wishlist-view.25", { markedCount, length: theirs.length })}</em>}
          </span>
        </p>
      )}

      {tab === "mine" && (adding
        ? <WishForm autoFocus submitLabel={tr("album-preview.4")} busy={saving && editing === null} onSubmit={async (v) => { const ok = await save(v); if (ok) setAdding(false); return ok; }} onCancel={() => setAdding(false)} />
        : <button type="button" className="wishlist-add-btn" onClick={() => setAdding(true)}><span aria-hidden><Plus size={18} /></span>{tr("wishlist.add")}</button>)}

      {foldable.length > 1 && (
        <div className="wishlist-fold-all">
          <button type="button" onClick={toggleAll}>{allCollapsed ? <ChevronsUpDown size={14} /> : <ChevronsDownUp size={14} />}{allCollapsed ? tr("wishlist-view.26") : tr("wishlist-view.27")}</button>
        </div>
      )}

      <div className="wishlist-list">
        {visible.length === 0 ? (
          <div className="wishlist-empty">
            <Illustration kind="wishlist" />
            <p>{tab === "mine" ? tr("wishlist-view.28") : tr("wishlist-view.29")}</p>
          </div>
        ) : visible.map((item) => {
          if (tab === "mine" && editing === item.id) {
            return (
              <article className="wishlist-item is-editing" key={item.id}>
                <WishForm initial={item} submitLabel={tr("calendar-event-modal.26")} busy={saving} onSubmit={(v) => save(v, item)} onCancel={() => setEditing(null)} />
              </article>
            );
          }
          const marked = tab === "partner" && marks.has(item.id);
          const photoUrl = item.media_path ? urls[item.media_path] : undefined;
          const foldableItem = hasMore(item);
          const isCollapsed = foldableItem && collapsed.has(item.id);
          const summary = [item.details && tr("wishlist-view.30"), item.link && tr("wishlist-view.31"), item.media_path && tr("talk-view.28")].filter(Boolean).join(" · ");
          return (
            <article className={`wishlist-item ${marked ? "is-completed" : ""}`} key={item.id}>
              {tab === "partner" ? (
                <button type="button" className={`wishlist-check ${marked ? "checked" : ""}`} onClick={() => void toggle(item)} disabled={busy === item.id}
                  aria-pressed={marked} aria-label={marked ? tr("wishlist-view.32") : tr("wishlist-view.33")}>
                  {busy === item.id ? <Loader2 size={15} className="animate-spin" /> : marked ? <Check size={15} /> : null}
                </button>
              ) : (
                <span className="wishlist-bullet" aria-hidden="true"><Gift size={14} /></span>
              )}
              <div className="wishlist-item-copy">
                <strong>{item.title}</strong>
                {isCollapsed && <small className="wishlist-summary">{summary}</small>}
                {!isCollapsed && item.details && <small>{item.details}</small>}
                {!isCollapsed && item.link && (
                  <a className="wishlist-link" href={item.link} target="_blank" rel="noopener noreferrer nofollow">
                    <Link2 size={12} /><span>{hostOf(item.link)}</span><ExternalLink size={11} />
                  </a>
                )}
                {!isCollapsed && photoUrl && (
                  <ViewableImage className="wishlist-photo" src={photoUrl} alt={tr("wishlist-view.34", { title: item.title })} />
                )}
                {!isCollapsed && marked && <em><Lock size={10} /> {shareMine ? tr("wishlist-view.35") : tr("wishlist-view.36")}</em>}
                {!isCollapsed && tab === "mine" && partnerMarks.has(item.id) && <em><Check size={10} /> {partner?.display_name ?? tr("couple-hero.7")} {tr("wishlist-view.37")}</em>}
              </div>
              {foldableItem && (
                <button type="button" className="wishlist-toggle" onClick={() => toggleItem(item.id)} aria-expanded={!isCollapsed} aria-label={isCollapsed ? tr("dashboard-section.6", { title: item.title }) : tr("dashboard-section.7", { title: item.title })}>
                  <ChevronDown size={16} />
                </button>
              )}
              {tab === "mine" && (
                <div className="wishlist-actions">
                  <button type="button" onClick={() => setEditing(item.id)} disabled={busy === item.id} aria-label={tr("calendar-selected-panel.12", { title: item.title })}><Pencil size={15} /></button>
                  <button type="button" className="wishlist-delete" onClick={() => setRemoving(item)} disabled={busy === item.id} aria-label={tr("calendar-selected-panel.13", { title: item.title })}><Trash2 size={15} /></button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      <ConfirmDialog open={removing !== null} onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await remove(removing); }}
        title={tr("media.delete.title")} description={removing ? tr("media.delete.text", { title: removing.title }) : undefined} confirmLabel={tr("media.delete.confirm")} />
    </section>
  );
}
