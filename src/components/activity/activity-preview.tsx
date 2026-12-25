"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { PenTool } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useLoad } from "@/hooks/use-load";
import { listBoards, type BoardRow } from "@/services/boards";
import { formatDateRu } from "@/utils/days";
import { tr } from "@/lib/i18n/tr";

/** Блок «Активность» на главной: последние холсты и кнопка открыть. */
export function ActivityPreview() {
  const { couple } = useWorkspace();
  const [boards, setBoards] = useState<BoardRow[] | null>(null);
  const load = useCallback(async () => { if (couple) setBoards((await listBoards(couple.id)) ?? []); }, [couple]);
  useLoad(load);
  const recent = (boards ?? []).slice(0, 2);
  return (
    <div className="activity-preview">
      {boards !== null && recent.length === 0 && <p className="text-sm text-ink-soft">{tr("dash.activity.empty")}</p>}
      {recent.length > 0 && (
        <ul className="activity-list">
          {recent.map((b) => (
            <li key={b.id}>
              <Link href={`/activity#board-${b.id}`} className="activity-row" aria-label={tr("activity.board.openOne", { title: b.title })}>
                <span className="activity-row-icon"><PenTool size={18} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <strong>{b.title}</strong>
                  <small>{tr("activity.board.updated", { date: formatDateRu(b.updated_at.slice(0, 10)) })}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="activity-actions">
        <Link href={recent[0] ? `/activity#board-${recent[0].id}` : "/activity"} className="wishlist-submit"><PenTool size={16} aria-hidden />{recent[0] ? tr("dash.activity.open") : tr("dash.activity.new")}</Link>
        <Link href="/activity" className="wishlist-cancel">{tr("dash.activity.all")}</Link>
      </div>
    </div>
  );
}
