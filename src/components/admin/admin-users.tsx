"use client";

import { useEffect, useState } from "react";
import { Search, Smartphone, Users } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { LoadingState } from "@/components/ui/spinner";
import { genericError } from "@/lib/errors";
import { getAdminUser, listAdminUsers } from "@/services/admin";
import type { AdminUserDetail, AdminUserRow } from "@/types";
import { cn } from "@/utils/cn";
import { currentLocale, tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";

const dateTime = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const dateOnly = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));

/** «3 ч назад», «вчера»: так сразу видно, давно ли человек заходил. */
function ago(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(currentLocale(), { numeric: "auto" });
  if (minutes < 60) return rtf.format(-Math.max(minutes, 0), "minute");
  if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), "hour");
  if (minutes < 60 * 24 * 60) return rtf.format(-Math.round(minutes / (60 * 24)), "day");
  return rtf.format(-Math.round(minutes / (60 * 24 * 30)), "month");
}

const FEATURE_TITLES: Record<string, string> = lazyI18n(() => ({
  habits: tr("dashboard-view.10"), wishlist: tr("dashboard-view.13"), todos: tr("dashboard-view.16"), talk: tr("dashboard-view.19"),
  gratitude: tr("dashboard-view.22"), album: tr("dashboard-view.25"), memories: tr("dashboard-view.28"), savings: tr("dashboard-view.31"), weekly: tr("dashboard-view.34"),
}));
const KIND_TITLES: Record<string, string> = lazyI18n(() => ({ idea: tr("admin-view.1"), bug: tr("admin-view.2"), question: tr("admin-view.3"), other: tr("notification-settings.22") }));
const STATUS_TITLES: Record<string, string> = lazyI18n(() => ({ new: tr("admin-view.4"), in_progress: tr("admin-view.5"), done: tr("admin-view.6"), declined: tr("admin-view.7") }));

function Chip({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "warn" | "danger" }) {
  const tones = { neutral: "bg-sand-100 text-ink-soft", good: "bg-success-soft text-success", warn: "bg-accent-100 text-accent-700", danger: "bg-danger-soft text-danger-700" };
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

function Fact({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <div className={cn("min-w-0", wide && "col-span-2")}><dt className="text-xs text-ink-faint">{label}</dt><dd className="mt-0.5 break-words text-sm font-medium">{children}</dd></div>;
}

/** Раздел «Пользователи» в админке: поиск, список и профиль человека. */
export function AdminUsers() {
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [result, setResult] = useState<{ query: string; users: AdminUserRow[]; total: number; error: string } | null>(null);
  const [more, setMore] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setApplied(query), 300);
    return () => window.clearTimeout(id);
  }, [query]);

  useEffect(() => {
    let alive = true;
    listAdminUsers(applied, 0)
      .then((r) => { if (alive) setResult({ query: applied, users: r.users, total: r.total, error: "" }); })
      .catch((e) => { if (alive) setResult({ query: applied, users: [], total: 0, error: e instanceof Error ? e.message : genericError() }); });
    return () => { alive = false; };
  }, [applied]);

  const loading = result === null || result.query !== applied;
  const users = result?.users ?? [];

  async function loadMore() {
    if (!result) return;
    setMore(true);
    try {
      const next = await listAdminUsers(applied, users.length);
      setResult({ ...result, users: [...users, ...next.users], total: next.total });
    } catch (e) {
      setResult({ ...result, error: e instanceof Error ? e.message : genericError() });
    } finally { setMore(false); }
  }

  return (
    <section aria-labelledby="admin-users" className="mb-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="admin-users" className="flex items-center gap-2 font-serif text-xl font-semibold"><Users className="size-5 text-accent-600" aria-hidden />{tr("adminu.title")}</h2>
          <p className="text-sm text-ink-soft">{tr("adminu.desc")}</p>
        </div>
        <label className="relative block w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("adminu.search")} aria-label={tr("adminu.search")} className="h-11 w-full rounded-xl border border-sand-300 bg-paper pl-9 pr-3 text-sm" />
        </label>
      </div>

      {result?.error && <Alert tone="error" className="mb-3">{result.error}</Alert>}
      {loading && <LoadingState />}
      {!loading && result && (
        <>
          <p className="mb-2 text-xs text-ink-faint">{tr("adminu.total", { n: result.total })}</p>
          {users.length === 0 ? (
            !result.error && <p className="rounded-2xl bg-sand-100/60 p-4 text-sm text-ink-soft">{tr("adminu.empty")}</p>
          ) : (
            <ul className="divide-y divide-sand-100 overflow-hidden rounded-2xl border border-sand-200 bg-paper">
              {users.map((u) => (
                <li key={u.id}>
                  <button type="button" onClick={() => setOpenId(u.id)} aria-label={tr("adminu.open", { name: u.display_name })} className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-sand-100/60 focus-visible:bg-sand-100/60">
                    <Avatar name={u.display_name || "?"} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{u.display_name}</span>
                      <span className="block truncate text-xs text-ink-faint">{u.email ?? "—"}</span>
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        {u.delete_requested_at && <Chip tone="danger">{tr("adminu.deleting")}</Chip>}
                        {u.couple_id === null ? <Chip>{tr("adminu.noCouple")}</Chip> : u.couple_members >= 2 ? <Chip tone="good">{tr("adminu.inCouple")}</Chip> : <Chip tone="warn">{tr("adminu.waiting")}</Chip>}
                        {u.tickets > 0 && <Chip>{tr("adminu.tickets", { n: u.tickets })}</Chip>}
                        {u.last_platform && <Chip>{u.last_platform}</Chip>}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-xs text-ink-soft">{u.last_seen_at ? tr("adminu.seen", { when: ago(u.last_seen_at) }) : tr("adminu.never")}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {users.length < result.total && <div className="mt-3 flex justify-center"><Button variant="secondary" size="sm" onClick={() => void loadMore()} loading={more}>{tr("adminu.more")}</Button></div>}
        </>
      )}

      <AdminUserDialog id={openId} onClose={() => setOpenId(null)} onOpen={setOpenId} />
    </section>
  );
}

function AdminUserDialog({ id, onClose, onOpen }: { id: string | null; onClose: () => void; onOpen: (id: string) => void }) {
  const [state, setState] = useState<{ id: string; data: AdminUserDetail | null; error: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    getAdminUser(id)
      .then((data) => { if (alive) setState({ id, data, error: "" }); })
      .catch(() => { if (alive) setState({ id, data: null, error: tr("adminu.loadFailed") }); });
    return () => { alive = false; };
  }, [id]);

  const ready = state !== null && state.id === id ? state : null;
  const profile = ready?.data?.profile;
  return (
    <Modal open={id !== null} onClose={onClose} title={profile?.display_name ?? tr("adminu.profile")} description={tr("adminu.logged")} size="lg">
      {!ready && <LoadingState className="mt-4" />}
      {ready?.error && <Alert tone="error" className="mt-4">{ready.error}</Alert>}
      {ready?.data && profile && (
        <div className="mt-4 space-y-5">
          <section aria-label={tr("adminu.profile")}>
            <dl className="grid grid-cols-2 gap-3">
              <Fact wide label={tr("adminu.email")}>{profile.email ?? "—"} <Chip tone={profile.email_confirmed_at ? "good" : "warn"}>{profile.email_confirmed_at ? tr("adminu.confirmed") : tr("adminu.notConfirmed")}</Chip></Fact>
              <Fact label={tr("adminu.registered")}>{dateTime(profile.created_at)}</Fact>
              <Fact wide label={tr("adminu.lastSeen")}>{profile.last_seen_at ? `${dateTime(profile.last_seen_at)} (${ago(profile.last_seen_at)})` : tr("adminu.never")}</Fact>
              <Fact label={tr("adminu.lastSignIn")}>{profile.last_sign_in_at ? dateTime(profile.last_sign_in_at) : tr("adminu.unknown")}</Fact>
              <Fact label={tr("adminu.platform")}>{profile.last_platform ?? tr("adminu.unknown")}</Fact>
              <Fact label={tr("adminu.build")}>{profile.last_build ?? tr("adminu.unknown")}</Fact>
              {profile.delete_requested_at && <Fact label={tr("adminu.deleteAt")}><Chip tone="danger">{dateTime(profile.delete_requested_at)}</Chip></Fact>}
            </dl>
          </section>

          <section aria-label={tr("adminu.couple")} className="rounded-2xl bg-sand-100/60 p-3.5">
            <h3 className="mb-2 text-sm font-semibold">{tr("adminu.couple")}</h3>
            {ready.data.couple === null ? (
              <p className="text-sm text-ink-soft">{tr("adminu.noCouple")}</p>
            ) : (
              <>
                <p className="text-sm text-ink-soft">{tr("adminu.started", { date: dateOnly(ready.data.couple.start_date) })} · {tr("adminu.coupleCreated", { date: dateOnly(ready.data.couple.created_at) })}</p>
                <p className="mb-1 mt-3 text-xs text-ink-faint">{tr("adminu.members")}</p>
                <ul className="space-y-1.5">
                  {ready.data.couple.members.map((m) => (
                    <li key={m.id}>
                      <button type="button" disabled={m.id === profile.id} onClick={() => onOpen(m.id)} className={cn("flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm", m.id === profile.id ? "bg-paper font-semibold" : "hover:bg-paper")}>
                        <Avatar name={m.display_name || "?"} size="sm" />
                        <span className="min-w-0 flex-1"><span className="block truncate">{m.display_name}</span><span className="block truncate text-xs text-ink-faint">{m.email ?? "—"}</span></span>
                        <span className="shrink-0 text-xs text-ink-soft">{m.last_seen_at ? ago(m.last_seen_at) : tr("adminu.never")}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mb-1 mt-3 text-xs text-ink-faint">{tr("adminu.features")}</p>
                <p className="flex flex-wrap gap-1.5 text-sm">
                  {Object.entries(ready.data.couple.features ?? {}).filter(([, on]) => on === false).map(([key]) => <Chip key={key} tone="warn">{FEATURE_TITLES[key] ?? key}</Chip>)}
                  {!Object.values(ready.data.couple.features ?? {}).some((on) => on === false) && <span className="text-ink-soft">{tr("adminu.allFeatures")}</span>}
                </p>
              </>
            )}
          </section>

          <div className="grid gap-5 sm:grid-cols-2">
            <section aria-label={tr("adminu.devices")}>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><Smartphone className="size-4 text-ink-faint" aria-hidden />{tr("adminu.devices")}</h3>
              {ready.data.devices.android + ready.data.devices.web === 0 ? (
                <p className="text-sm text-ink-soft">{tr("adminu.noDevices")}</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {ready.data.devices.android > 0 && <li>{tr("adminu.android", { n: ready.data.devices.android })}</li>}
                  {ready.data.devices.web > 0 && <li>{tr("adminu.web", { n: ready.data.devices.web })}</li>}
                </ul>
              )}
            </section>
            <section aria-label={tr("adminu.ticketsTitle")}>
              <h3 className="mb-2 text-sm font-semibold">{tr("adminu.ticketsTitle")}</h3>
              {ready.data.tickets.length === 0 ? (
                <p className="text-sm text-ink-soft">{tr("adminu.noTickets")}</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {ready.data.tickets.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-x-2"><span>{KIND_TITLES[t.kind] ?? t.kind}</span><Chip>{STATUS_TITLES[t.status] ?? t.status}</Chip><span className="text-xs text-ink-faint">{dateOnly(t.created_at)}</span></li>)}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </Modal>
  );
}
