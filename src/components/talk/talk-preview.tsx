"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, PenLine } from "lucide-react";
import { Illustration } from "@/components/ui/illustrations";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useRealtime } from "@/hooks/use-realtime";
import { genericError } from "@/lib/errors";
import { listTalk } from "@/services/talk";
import { cn } from "@/utils/cn";
import type { TalkKind, TalkReply, TalkThread } from "@/types";
import { useLoad } from "@/hooks/use-load";
import { readTalkActivity, threadNeedsReply } from "@/lib/talk-read";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const KIND_LABEL: Record<TalkKind, string> = lazyI18n(() => ({ complain: tr("talk-preview.1"), say: tr("talk-preview.2"), ask: tr("talk-preview.3"), suggest: tr("talk-preview.4") }));
const LIMIT = 3;

/** Главная: последние открытые обращения и те, что ждут вашего ответа. */
export function TalkPreview() {
  const { couple, profile, partner } = useWorkspace();
  const [data, setData] = useState<{ threads: TalkThread[]; replies: TalkReply[] } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!couple) return;
    try { setData(await listTalk(couple.id)); setError(""); }
    catch (e) { setData((prev) => prev ?? { threads: [], replies: [] }); setError(e instanceof Error ? e.message : genericError()); }
  }, [couple]);
  useLoad(load);
  useRealtime("talk_threads", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });
  useRealtime("talk_replies", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });

  if (!couple || !profile) return null;
  const partnerName = partner?.display_name ?? tr("couple-hero.7");
  const open = (data?.threads ?? []).filter((t) => !t.resolved);
  // В «Ждут ответа» попадают только новые входящие сообщения, которые ещё не открывали.
  const seen = typeof window === "undefined" ? {} : readTalkActivity(couple.id, profile.id);
  const waiting = open.filter((t) => threadNeedsReply(t, data?.replies ?? [], profile.id, seen));
  const shown = [...waiting, ...open.filter((t) => !waiting.includes(t))].slice(0, LIMIT);

  return (
    <section className="dashboard-card dash-preview">
      <div className="dash-preview-head">
        <p>{waiting.length > 0 ? <strong className="text-accent-700">{tr("talk-preview.5", { length: waiting.length })}</strong> : open.length > 0 ? tr("talk-preview.6") + open.length : tr("talk-preview.7")}</p>
        <Link href="/talk#new" className="dash-write"><PenLine size={14} /> {tr("talk-preview.8")}</Link>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {data === null ? (
        <p className="mt-3 text-sm text-ink-soft">{tr("hero-photo-settings.18")}</p>
      ) : shown.length === 0 ? (
        <div className="dash-preview-empty"><Illustration kind="talk" className="h-20 w-28" /><p>{tr("talk-preview.9")}</p></div>
      ) : (
        <ul className="dash-talk-list">
          {shown.map((t) => {
            const mine = t.author_id === profile.id;
            const needsMe = waiting.includes(t);
            return (
              <li key={t.id}>
                <Link href="/talk" className={cn(needsMe && "needs-me")}>
                  <span className="dash-talk-kind">{KIND_LABEL[t.kind]}<em>{mine ? tr("memories-card.7") : partnerName}</em></span>
                  <span className="dash-talk-body">{t.body}</span>
                  <span className="dash-talk-state">{needsMe ? tr("talk-preview.10") : tr("talk-preview.11")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Link href="/talk" className="calendar-open-link">{tr("talk-preview.12")} <ArrowUpRight size={14} /></Link>
    </section>
  );
}
