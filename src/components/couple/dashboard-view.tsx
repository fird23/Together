"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays, Check, Eye, Heart, RotateCcw, SlidersHorizontal,
} from "lucide-react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { CoupleHero } from "@/components/couple/couple-hero";
import { CalendarPreview } from "@/components/couple/calendar-preview";
import { HabitsView } from "@/components/habits/habits-view";
import { MoodSelector } from "@/components/mood/mood-selector";
import { InviteManager } from "@/components/couple/invite-manager";
import { PartnersPair } from "@/components/couple/partners-pair";
import { VennBackdrop } from "@/components/couple/venn-backdrop";
import { DashboardSkeleton } from "@/components/couple/dashboard-skeleton";
import { DashboardSection } from "@/components/couple/dashboard-section";
import { useDashboardLayout } from "@/hooks/use-dashboard-layout";
import { moveBlock, reorderBlock, resetLayout, toggleCollapsed, toggleHidden, type BlockId } from "@/lib/layout-store";
import { NotificationBanner } from "@/components/notifications/notification-banner";
import { WelcomeTour } from "@/components/couple/welcome-tour";
import { WhatsNew } from "@/components/couple/whats-new";
import { AndroidAppBanner } from "@/components/native/android-app-card";
import { ThanksNotice } from "@/components/couple/thanks-notice";
import { featureOn, type FeatureKey } from "@/utils/features";
import { daysTogether, formatDateRu, pluralRu } from "@/utils/days";


import { tr } from "@/lib/i18n/tr";

/**
 * Блоки ниже первого экрана подгружаются отдельно, поэтому главная открывается быстрее:
 * сначала приходит то, что видно сразу (карточка пары, календарь, настроение, привычки).
 */
const BlockLoading = () => <Skeleton className="h-36 w-full rounded-2xl" />;
const lazy = <T extends React.ComponentType>(load: () => Promise<T>) => dynamic(load, { ssr: false, loading: BlockLoading });
const WishlistPreview = lazy(() => import("@/components/wishlist/wishlist-preview").then((m) => m.WishlistPreview));
const SavingsPreview = lazy(() => import("@/components/savings/savings-preview").then((m) => m.SavingsPreview));
const TodosPreview = lazy(() => import("@/components/todos/todos-preview").then((m) => m.TodosPreview));
const TalkPreview = lazy(() => import("@/components/talk/talk-preview").then((m) => m.TalkPreview));
const ActivityPreview = lazy(() => import("@/components/activity/activity-preview").then((m) => m.ActivityPreview));
const AlbumPreview = lazy(() => import("@/components/album/album-preview").then((m) => m.AlbumPreview));
const MemoriesCard = lazy(() => import("@/components/couple/memories-card").then((m) => m.MemoriesCard));
const GratitudeCard = lazy(() => import("@/components/gratitude/gratitude-card").then((m) => m.GratitudeCard));
const WeeklySummary = dynamic(() => import("@/components/couple/weekly-summary").then((m) => m.WeeklySummary), { ssr: false, loading: BlockLoading });

export function DashboardView() {
  const { couple, profile, partner, memberCount } = useWorkspace();
  const router = useRouter();
  const layout = useDashboardLayout();
  const [editing, setEditing] = useState(false);
  const [dragId, setDragId] = useState<BlockId | null>(null);

  useEffect(() => {
    if (!couple) router.replace("/couple");
  }, [couple, router]);

  if (!couple || !profile) return <DashboardSkeleton />;

  if (memberCount < 2) {
    return (
      <div className="mx-auto max-w-2xl">
        <section className="relative isolate overflow-hidden rounded-hero bg-paper shadow-soft ring-1 ring-sand-200">
          <VennBackdrop />
          <div className="relative flex flex-col items-center px-5 py-10 text-center sm:px-10 sm:py-12">
            <PartnersPair me={profile} partner={null} />
            <h1 className="mt-8 font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{tr("dashboard-view.1")}</h1>
            <p className="mt-3 max-w-md leading-relaxed text-ink">{tr("dashboard-view.2")}</p>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-paper/80 px-4 py-2 text-sm ring-1 ring-sand-200"><CalendarDays className="size-4 text-accent-600" aria-hidden />{tr("dashboard-view.3", { v: formatDateRu(couple.start_date) })}</p>
          </div>
        </section>
        <InviteManager coupleId={couple.id} />
      </div>
    );
  }

  const days = daysTogether(couple.start_date);
  type BlockDef = { variant?: "section" | "card"; wide?: boolean; hero?: boolean; summary?: string; eyebrow?: string; title: string; hint?: string; className: string; feature?: FeatureKey; node: React.ReactNode };
  const blocks: Record<BlockId, BlockDef> = {
    hero: { variant: "card", hero: true, title: tr("couple-hero.8"), summary: `${days} ${pluralRu(days, [tr("dashboard-view.4"), tr("dashboard-view.5"), tr("dashboard-view.6")])}`, className: "dash-core-hero", node: <div className="dashboard-hero-wrap"><CoupleHero me={profile} partner={partner} couple={couple} /></div> },
    calendar: { variant: "card", title: tr("calendar-preview.1"), className: "dash-core-calendar", node: <div className="dashboard-calendar-wrap"><CalendarPreview /></div> },
    mood: { eyebrow: tr("dashboard-view.7"), title: tr("dashboard-view.8"), className: "dashboard-mood-section", node: <MoodSelector compact /> },
    habits: { wide: true, eyebrow: tr("dashboard-view.9"), title: tr("dashboard-view.10"), hint: tr("dashboard-view.11"), className: "dashboard-habits-section", feature: "habits", node: <HabitsView compact /> },
    wishlist: { wide: true, eyebrow: tr("dashboard-view.12"), title: tr("dashboard-view.13"), hint: tr("dashboard-view.14"), className: "dashboard-wishlist-section", feature: "wishlist", node: <WishlistPreview /> },
    todos: { wide: true, eyebrow: tr("dashboard-view.15"), title: tr("dashboard-view.16"), hint: tr("dashboard-view.17"), className: "dashboard-todos-section", feature: "todos", node: <TodosPreview /> },
    talk: { wide: true, eyebrow: tr("dashboard-view.18"), title: tr("dashboard-view.19"), hint: tr("dashboard-view.20"), className: "dashboard-talk-section", feature: "talk", node: <TalkPreview /> },
    gratitude: { wide: true, eyebrow: tr("dashboard-view.21"), title: tr("dashboard-view.22"), hint: tr("dashboard-view.23"), className: "dashboard-gratitude-section", feature: "gratitude", node: <GratitudeCard /> },
    album: { wide: true, eyebrow: tr("dashboard-view.24"), title: tr("dashboard-view.25"), hint: tr("dashboard-view.26"), className: "dashboard-album-section", feature: "album", node: <AlbumPreview /> },
    activity: { wide: true, eyebrow: tr("dash.activity.eyebrow"), title: tr("dash.activity.title"), hint: tr("dash.activity.hint"), className: "dashboard-activity-section", feature: "activity", node: <ActivityPreview /> },
    memories: { wide: true, eyebrow: tr("dashboard-view.27"), title: tr("dashboard-view.28"), hint: tr("dashboard-view.29"), className: "dashboard-memories-section", feature: "memories", node: <MemoriesCard /> },
    savings: { wide: true, eyebrow: tr("dashboard-view.30"), title: tr("dashboard-view.31"), hint: tr("dashboard-view.32"), className: "dashboard-savings-section", feature: "savings", node: <SavingsPreview /> },
    weekly: { wide: true, eyebrow: tr("dashboard-view.33"), title: tr("dashboard-view.34"), hint: tr("dashboard-view.35"), className: "dashboard-weekly-section", feature: "weekly", node: <WeeklySummary editing={editing} /> },
  };
  // Блок доступен, если функция включена у пары (Настройки → Функции)
  const available = layout.order.filter((id) => !blocks[id].feature || featureOn(couple, blocks[id].feature));
  const visible = available.filter((id) => !layout.hidden.includes(id));
  const hiddenBlocks = available.filter((id) => layout.hidden.includes(id));

  return (
    <div className="dashboard-page">
      <ThanksNotice />
      <AndroidAppBanner />
      <NotificationBanner />
      <header className="dashboard-welcome">
        <div>
          <p className="eyebrow"><Heart size={13} fill="currentColor" /> {tr("dashboard-view.36")}</p>
          <h1 className="font-serif">{tr("dashboard-view.37", { display_name: profile.display_name })}</h1>
        </div>
        <div className="welcome-mark" aria-hidden="true"><span>t</span><i>ogether</i></div>
      </header>

      <div className="dash-layout-bar">
        <p>{editing ? tr("dashboard-view.38") : tr("dashboard-view.39")}</p>
        <div>
          {!editing && <button type="button" className="primary" aria-label={tr("dashboard-view.42")} title={tr("dashboard-view.42")} onClick={() => setEditing(true)}><SlidersHorizontal size={14} /> <span className="dash-btn-text">{tr("dashboard-view.42")}</span></button>}
        </div>
      </div>
      {/* Кнопки настройки всегда под рукой: панель закреплена внизу экрана, листать к началу страницы не нужно */}
      {editing && (
        <div className="dash-edit-dock kb-hide" role="toolbar" aria-label={tr("dashboard-view.38")}>
          <button type="button" onClick={resetLayout}><RotateCcw size={15} /> {tr("dashboard-view.40")}</button>
          <button type="button" className="primary" onClick={() => setEditing(false)}><Check size={15} /> {tr("dashboard-view.41")}</button>
        </div>
      )}
      {editing && <p className="dash-layout-note">{tr("dashboard-view.43")} <Link href="/settings#features">{tr("dashboard-view.44")}</Link>.</p>}
      {editing && hiddenBlocks.length > 0 && (
        <div className="dash-hidden-panel">
          <span>{tr("dashboard-view.45")}</span>
          {hiddenBlocks.map((id) => <button key={id} type="button" onClick={() => toggleHidden(id)}><Eye size={14} /> {blocks[id].title}</button>)}
        </div>
      )}
      {!editing && visible.length === 0 && <p className="dash-layout-note">{tr("dashboard-view.46")}</p>}

      <div className={editing ? "dash-grid pb-16" : "dash-grid"}>
        {visible.map((id, index) => {
          const block = blocks[id];
          const collapsed = layout.collapsed.includes(id);
          // Карточка «Мы вместе уже» занимает две строки, только когда рядом стоят два развёрнутых блока (календарь и настроение)
          const tall = Boolean(block.hero) && visible.filter((other) => !blocks[other].wide && !blocks[other].hero && !layout.collapsed.includes(other)).length >= 2;
          return (
            <div key={id} className={`dash-cell${block.wide ? " is-wide" : ""}${block.hero ? " is-hero" : ""}${tall && !collapsed ? " is-tall" : ""}${collapsed ? " is-collapsed" : ""}`}>
              <DashboardSection
                id={id}
                variant={block.variant}
                eyebrow={block.eyebrow}
                title={block.title}
                hint={block.hint}
                summary={block.summary}
                className={block.className}
                collapsed={collapsed}
                editing={editing}
                canUp={index > 0}
                canDown={index < visible.length - 1}
                dragging={dragId === id}
                onToggle={() => toggleCollapsed(id)}
                onHide={() => toggleHidden(id)}
                onMove={(dir) => moveBlock(id, dir, visible)}
                onDragStart={() => setDragId(id)}
                onDragEnd={() => setDragId(null)}
                onDropOn={() => { if (dragId && dragId !== id) reorderBlock(dragId, id); setDragId(null); }}
              >
                {block.node}
              </DashboardSection>
            </div>
          );
        })}
      </div>

      <WelcomeTour />
      <WhatsNew />
      <div className="dashboard-footnote"><Heart size={14} fill="currentColor" /> {tr("dashboard-view.47")}</div>
    </div>
  );
}
