"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Gamepad2, PenTool, Plus, Trash2 } from "lucide-react";
import { BoardEditor } from "@/components/activity/board-editor";
import { PageHeader } from "@/components/layout/page-header";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { FeatureOff } from "@/components/ui/feature-off";
import { LoadingState } from "@/components/ui/spinner";
import { useConfirm } from "@/hooks/use-confirm";
import { useLoad } from "@/hooks/use-load";
import { useRealtime } from "@/hooks/use-realtime";
import { lastDbFailure } from "@/lib/errors";
import { createBoard, deleteBoard, listBoards, type BoardRow } from "@/services/boards";
import { formatDateRu } from "@/utils/days";
import { featureOn } from "@/utils/features";
import { tr } from "@/lib/i18n/tr";

const BOARD_HASH = /^#board-([0-9a-f-]{36})$/i;
const GAMES = [1, 2, 3, 4];

/** Страница «Активность»: общий холст (список, создание, открытие) и четыре места под будущие игры. */
export function ActivityPage() {
  const { couple, profile, partner } = useWorkspace();
  const [boards, setBoards] = useState<BoardRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pushed = useRef(false);
  const { confirm, confirmDialog } = useConfirm();

  const load = useCallback(async () => {
    if (!couple) return;
    const rows = await listBoards(couple.id);
    if (!rows) { setError(lastDbFailure(tr("activity.board.error.load"))); setBoards([]); return; }
    setBoards(rows);
  }, [couple]);
  useLoad(load);
  useRealtime("boards", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });

  // Какой холст открыт, хранится в адресе (#board-…): работает кнопка «назад» и ссылка на холст
  const syncFromHash = useCallback(() => setOpenId(BOARD_HASH.exec(window.location.hash)?.[1] ?? null), []);
  useEffect(() => {
    const first = requestAnimationFrame(syncFromHash);
    window.addEventListener("hashchange", syncFromHash);
    return () => { cancelAnimationFrame(first); window.removeEventListener("hashchange", syncFromHash); };
  }, [syncFromHash]);

  const open = (id: string) => { pushed.current = true; window.location.hash = `board-${id}`; };
  const close = () => {
    if (pushed.current) { pushed.current = false; window.history.back(); return; }
    window.history.replaceState(null, "", window.location.pathname);
    setOpenId(null);
  };

  async function create(title: string) {
    if (!couple || !profile || busy) return;
    setBusy(true); setError("");
    try { const id = await createBoard(couple.id, profile.id, title); await load(); open(id); }
    catch { setError(tr("activity.board.error.create")); }
    finally { setBusy(false); }
  }
  const newTitle = () => (boards && boards.length > 0 ? tr("activity.board.untitled", { n: boards.length + 1 }) : tr("activity.board.firstTitle"));

  async function remove(board: BoardRow) {
    if (!(await confirm({ title: tr("activity.board.deleteTitle", { title: board.title }), description: tr("activity.board.deleteText") }))) return;
    if (await deleteBoard(board.id)) await load();
    else setError(tr("activity.board.error.delete"));
  }

  if (!couple || !profile) return null;
  if (!featureOn(couple, "activity")) return <FeatureOff kind="wishlist" title={tr("activity.title")} />;
  if (boards === null) return <LoadingState />;

  const current = openId ? boards.find((b) => b.id === openId) : undefined;
  const nameOf = (id: string) => (id === profile.id ? tr("menu.you") : partner?.display_name ?? tr("couple-hero.7"));
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={tr("activity.title")} description={tr("activity.subtitle")} />

      <section className="dashboard-card activity-board">
        <div className="flex items-start gap-3">
          <span className="dashboard-icon icon-peach"><PenTool size={19} /></span>
          <div>
            <h2 className="font-serif text-xl font-semibold">{tr("activity.board.title")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{tr("activity.board.text")}</p>
          </div>
        </div>
        <div className="activity-actions">
          <button type="button" className="wishlist-submit" disabled={busy} onClick={() => (boards[0] ? open(boards[0].id) : void create(newTitle()))}><PenTool size={16} />{tr("activity.board.open")}</button>
          <button type="button" className="wishlist-cancel" disabled={busy} onClick={() => void create(newTitle())}><Plus size={16} />{tr("activity.board.new")}</button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}

        <h3 className="activity-subtitle">{tr("activity.board.list")}</h3>
        {boards.length === 0 ? <p className="text-sm text-ink-soft">{tr("activity.board.empty")}</p> : (
          <ul className="activity-list">
            {boards.map((b) => (
              <li key={b.id}>
                <button type="button" className="activity-row" onClick={() => open(b.id)} aria-label={tr("activity.board.openOne", { title: b.title })}>
                  <span className="activity-row-icon"><PenTool size={18} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <strong>{b.title}</strong>
                    <small>{tr("activity.board.updated", { date: formatDateRu(b.updated_at.slice(0, 10)) })} · {tr("activity.board.by", { name: nameOf(b.created_by) })}</small>
                  </span>
                </button>
                <button type="button" className="activity-delete" onClick={() => void remove(b)} aria-label={tr("activity.board.delete", { title: b.title })} title={tr("activity.board.delete", { title: b.title })}><Trash2 size={17} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-5" aria-labelledby="activity-games">
        <h2 id="activity-games" className="mb-3 flex items-center gap-2 font-serif text-xl font-semibold"><Gamepad2 size={20} aria-hidden />{tr("activity.games.title")}</h2>
        <div className="activity-games">
          {GAMES.map((n) => (
            <div key={n} className="activity-game">
              <strong>{tr("activity.game.n", { n })}</strong>
              <small>{tr("activity.game.soon")}</small>
            </div>
          ))}
        </div>
      </section>

      {current && <BoardEditor key={current.id} board={current} coupleId={couple.id} userId={profile.id} onClose={close}
        onRenamed={(title) => setBoards((list) => (list ?? []).map((b) => (b.id === current.id ? { ...b, title } : b)))} />}
      {confirmDialog}
    </div>
  );
}
