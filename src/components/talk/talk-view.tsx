"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AddTrigger } from "@/components/ui/add-trigger";
import { useOpenOnHash } from "@/hooks/use-open-on-hash";
import type { ChangeEvent, FormEvent } from "react";
import { CheckCircle2, CloudRain, HelpCircle, ImagePlus, Lightbulb, MessageCircle, Pencil, RotateCcw, Send, Trash2, X, type LucideIcon, ChevronDown, Image as ImageIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Illustration } from "@/components/ui/illustrations";
import { FeatureOff } from "@/components/ui/feature-off";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useRealtime } from "@/hooks/use-realtime";
import { genericError } from "@/lib/errors";
import { deleteThread, listTalk, reply, setResolved, startThread } from "@/services/talk";
import { compressImage } from "@/lib/image";
import { editReply, editThread } from "@/services/talk";
import { removeTalkImages, talkImageUrls, uploadTalkImage } from "@/services/talk-media";
import { featureOn } from "@/utils/features";
import { ViewableImage } from "@/components/ui/viewable-image";
import { cn } from "@/utils/cn";
import type { TalkKind, TalkReply, TalkThread } from "@/types";
import { useLoad } from "@/hooks/use-load";
import { PlainImage } from "@/components/ui/plain-image";
import { markTalkAsViewed } from "@/lib/talk-read";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
import { LoadingState } from "@/components/ui/spinner";
import { useConfirm } from "@/hooks/use-confirm";
const KINDS: { id: TalkKind; label: string; icon: LucideIcon; hint: string; quick: string[] }[] = lazyI18n(() => ([
  { id: "complain", label: tr("talk-preview.1"), icon: CloudRain, hint: tr("talk-view.1"), quick: [tr("talk-view.2"), tr("talk-view.3"), tr("talk-view.4")] },
  { id: "say", label: tr("talk-preview.2"), icon: MessageCircle, hint: tr("talk-view.5"), quick: [tr("talk-view.6"), tr("talk-view.7"), tr("talk-view.8")] },
  { id: "ask", label: tr("talk-preview.3"), icon: HelpCircle, hint: tr("talk-view.9"), quick: [tr("talk-view.10"), tr("hero-photo-settings.1"), tr("talk-view.11")] },
  { id: "suggest", label: tr("talk-preview.4"), icon: Lightbulb, hint: tr("talk-view.12"), quick: [tr("talk-view.13"), tr("talk-view.14"), tr("talk-view.15")] },
]));

type Attachment = { blob: Blob; preview: string };
// Маркер «только фото» хранится в базе, поэтому не переводится
const PHOTO_TEXT = "📷 Фото";
const when = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(".", "");

export function TalkView() {
  const { couple, profile, partner } = useWorkspace();
  const { confirm, confirmDialog } = useConfirm();
  const [data, setData] = useState<{ threads: TalkThread[]; replies: TalkReply[] } | null>(null);
  const markedInitialView = useRef(false);
  const [kind, setKind] = useState<TalkKind>("say");
  const [body, setBody] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [showResolved, setShowResolved] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Форма «что хочется сказать» свёрнута в одну строку и раскрывается по нажатию */
  const [composing, setComposing] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ kind: "thread" | "reply"; id: string } | null>(null);
  const [editText, setEditText] = useState("");
  /** Раскрытые разговоры: по умолчанию все свёрнуты и видно только первое сообщение. */
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleThread = (id: string) => setExpanded((prev) => { const next = new Set(prev); if (!next.delete(id)) next.add(id); return next; });

  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [replyMedia, setReplyMedia] = useState<Record<string, Attachment>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const pickFor = useRef("new");
  const fileInput = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // /talk#new (кнопка «+» в нижней панели) открывает форму, а при открытии курсор встаёт в поле
  useOpenOnHash("#new", useCallback(() => setComposing(true), []));
  useEffect(() => {
    if (!composing) return;
    const id = requestAnimationFrame(() => bodyRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [composing]);

  const load = useCallback(async () => {
    if (!couple) return;
    try { setData(await listTalk(couple.id)); setError(""); }
    catch (e) { setData((prev) => prev ?? { threads: [], replies: [] }); setError(e instanceof Error ? e.message : genericError()); }
  }, [couple]);
  useLoad(load);
  // Сам факт открытия раздела означает, что текущие сообщения просмотрены.
  useEffect(() => {
    if (!data || !couple || !profile || markedInitialView.current) return;
    markTalkAsViewed(couple.id, profile.id, data.threads, data.replies);
    markedInitialView.current = true;
  }, [data, couple, profile]);
  // Ссылки на фото из закрытого хранилища (обновляем, когда появляются новые снимки)
  useEffect(() => {
    if (!data) return;
    const paths = [...data.threads.map((t) => t.media_path), ...data.replies.map((r) => r.media_path)].filter((p): p is string => Boolean(p) && !urls[p as string]);
    if (paths.length === 0) return;
    let cancelled = false;
    void talkImageUrls(paths).then((map) => { if (!cancelled) setUrls((old) => ({ ...old, ...map })); }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  useRealtime("talk_threads", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });
  useRealtime("talk_replies", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });

  if (!couple || !profile) return null;
  if (!featureOn(couple, "talk")) return <FeatureOff kind="talk" title={tr("dashboard-view.19")} />;

  const partnerName = partner?.display_name ?? tr("couple-hero.7");
  const nameOf = (id: string) => (id === profile.id ? tr("memories-card.7") : partnerName);
  const current = KINDS.find((k) => k.id === kind)!;
  const threads = data?.threads ?? [];
  const open = threads.filter((t) => !t.resolved);
  const resolved = threads.filter((t) => t.resolved);
  const repliesOf = (id: string) => (data?.replies ?? []).filter((r) => r.thread_id === id);

  async function run(task: () => Promise<void>) {
    setError("");
    try { await task(); await load(); } catch (e) { setError(e instanceof Error ? e.message : genericError()); }
  }

  const choose = (target: string) => { pickFor.current = target; fileInput.current?.click(); };

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      const blob = await compressImage(file, { maxSide: 1200, maxBytes: 400 * 1024 });
      const item = { blob, preview: URL.createObjectURL(blob) };
      if (pickFor.current === "new") setAttachment((old) => { if (old) URL.revokeObjectURL(old.preview); return item; });
      else setReplyMedia((m) => ({ ...m, [pickFor.current]: item }));
    } catch (e) { setError(e instanceof Error ? e.message : genericError()); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if ((!body.trim() && !attachment) || !couple || !profile) return;
    setBusy(true);
    await run(async () => {
      const path = attachment ? await uploadTalkImage(couple.id, attachment.blob) : null;
      try { await startThread(couple.id, profile.id, kind, body.trim() || PHOTO_TEXT, path); }
      catch (e) { if (path) await removeTalkImages([path]); throw e; }
      setBody(""); setAttachment(null); setComposing(false);
    });
    setBusy(false);
  }

  const send = (threadId: string, text: string) => {
    const media = replyMedia[threadId];
    if ((!text.trim() && !media) || !couple || !profile) return;
    setDrafts((d) => ({ ...d, [threadId]: "" }));
    setReplyMedia((m) => { const next = { ...m }; delete next[threadId]; return next; });
    void run(async () => {
      const path = media ? await uploadTalkImage(couple.id, media.blob) : null;
      try { await reply(couple.id, threadId, profile.id, text.trim() || PHOTO_TEXT, path); }
      catch (e) { if (path) await removeTalkImages([path]); throw e; }
    });
  };

  const startEdit = (kind: "thread" | "reply", id: string, text: string) => { setEditing({ kind, id }); setEditText(text === PHOTO_TEXT ? "" : text); };
  const saveEdit = (hasMedia: boolean) => {
    if (!editing) return;
    const text = editText.trim() || (hasMedia ? PHOTO_TEXT : "");
    if (!text) return;
    void run(async () => { await (editing.kind === "thread" ? editThread(editing.id, text) : editReply(editing.id, text)); setEditing(null); });
  };
  const editor = (hasMedia: boolean) => (
    <div className="talk-edit">
      <textarea value={editText} onChange={(e) => setEditText(e.target.value)} maxLength={1000} rows={3} autoFocus aria-label={tr("talk-view.17")} className="hb-input talk-edit-input"
        onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); saveEdit(hasMedia); } }} />
      <div className="talk-edit-actions">
        <button type="button" className="hx-cancel" onClick={() => setEditing(null)}>{tr("avatar-picker.8")}</button>
        <button type="button" className="hb-submit" onClick={() => saveEdit(hasMedia)} disabled={!editText.trim() && !hasMedia}>{tr("calendar-event-modal.26")}</button>
      </div>
    </div>
  );

  const photo = (path: string | null | undefined) =>
    path && urls[path] ? <ViewableImage src={urls[path]} alt={tr("talk-view.18")} className="talk-img-link" imgClassName="talk-img" /> : null;

  const repliesWord = (n: number) => {
    const last = n % 10, tens = n % 100;
    return `${n} ${last === 1 && tens !== 11 ? tr("talk-view.19") : last >= 2 && last <= 4 && (tens < 12 || tens > 14) ? tr("talk-view.20") : tr("talk-view.21")}`;
  };

  const renderThread = (t: TalkThread) => {
    const kindInfo = KINDS.find((k) => k.id === t.kind)!;
    const replies = repliesOf(t.id);
    const mine = t.author_id === profile.id;
    const waiting = !t.resolved && replies.length === 0;
    const isOpen = expanded.has(t.id);
    const photoOnly = Boolean(t.media_path) && t.body === PHOTO_TEXT;
    const statusNode = t.resolved ? <span className="text-success">{tr("talk-view.22")}</span> : waiting ? <span className={mine ? "text-ink-faint" : "text-accent-700"}>{mine ? tr("talk-view.23", { partnerName }) : tr("talk-preview.10")}</span> : <span className="text-ink-faint">{tr("talk-view.24")}</span>;
    return (
      <li key={t.id} className={cn("rounded-card bg-paper p-4 shadow-soft ring-1 sm:p-5", waiting && !mine ? "ring-2 ring-accent-600" : "ring-sand-200")}>
        <button type="button" onClick={() => toggleThread(t.id)} aria-expanded={isOpen} aria-label={isOpen ? tr("talk-view.25") : tr("talk-view.26")} className="talk-thread-head block w-full rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-600">
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent-50 px-3 py-1 text-sm font-semibold text-accent-700"><kindInfo.icon className="size-4" aria-hidden />{kindInfo.label}</span>
            <span className="inline-flex items-center gap-1.5 text-xs text-ink-faint">{nameOf(t.author_id)} · {when(t.created_at)}{t.edited_at ? tr("talk-view.27") : ""}<ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} aria-hidden /></span>
          </span>
          {!isOpen && <span className="mt-3 line-clamp-2 block leading-relaxed [overflow-wrap:anywhere]">{photoOnly ? tr("talk-view.16") : t.body}</span>}
        </button>
        {!isOpen && (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs font-semibold">
            {statusNode}
            {replies.length > 0 && <span className="font-normal text-ink-faint">· {repliesWord(replies.length)}</span>}
            {t.media_path && !photoOnly && <span className="inline-flex items-center gap-1 font-normal text-ink-faint">· <ImageIcon className="size-3.5" aria-hidden /> {tr("talk-view.28")}</span>}
          </p>
        )}
        {isOpen && (
          <div>
        {editing?.kind === "thread" && editing.id === t.id ? editor(Boolean(t.media_path)) : !photoOnly && <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{t.body}</p>}
        {photo(t.media_path)}
        <p className="mt-2 text-xs font-semibold">{statusNode}</p>

        {replies.length > 0 && (
          <ul className="mt-3 space-y-2 border-l-2 border-sand-200 pl-3">
            {replies.map((r) => (
              <li key={r.id} className={cn("max-w-[92%] rounded-2xl px-3.5 py-2 text-sm", r.author_id === profile.id ? "ml-auto bg-accent-100 text-ink" : "bg-sand-100 text-ink")}>
                {editing?.kind === "reply" && editing.id === r.id ? editor(Boolean(r.media_path)) : !(r.media_path && r.body === PHOTO_TEXT) && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{r.body}</p>}
                {photo(r.media_path)}
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-faint">
                  <span>{nameOf(r.author_id)} · {when(r.created_at)}{r.edited_at ? tr("talk-view.27") : ""}</span>
                  {r.author_id === profile.id && !(editing?.kind === "reply" && editing.id === r.id) && (
                    <button type="button" onClick={() => startEdit("reply", r.id, r.body)} aria-label={tr("talk-view.29")} title={tr("calendar-context-menu.10")} className="talk-edit-btn"><Pencil size={12} aria-hidden /></button>
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}

        {!t.resolved && (
          <div className="mt-3">
            {!mine && (
              <div className="mb-2 flex flex-wrap gap-2">
                {kindInfo.quick.map((q) => <button type="button" key={q} onClick={() => send(t.id, q)} className="rounded-full bg-sand-100 px-3 py-1.5 text-xs font-medium text-ink-soft hover:bg-accent-100 hover:text-accent-700">{q}</button>)}
              </div>
            )}
            {replyMedia[t.id] && (
              <div className="talk-attach"><PlainImage src={replyMedia[t.id].preview} alt={tr("talk-view.30")} /><button type="button" aria-label={tr("support-view.17")} onClick={() => { URL.revokeObjectURL(replyMedia[t.id].preview); setReplyMedia((m) => { const next = { ...m }; delete next[t.id]; return next; }); }}><X size={14} /></button></div>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => choose(t.id)} aria-label={tr("support-view.10")} className="talk-attach-btn icon"><ImagePlus size={17} aria-hidden="true" /></button>
              <input value={drafts[t.id] ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [t.id]: e.target.value }))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); send(t.id, drafts[t.id] ?? ""); } }} maxLength={1000} placeholder={tr("talk-view.31")} aria-label={tr("support-view.22")} className="hb-input flex-1" />
              <button type="button" onClick={() => send(t.id, drafts[t.id] ?? "")} disabled={!(drafts[t.id] ?? "").trim() && !replyMedia[t.id]} aria-label={tr("talk-view.32")} className="grid size-[42px] shrink-0 place-items-center rounded-xl bg-accent-600 text-on-accent disabled:opacity-50"><Send className="size-4" aria-hidden /></button>
            </div>
          </div>
        )}

        {mine && (
          <div className="mt-3 flex flex-wrap gap-4 border-t border-sand-100 pt-3 text-sm">
            <button type="button" onClick={() => startEdit("thread", t.id, t.body)} className="inline-flex items-center gap-1.5 font-medium text-ink-soft hover:text-ink"><Pencil className="size-4" aria-hidden />{tr("calendar-context-menu.10")}</button>
            <button type="button" onClick={() => void run(() => setResolved(t.id, !t.resolved))} className="inline-flex items-center gap-1.5 font-medium text-ink-soft hover:text-ink">
              {t.resolved ? <><RotateCcw className="size-4" aria-hidden />{tr("talk-view.33")}</> : <><CheckCircle2 className="size-4" aria-hidden />{tr("talk-view.34")}</>}
            </button>
            <button type="button" onClick={async () => { if (await confirm({ title: tr("talk-view.35") })) void run(() => deleteThread(t.id, [t.media_path, ...repliesOf(t.id).map((r) => r.media_path)].filter((p): p is string => Boolean(p)))); }} className="inline-flex items-center gap-1.5 font-medium text-ink-soft hover:text-danger"><Trash2 className="size-4" aria-hidden />{tr("avatar-picker.4")}</button>
          </div>
        )}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-3xl">
      <input ref={fileInput} type="file" accept="image/*" className="sr-only" onChange={(e) => void onPick(e)} tabIndex={-1} aria-hidden="true" />
      <PageHeader title={tr("dashboard-view.19")} description={tr("talk-view.36")} />

      {!composing && <AddTrigger label={tr("talk-preview.8")} hint={current.hint} onClick={() => setComposing(true)} />}
      {composing && (
      <form onSubmit={submit} className="todo-add-panel mb-8 rounded-card bg-paper p-4 shadow-soft ring-1 ring-sand-200 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-serif text-lg font-semibold tracking-tight">{tr("talk-view.37")}</p>
          <button type="button" onClick={() => setComposing(false)} className="grid size-9 place-items-center rounded-full text-ink-faint hover:bg-sand-100 hover:text-ink" aria-label={tr("todo.new.close")} title={tr("todo.new.close")}><X className="size-5" aria-hidden /></button>
        </div>
        <fieldset>
          <legend className="sr-only">{tr("talk-view.37")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {KINDS.map(({ id, label, icon: Icon }) => (
              <label key={id} className="cursor-pointer">
                <input type="radio" name="talk-kind" checked={kind === id} onChange={() => setKind(id)} className="peer sr-only" />
                <span className="flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-sm font-medium text-ink-soft ring-1 ring-sand-200 transition peer-checked:bg-accent-50 peer-checked:text-accent-700 peer-checked:ring-2 peer-checked:ring-accent-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-600"><Icon className="size-4" aria-hidden />{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <textarea ref={bodyRef} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={3} placeholder={current.hint} aria-label={tr("talk-view.38")} className="cal-textarea mt-3" />
        {attachment && (
          <div className="talk-attach"><PlainImage src={attachment.preview} alt={tr("talk-view.30")} /><button type="button" aria-label={tr("support-view.17")} onClick={() => { URL.revokeObjectURL(attachment.preview); setAttachment(null); }}><X size={14} /></button></div>
        )}
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => choose("new")} className="talk-attach-btn"><ImagePlus size={16} aria-hidden="true" /> {tr("talk-view.39")}</button>
            <p className="text-xs text-ink-faint">{body.trim().length} / 1000</p>
          </div>
          <button disabled={(!body.trim() && !attachment) || busy} className="hb-submit mt-0! w-auto! px-6"><Send className="mr-1.5 inline size-4" aria-hidden />{tr("app-section.13")}</button>
        </div>
      </form>
      )}

      {error && <p role="alert" className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      {data === null ? <LoadingState /> : open.length === 0 && resolved.length === 0 ? (
        <div className="flex flex-col items-center rounded-card border border-dashed border-sand-300 px-5 py-10 text-center text-sm leading-relaxed text-ink-faint">
          <Illustration kind="talk" />
          <p className="mt-2 max-w-sm">{tr("talk-view.40")}</p>
        </div>
      ) : (
        <>
          <ul className="space-y-4">{open.map(renderThread)}</ul>
          {resolved.length > 0 && (
            <div className="mt-6">
              <button type="button" onClick={() => setShowResolved((v) => !v)} className="text-sm font-medium text-ink-soft underline underline-offset-4 hover:text-ink">{showResolved ? tr("talk-view.41") : tr("talk-view.42", { length: resolved.length })}</button>
              {showResolved && <ul className="mt-4 space-y-4 opacity-80">{resolved.map(renderThread)}</ul>}
            </div>
          )}
        </>
      )}
      {confirmDialog}
    </div>
  );
}
