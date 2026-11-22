"use client";

import type { TalkReply, TalkThread } from "@/types";

const key = (coupleId: string, userId: string) => `together-talk-read:${coupleId}:${userId}`;

function activityOf(thread: TalkThread, replies: TalkReply[]) {
  const latest = replies
    .filter((reply) => reply.thread_id === thread.id)
    .reduce((value, reply) => reply.created_at > value ? reply.created_at : value, thread.created_at);
  return latest;
}

export function readTalkActivity(coupleId: string, userId: string): Record<string, string> {
  try {
    const value = JSON.parse(localStorage.getItem(key(coupleId, userId)) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, string> : {};
  } catch {
    return {};
  }
}

export function markTalkAsViewed(coupleId: string, userId: string, threads: TalkThread[], replies: TalkReply[]) {
  const seen = readTalkActivity(coupleId, userId);
  for (const thread of threads) seen[thread.id] = activityOf(thread, replies);
  try { localStorage.setItem(key(coupleId, userId), JSON.stringify(seen)); } catch { /* storage may be unavailable */ }
}

export function threadNeedsReply(thread: TalkThread, replies: TalkReply[], userId: string, seen: Record<string, string>) {
  const threadReplies = replies.filter((reply) => reply.thread_id === thread.id);
  const last = threadReplies.reduce<TalkReply | null>((value, reply) => !value || reply.created_at > value.created_at ? reply : value, null);
  const lastAuthor = last?.author_id ?? thread.author_id;
  const activity = last?.created_at ?? thread.created_at;
  return lastAuthor !== userId && activity > (seen[thread.id] ?? "");
}
