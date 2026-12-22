"use client";

import { useCallback, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Bug, HelpCircle, ImagePlus, Lightbulb, MessageCircle, Send, X, type LucideIcon } from "lucide-react";
import { Illustration } from "@/components/ui/illustrations";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { genericError } from "@/lib/errors";
import { TicketAttachments } from "@/components/support/ticket-attachments";
import { MAX_ATTACHMENTS, listMyTickets, removeSupportImages, sendTicket, uploadSupportImages } from "@/services/support";
import type { SupportTicket, TicketKind, TicketStatus } from "@/types";
import { cn } from "@/utils/cn";
import { useLoad } from "@/hooks/use-load";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
import { LoadingState } from "@/components/ui/spinner";
const KINDS: { id: TicketKind; label: string; icon: LucideIcon; hint: string }[] = lazyI18n(() => ([
  { id: "idea", label: tr("admin-view.1"), icon: Lightbulb, hint: tr("support-view.1") },
  { id: "bug", label: tr("admin-view.2"), icon: Bug, hint: tr("support-view.2") },
  { id: "question", label: tr("admin-view.3"), icon: HelpCircle, hint: tr("support-view.3") },
  { id: "other", label: tr("notification-settings.22"), icon: MessageCircle, hint: tr("support-view.4") },
]));

const STATUS: Record<TicketStatus, { label: string; cls: string }> = lazyI18n(() => ({
  new: { label: tr("support-view.5"), cls: "bg-sand-100 text-ink-soft" },
  in_progress: { label: tr("admin-view.5"), cls: "bg-accent-100 text-accent-700" },
  done: { label: tr("admin-view.6"), cls: "bg-success-soft text-success" },
  declined: { label: tr("admin-view.7"), cls: "bg-sand-100 text-ink-faint" },
}));

const MIN = 10;
const MAX = 2000;

export function SupportView() {
  const { profile, session } = useWorkspace();
  const [kind, setKind] = useState<TicketKind>("idea");
  const [message, setMessage] = useState("");
  const [withInfo, setWithInfo] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[] | null>(null);
  const [listError, setListError] = useState("");
  const [files, setFiles] = useState<{ file: File; preview: string }[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const loadTickets = useCallback(async () => {
    try { setTickets(await listMyTickets()); setListError(""); }
    catch (e) { setTickets([]); setListError(e instanceof Error ? e.message : genericError()); }
  }, []);
  useLoad(loadTickets);

  if (!profile || !session) return null;
  const current = KINDS.find((k) => k.id === kind)!;
  const length = message.trim().length;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (length < MIN) return setError(tr("support-view.6", { MIN }));
    setPending(true); setError(""); setSent(false);
    let uploaded: string[] = [];
    try {
      uploaded = await uploadSupportImages(session!.user.id, files.map((f) => f.file));
      await sendTicket({
        attachments: uploaded,
        userId: session!.user.id,
        email: profile!.email || session!.user.email || "",
        displayName: profile!.display_name,
        kind,
        message,
        meta: withInfo
          ? {
              page: window.location.pathname,
              screen: `${window.innerWidth}x${window.innerHeight}`,
              theme: `${document.documentElement.dataset.theme ?? "default"}/${document.documentElement.dataset.mode ?? "light"}`,
              userAgent: navigator.userAgent,
            }
          : null,
      });
      setMessage(""); setSent(true);
      files.forEach((f) => URL.revokeObjectURL(f.preview)); setFiles([]);
      await loadTickets();
    } catch (e) {
      if (uploaded.length) await removeSupportImages(uploaded).catch(() => {});
      setError(e instanceof Error ? e.message : genericError());
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={tr("admin-overview.19")} description={tr("support-view.7")} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card padding="lg">
          <form onSubmit={submit} noValidate className="space-y-5">
            <fieldset>
              <legend className="mb-2.5 text-sm font-medium">{tr("support-view.8")}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {KINDS.map(({ id, label, icon: Icon }) => (
                  <label key={id} className="cursor-pointer">
                    <input type="radio" name="kind" value={id} checked={kind === id} onChange={() => setKind(id)} className="peer sr-only" />
                    <span className="flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center text-sm font-medium text-ink-soft ring-1 ring-sand-200 transition peer-checked:bg-accent-50 peer-checked:text-accent-700 peer-checked:ring-2 peer-checked:ring-accent-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-600 hover:ring-sand-300">
                      <Icon className="size-5" aria-hidden /> {label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="support-message" className="mb-1.5 block text-sm font-medium">{tr("support-view.9")}</label>
              <textarea id="support-message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={MAX} rows={7} placeholder={current.hint + "…"} disabled={pending} className="cal-textarea" />
              <p className={cn("mt-1 text-right text-xs", length > 0 && length < MIN ? "text-danger" : "text-ink-faint")}>{length} / {MAX}</p>
            </div>

            <div>
              <input ref={fileInput} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-label={tr("support-view.10")} onChange={(e) => {
                const picked = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
                e.target.value = "";
                if (picked.length === 0) return;
                setFiles((old) => [...old, ...picked.slice(0, Math.max(0, MAX_ATTACHMENTS - old.length)).map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
                if (files.length + picked.length > MAX_ATTACHMENTS) setError(tr("support-view.11", { MAX_ATTACHMENTS }));
              }} />
              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" variant="secondary" size="sm" onClick={() => fileInput.current?.click()} disabled={pending || files.length >= MAX_ATTACHMENTS}><ImagePlus className="size-4" aria-hidden /> {tr("support-view.12")}</Button>
                <span className="text-xs text-ink-faint">{tr("support-view.13", { MAX_ATTACHMENTS })} {files.length > 0 ? tr("support-view.14", { length: files.length }) : tr("support-view.15")}</span>
              </div>
              {files.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {files.map((f, i) => (
                    <li key={f.preview} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.preview} alt={tr("support-view.16", { v: i + 1 })} className="size-16 rounded-xl object-cover ring-1 ring-sand-200" />
                      <button type="button" aria-label={tr("support-view.17")} disabled={pending} onClick={() => { URL.revokeObjectURL(f.preview); setFiles((old) => old.filter((x) => x !== f)); }} className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-ink text-milk shadow"><X className="size-3.5" aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <label className="flex cursor-pointer items-start gap-3 text-sm text-ink-soft">
              <input type="checkbox" checked={withInfo} onChange={(e) => setWithInfo(e.target.checked)} className="mt-0.5 size-4 accent-[var(--c-accent-600)]" />
              <span>{tr("support-view.18")}</span>
            </label>

            {error && <Alert tone="error">{error}</Alert>}
            {sent && !error && <Alert tone="success">{tr("support-view.19")}</Alert>}
            <Button type="submit" loading={pending}><Send className="size-4" aria-hidden /> {tr("app-section.13")}</Button>
          </form>
        </Card>

        <aside>
          <h2 className="mb-3 font-serif text-xl font-semibold">{tr("support-view.20")}</h2>
          {tickets === null ? (
            <LoadingState />
          ) : listError ? (
            <Alert tone="error">{listError}</Alert>
          ) : tickets.length === 0 ? (
            <div className="flex flex-col items-center rounded-card border border-dashed border-sand-300 px-5 py-8 text-center text-sm leading-relaxed text-ink-faint">
              <Illustration kind="support" className="mb-2" />
              {tr("support-view.21")}
            </div>
          ) : (
            <ul className="space-y-3">
              {tickets.map((t) => {
                const kindInfo = KINDS.find((k) => k.id === t.kind)!;
                const status = STATUS[t.status];
                return (
                  <li key={t.id} className="rounded-2xl bg-paper p-4 shadow-soft ring-1 ring-sand-200">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-sm font-semibold"><kindInfo.icon className="size-4 text-accent-600" aria-hidden /> {kindInfo.label}</span>
                      <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", status.cls)}>{status.label}</span>
                    </div>
                    <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{t.message}</p>
                    <TicketAttachments paths={t.attachments} />
                    <p className="mt-2 text-xs text-ink-faint">{new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(t.created_at))}</p>
                    {t.admin_reply && (
                      <div className="mt-3 rounded-xl bg-accent-50 p-3 text-sm leading-relaxed ring-1 ring-accent-100">
                        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-accent-700">{tr("support-view.22")}</p>
                        <p className="whitespace-pre-wrap">{t.admin_reply}</p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
