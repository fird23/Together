"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { getAdminErrors, getAdminOverview } from "@/services/admin";
import type { AdminOverview, DayCount, ErrorGroup } from "@/types";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
import { LoadingState } from "@/components/ui/spinner";
const USAGE_LABELS: Record<string, string> = lazyI18n(() => ({
  habit_checkins: tr("admin-overview.1"), todos_done: tr("admin-overview.2"), moods: tr("admin-overview.3"), gratitude: tr("dashboard-view.22"), talk_threads: tr("admin-overview.4"),
  talk_replies: tr("admin-overview.5"), calendar_events: tr("notification-settings.4"), wishes: tr("admin-overview.6"), album_items: tr("admin-overview.7"),
}));
const FEATURE_LABELS: Record<string, string> = lazyI18n(() => ({
  habits: tr("feature-settings.1"), wishlist: tr("dashboard-view.13"), todos: tr("admin-overview.8"), talk: tr("dashboard-view.19"), gratitude: tr("dashboard-view.22"), weekly: tr("dashboard-view.34"), memories: tr("dashboard-view.28"), album: tr("dashboard-view.25"), stats: tr("admin-overview.9"),
}));
const PLATFORM_LABELS: Record<string, string> = lazyI18n(() => ({
  "android-app": tr("admin-overview.10"), "android-web": tr("admin-overview.11"), "android-pwa": tr("admin-overview.12"), "ios-web": tr("admin-overview.13"), "ios-pwa": tr("admin-overview.14"), desktop: tr("admin-overview.15"), "нет данных": tr("admin-overview.16"),
}));
const BUCKET_LABELS: Record<string, string> = lazyI18n(() => ({
  "album-media": tr("admin-overview.17"), "talk-media": tr("dashboard-view.19"), "couple-photos": tr("admin-overview.18"), "wishlist-media": tr("dashboard-view.13"), "support-media": tr("admin-overview.19"), avatars: tr("admin-overview.20"),
}));
const FREE_QUOTA = 1024 * 1024 * 1024; // бесплатный тариф Supabase: 1 ГБ хранилища

const mb = (b: number) => (b / 1024 / 1024).toLocaleString(currentLocale(), { maximumFractionDigits: 1 });
const when = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const dayShort = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

function Tile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card padding="sm">
      <p className="text-xs font-medium text-ink-faint">{label}</p>
      <p className="mt-1 font-serif text-2xl font-semibold sm:text-3xl">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink-faint">{hint}</p>}
    </Card>
  );
}

function Bars({ data, label }: { data: DayCount[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.users));
  return (
    <div role="img" aria-label={label}>
      <div className="flex h-28 items-end gap-1.5">
        {data.map((d) => (
          <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${dayShort(d.day)}: ${d.users}`}>
            <span className="mb-0.5 text-center text-[10px] font-semibold tabular-nums text-ink-soft">{d.users || ""}</span>
            <div className="w-full rounded-t-md bg-accent-600/80" style={{ height: `${Math.max(d.users ? 6 : 2, (d.users / max) * 82)}%`, opacity: d.users ? 1 : 0.25 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5">
        {data.map((d, i) => <span key={d.day} className="min-w-0 flex-1 text-center text-[9px] text-ink-faint">{i % 2 === 0 ? dayShort(d.day) : ""}</span>)}
      </div>
    </div>
  );
}

function Row({ left, right }: { left: React.ReactNode; right: React.ReactNode }) {
  return <li className="flex items-baseline justify-between gap-3 py-1.5 text-sm"><span className="min-w-0 text-ink-soft">{left}</span><span className="shrink-0 font-semibold tabular-nums">{right}</span></li>;
}

/** Расширенный отчёт администратора: пользователи, активность, использование, платформы, хранилище, уведомления, ошибки. Только агрегаты. */
export function AdminOverviewPanels({ onMissing }: { onMissing: () => void }) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [errors, setErrors] = useState<ErrorGroup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    void Promise.all([getAdminOverview(), getAdminErrors()]).then(([o, e]) => {
      if (!alive) return;
      setData(o); setErrors(e); setLoading(false);
      if (!o) onMissing();
    });
    return () => { alive = false; };
  }, [onMissing]);

  if (loading) return <LoadingState label={tr("admin-overview.21")} className="mb-8" />;
  if (!data) return <p className="mb-8 rounded-xl bg-sand-100 px-4 py-3 text-sm text-ink-soft">{tr("admin-overview.22")}</p>;

  const { users, couples, usage_7d: usage, push, support } = data;
  const totalBytes = Object.values(data.storage).reduce((s, b) => s + b.bytes, 0);
  const quotaShare = Math.min(100, (totalBytes / FREE_QUOTA) * 100);
  const featuresOff = Object.entries(data.features_off);

  return (
    <div className="mb-8 space-y-8">
      <section aria-labelledby="ov-main">
        <h2 id="ov-main" className="mb-3 font-serif text-xl font-semibold">{tr("admin-overview.23")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile label={tr("admin-overview.24")} value={users.total} hint={tr("admin-overview.25", { new_7d: users.new_7d, new_30d: users.new_30d })} />
          <Tile label={tr("admin-overview.26")} value={users.active_today} hint={tr("admin-overview.27", { active_7d: users.active_7d, active_30d: users.active_30d })} />
          <Tile label={tr("admin-overview.28")} value={couples.total} hint={tr("admin-overview.29", { complete: couples.complete, single: couples.single })} />
          <Tile label={tr("admin-overview.30")} value={couples.active_7d} hint={tr("admin-overview.31", { active_30d: couples.active_30d })} />
        </div>
        {users.never_seen > 0 && <p className="mt-2 text-xs text-ink-faint">{tr("admin-overview.32", { never_seen: users.never_seen })}</p>}
      </section>

      <section aria-labelledby="ov-activity" className="grid gap-4 lg:grid-cols-2">
        <Card padding="md">
          <h2 id="ov-activity" className="mb-3 text-sm font-semibold">{tr("admin-overview.33")}</h2>
          <Bars data={data.dau} label={tr("admin-overview.34")} />
        </Card>
        <Card padding="md">
          <h2 className="mb-3 text-sm font-semibold">{tr("admin-overview.35")}</h2>
          <Bars data={data.signups} label={tr("admin-overview.36")} />
        </Card>
      </section>

      <section aria-labelledby="ov-usage">
        <h2 id="ov-usage" className="mb-3 font-serif text-xl font-semibold">{tr("admin-overview.37")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Object.keys(USAGE_LABELS).map((k) => <Tile key={k} label={USAGE_LABELS[k]} value={usage[k] ?? 0} />)}
        </div>
        {featuresOff.length > 0 && (
          <p className="mt-3 text-sm text-ink-soft">
            {tr("admin-overview.38", { v: featuresOff.map(([k, n]) => `${FEATURE_LABELS[k] ?? k} (${n})`).join(", ") })}
          </p>
        )}
      </section>

      <section aria-labelledby="ov-where" className="grid gap-4 lg:grid-cols-2">
        <Card padding="md">
          <h2 id="ov-where" className="mb-1 text-sm font-semibold">{tr("admin-overview.39")}</h2>
          <ul className="divide-y divide-sand-200">
            {Object.entries(data.platforms).sort((a, b) => b[1] - a[1]).map(([k, n]) => <Row key={k} left={PLATFORM_LABELS[k] ?? k} right={n} />)}
            {Object.keys(data.platforms).length === 0 && <li className="py-2 text-sm text-ink-faint">{tr("admin-overview.40")}</li>}
          </ul>
        </Card>
        <Card padding="md">
          <h2 className="mb-1 text-sm font-semibold">{tr("admin-overview.41")}</h2>
          <ul className="divide-y divide-sand-200">
            {data.builds.map((b) => <Row key={b.build} left={<code className="text-xs">{b.build}</code>} right={b.users} />)}
            {data.builds.length === 0 && <li className="py-2 text-sm text-ink-faint">{tr("admin-overview.40")}</li>}
          </ul>
          <p className="mt-2 text-xs text-ink-faint">{tr("admin-overview.42")}</p>
        </Card>
      </section>

      <section aria-labelledby="ov-storage" className="grid gap-4 lg:grid-cols-2">
        <Card padding="md">
          <h2 id="ov-storage" className="mb-1 text-sm font-semibold">{tr("admin-overview.43")}</h2>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={Math.round(quotaShare)} aria-valuemin={0} aria-valuemax={100} aria-label={tr("admin-overview.44")}>
            <div className={`h-full rounded-full ${quotaShare > 80 ? "bg-danger" : "bg-accent-600"}`} style={{ width: `${quotaShare}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-ink-soft">{tr("admin-overview.45", { v: mb(totalBytes) })}{quotaShare > 80 ? tr("admin-overview.46") : "."}</p>
          <ul className="mt-2 divide-y divide-sand-200">
            {Object.entries(data.storage).sort((a, b) => b[1].bytes - a[1].bytes).map(([bucket, v]) => <Row key={bucket} left={tr("admin-overview.47", { v: BUCKET_LABELS[bucket] ?? bucket, files: v.files })} right={tr("admin-overview.48", { v: mb(v.bytes) })} />)}
          </ul>
        </Card>
        <Card padding="md">
          <h2 className="mb-1 text-sm font-semibold">{tr("admin-overview.49")}</h2>
          <ul className="divide-y divide-sand-200">
            <Row left={tr("admin-overview.50")} right={push.android_devices} />
            <Row left={tr("admin-overview.51")} right={push.web_users} />
            <Row left={tr("admin-overview.52")} right={push.prefs_users} />
            <Row left={tr("admin-overview.53")} right={`${push.inbox_total} / ${push.inbox_unread}`} />
            <Row left={tr("admin-overview.54")} right={`${data.album.photos} / ${data.album.videos}`} />
          </ul>
        </Card>
      </section>

      <section aria-labelledby="ov-support" className="grid gap-4 lg:grid-cols-2">
        <Card padding="md">
          <h2 id="ov-support" className="mb-1 text-sm font-semibold">{tr("admin-overview.19")}</h2>
          <ul className="divide-y divide-sand-200">
            <Row left={tr("admin-overview.55")} right={support.open} />
            <Row left={tr("admin-overview.56")} right={support.avg_reply_hours === null ? tr("admin-overview.57") : tr("admin-overview.58", { avg_reply_hours: support.avg_reply_hours })} />
            <Row left={tr("admin-overview.59")} right={support.oldest_open_days === null ? tr("admin-overview.60") : tr("admin-overview.61", { oldest_open_days: support.oldest_open_days })} />
          </ul>
        </Card>
        <Card padding="md">
          <h2 className="mb-1 text-sm font-semibold">{tr("admin-overview.62")}</h2>
          <ul className="divide-y divide-sand-200">
            <Row left={tr("admin-overview.63")} right={data.errors.last_24h} />
            <Row left={tr("admin-overview.64")} right={data.errors.last_7d} />
          </ul>
        </Card>
      </section>

      <section aria-labelledby="ov-errors">
        <h2 id="ov-errors" className="mb-3 font-serif text-xl font-semibold">{tr("admin-overview.65")}</h2>
        {errors.length === 0 ? (
          <p className="text-sm text-ink-faint">{tr("admin-overview.66")}</p>
        ) : (
          <ul className="space-y-2">
            {errors.map((e) => (
              <li key={e.message} className="rounded-xl bg-paper p-3 ring-1 ring-sand-200">
                <details>
                  <summary className="cursor-pointer text-sm font-medium [overflow-wrap:anywhere]">{e.message}</summary>
                  <p className="mt-1.5 text-xs text-ink-soft">{tr("admin-overview.67", { n: e.n, users: e.users, v: when(e.last_at) })}{e.path ? tr("admin-overview.68", { path: e.path }) : ""}{e.build ? tr("admin-overview.69", { build: e.build }) : ""}</p>
                  {e.stack && <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-sand-100 p-2 text-[11px] leading-snug">{e.stack}</pre>}
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
