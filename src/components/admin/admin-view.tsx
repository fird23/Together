"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bug, HelpCircle, Lightbulb, MessageCircle, Send, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Alert } from "@/components/ui/alert";
import { TicketAttachments } from "@/components/support/ticket-attachments";
import { AdminOverviewPanels } from "@/components/admin/admin-overview";
import { AdminUsers } from "@/components/admin/admin-users";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { genericError } from "@/lib/errors";
import { getAdminStats, isAdmin, listAllTickets, listAudit, updateTicket } from "@/services/admin";
import type { AdminStats, AdminTicket, AuditEntry, TicketKind, TicketStatus } from "@/types";
import { cn } from "@/utils/cn";
import { useLoad } from "@/hooks/use-load";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
import { LoadingState } from "@/components/ui/spinner";
const KINDS: Record<TicketKind, { label: string; icon: LucideIcon }> = lazyI18n(() => ({
  idea: { label: tr("admin-view.1"), icon: Lightbulb },
  bug: { label: tr("admin-view.2"), icon: Bug },
  question: { label: tr("admin-view.3"), icon: HelpCircle },
  other: { label: tr("notification-settings.22"), icon: MessageCircle },
}));

const STATUS: Record<TicketStatus, { label: string; cls: string }> = lazyI18n(() => ({
  new: { label: tr("admin-view.4"), cls: "bg-sand-100 text-ink-soft" },
  in_progress: { label: tr("admin-view.5"), cls: "bg-accent-100 text-accent-700" },
  done: { label: tr("admin-view.6"), cls: "bg-success-soft text-success" },
  declined: { label: tr("admin-view.7"), cls: "bg-sand-100 text-ink-faint" },
}));

const FILTERS: { id: TicketStatus | "all"; label: string }[] = lazyI18n(() => ([
  { id: "new", label: tr("admin-view.8") },
  { id: "in_progress", label: tr("admin-view.5") },
  { id: "done", label: tr("admin-view.9") },
  { id: "declined", label: tr("admin-view.10") },
  { id: "all", label: tr("calendar-toolbar.7") },
]));

const fmt = (iso: string) =>
  new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export function AdminView() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    void isAdmin().then((ok) => {
      if (!alive) return;
      setAllowed(ok);
      if (!ok) router.replace("/dashboard");
    });
    return () => { alive = false; };
  }, [router]);

  if (allowed !== true) return <LoadingState label={tr("admin-view.11")} />;
  return <AdminContent />;
}

function AdminContent() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  /** Пока нет миграции 035, показываем прежнюю короткую сводку. */
  const [overviewMissing, setOverviewMissing] = useState(false);
  const [statsError, setStatsError] = useState("");
  const [filter, setFilter] = useState<TicketStatus | "all">("new");
  const [tickets, setTickets] = useState<AdminTicket[] | null>(null);
  const [ticketsError, setTicketsError] = useState("");
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const loadStats = useCallback(async () => {
    try { setStats(await getAdminStats()); setStatsError(""); }
    catch (e) { setStatsError(e instanceof Error ? e.message : genericError()); }
  }, []);
  const loadTickets = useCallback(async () => {
    try { setTickets(await listAllTickets(filter)); setTicketsError(""); }
    catch (e) { setTickets([]); setTicketsError(e instanceof Error ? e.message : genericError()); }
  }, [filter]);
  const loadAudit = useCallback(async () => {
    try { setAudit(await listAudit()); } catch { setAudit([]); }
  }, []);

  useLoad(loadStats);
  useLoad(loadAudit);
  useLoad(loadTickets);

  const refreshAll = () => { void loadStats(); void loadTickets(); void loadAudit(); };

  const cards: { label: string; value: number | string; hint?: string }[] = stats
    ? [
        { label: tr("admin-overview.24"), value: stats.users, hint: tr("admin-view.12", { new_users_7d: stats.new_users_7d }) },
        { label: tr("admin-overview.28"), value: stats.couples, hint: tr("admin-view.13", { couples_complete: stats.couples_complete }) },
        { label: tr("admin-view.14"), value: stats.active_7d },
        { label: tr("admin-view.15"), value: stats.active_30d },
        { label: tr("admin-view.16"), value: stats.android_devices, hint: tr("admin-view.17") },
        { label: tr("admin-view.18"), value: stats.web_push_users, hint: tr("admin-view.19") },
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={tr("admin-view.20")} description={tr("admin-view.21")} />

      <AdminOverviewPanels onMissing={() => setOverviewMissing(true)} />

      <AdminUsers />

      {overviewMissing && <section aria-labelledby="admin-stats" className="mb-8">
        <h2 id="admin-stats" className="mb-3 font-serif text-xl font-semibold">{tr("admin-overview.23")}</h2>
        {statsError ? (
          <Alert tone="error">{statsError}</Alert>
        ) : !stats ? (
          <LoadingState />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {cards.map((c) => (
              <Card key={c.label} padding="sm">
                <p className="text-xs font-medium text-ink-faint">{c.label}</p>
                <p className="mt-1 font-serif text-3xl font-semibold">{c.value}</p>
                {c.hint && <p className="mt-1 text-xs text-ink-faint">{c.hint}</p>}
              </Card>
            ))}
          </div>
        )}
        {stats && (
          <p className="mt-3 text-sm text-ink-soft">
            {tr("admin-view.22", { v: stats.tickets.new ?? 0, v2: stats.tickets.in_progress ?? 0, v3: stats.tickets.done ?? 0, v4: stats.tickets.declined ?? 0 })}
          </p>
        )}
        <p className="mt-1 text-xs text-ink-faint">{tr("admin-view.23")}</p>
      </section>}

      <section aria-labelledby="admin-tickets" className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="admin-tickets" className="font-serif text-xl font-semibold">{tr("admin-view.24")}</h2>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={tr("admin-view.25")}>
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => { setTickets(null); setFilter(f.id); }}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                  filter === f.id ? "bg-accent-600 text-on-accent" : "bg-sand-100 text-ink-soft hover:bg-sand-200",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {tickets === null ? (
          <LoadingState />
        ) : ticketsError ? (
          <Alert tone="error">{ticketsError}</Alert>
        ) : tickets.length === 0 ? (
          <div className="rounded-card border border-dashed border-sand-300 px-5 py-8 text-center text-sm text-ink-faint">{tr("admin-view.26")}</div>
        ) : (
          <ul className="space-y-3">
            {tickets.map((t) => <TicketItem key={t.id} ticket={t} onChanged={refreshAll} />)}
          </ul>
        )}
      </section>

      <section aria-labelledby="admin-audit">
        <h2 id="admin-audit" className="mb-3 font-serif text-xl font-semibold">{tr("admin-view.27")}</h2>
        {audit.length === 0 ? (
          <p className="text-sm text-ink-faint">{tr("admin-view.28")}</p>
        ) : (
          <Card padding="sm">
            <ul className="divide-y divide-sand-200 text-sm">
              {audit.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-ink-soft">
                    {a.action === "ticket_update" ? tr("admin-view.29") : a.action}
                    {a.details && typeof a.details.status_to === "string" && ` → ${STATUS[a.details.status_to as TicketStatus]?.label ?? a.details.status_to}`}
                    {a.details?.reply_changed === true && tr("admin-view.30")}
                  </span>
                  <span className="text-xs text-ink-faint">{fmt(a.created_at)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>
    </div>
  );
}

function TicketItem({ ticket: t, onChanged }: { ticket: AdminTicket; onChanged: () => void }) {
  const [reply, setReply] = useState(t.admin_reply ?? "");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [showMeta, setShowMeta] = useState(false);
  const kind = KINDS[t.kind];
  const status = STATUS[t.status];
  const trimmed = reply.trim();
  const replyChanged = trimmed.length > 0 && trimmed !== (t.admin_reply ?? "");

  async function run(key: string, patch: { status?: TicketStatus; admin_reply?: string | null }) {
    setPending(key); setError("");
    try { await updateTicket(t.id, patch); onChanged(); }
    catch (e) { setError(e instanceof Error ? e.message : genericError()); }
    finally { setPending(null); }
  }

  return (
    <li className="rounded-2xl bg-paper p-4 shadow-soft ring-1 ring-sand-200">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <kind.icon className="size-4 text-accent-600" aria-hidden /> {kind.label}
        </span>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", status.cls)}>{status.label}</span>
      </div>
      <p className="text-xs text-ink-faint">
        {t.display_name ?? "—"} · {t.email ?? "—"} · {fmt(t.created_at)}
      </p>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{t.message}</p>
      <TicketAttachments paths={t.attachments} />

      {t.meta && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowMeta((v) => !v)} className="text-xs font-medium text-accent-700 hover:underline">
            {showMeta ? tr("admin-view.31") : tr("admin-view.32")}
          </button>
          {showMeta && (
            <dl className="mt-1.5 space-y-0.5 text-xs text-ink-soft">
              {Object.entries(t.meta).map(([k, v]) => (
                <div key={k} className="flex gap-2"><dt className="font-medium">{k}:</dt><dd className="min-w-0 break-words">{String(v)}</dd></div>
              ))}
            </dl>
          )}
        </div>
      )}

      <div className="mt-3">
        <label htmlFor={`reply-${t.id}`} className="mb-1 block text-xs font-medium text-ink-faint">{tr("admin-view.33")}</label>
        <textarea
          id={`reply-${t.id}`}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          maxLength={4000}
          rows={3}
          disabled={pending !== null}
          placeholder={tr("admin-view.34")}
          className="cal-textarea"
        />
      </div>

      {error && <Alert tone="error" className="mt-2">{error}</Alert>}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!replyChanged}
          loading={pending === "reply"}
          onClick={() => void run("reply", { admin_reply: trimmed, ...(t.status === "new" ? { status: "in_progress" as const } : {}) })}
        >
          <Send className="size-4" aria-hidden /> {tr("admin-view.35")}
        </Button>
        {t.status !== "in_progress" && <Button size="sm" variant="secondary" loading={pending === "in_progress"} onClick={() => void run("in_progress", { status: "in_progress" })}>{tr("admin-view.36")}</Button>}
        {t.status !== "done" && <Button size="sm" variant="secondary" loading={pending === "done"} onClick={() => void run("done", { status: "done" })}>{tr("admin-view.6")}</Button>}
        {t.status !== "declined" && <Button size="sm" variant="ghost" loading={pending === "declined"} onClick={() => void run("declined", { status: "declined" })}>{tr("about-app.20")}</Button>}
      </div>
    </li>
  );
}
