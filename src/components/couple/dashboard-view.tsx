"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays, Check, Eye, Heart, RotateCcw, SlidersHorizontal,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { CoupleHero } from "@/components/couple/couple-hero";
import { CalendarPreview } from "@/components/couple/calendar-preview";
import { WishlistView } from "@/components/wishlist/wishlist-view";
import { SavingsView } from "@/components/savings/savings-view";
import { HabitsView } from "@/components/habits/habits-view";
import { MoodSelector } from "@/components/mood/mood-selector";
import { InviteManager } from "@/components/couple/invite-manager";
import { PartnersPair } from "@/components/couple/partners-pair";
import { VennBackdrop } from "@/components/couple/venn-backdrop";
import { DashboardSkeleton } from "@/components/couple/dashboard-skeleton";
import { GratitudeCard } from "@/components/gratitude/gratitude-card";
import { DashboardSection } from "@/components/couple/dashboard-section";
import { TodosPreview } from "@/components/todos/todos-preview";
import { TalkPreview } from "@/components/talk/talk-preview";
import { AlbumPreview } from "@/components/album/album-preview";
import { MemoriesCard } from "@/components/couple/memories-card";
import { WeeklySummary } from "@/components/couple/weekly-summary";
import { useDashboardLayout } from "@/hooks/use-dashboard-layout";
import { moveBlock, reorderBlock, resetLayout, toggleCollapsed, toggleHidden, type BlockId } from "@/lib/layout-store";
import { NotificationBanner } from "@/components/notifications/notification-banner";
import { WelcomeTour } from "@/components/couple/welcome-tour";
import { WhatsNew } from "@/components/couple/whats-new";
import { AndroidAppBanner } from "@/components/native/android-app-card";
import { ThanksNotice } from "@/components/couple/thanks-notice";
import { featureOn, type FeatureKey } from "@/utils/features";
import { daysTogether, formatDateRu, pluralRu } from "@/utils/days";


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
            <h1 className="mt-8 font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Ждём вашего партнёра</h1>
            <p className="mt-3 max-w-md leading-relaxed text-ink">Счётчик дней и общее пространство откроются, как только партнёр примет приглашение.</p>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-paper/80 px-4 py-2 text-sm ring-1 ring-sand-200"><CalendarDays className="size-4 text-accent-600" aria-hidden />Вместе с {formatDateRu(couple.start_date)}</p>
          </div>
        </section>
        <InviteManager coupleId={couple.id} />
      </div>
    );
  }

  const days = daysTogether(couple.start_date);
  type BlockDef = { variant?: "section" | "card"; wide?: boolean; hero?: boolean; summary?: string; eyebrow?: string; title: string; hint?: string; className: string; feature?: FeatureKey; node: React.ReactNode };
  const blocks: Record<BlockId, BlockDef> = {
    hero: { variant: "card", hero: true, title: "Мы вместе уже", summary: `${days} ${pluralRu(days, ["день", "дня", "дней"])}`, className: "dash-core-hero", node: <div className="dashboard-hero-wrap"><CoupleHero me={profile} partner={partner} couple={couple} /></div> },
    calendar: { variant: "card", title: "Календарь", className: "dash-core-calendar", node: <div className="dashboard-calendar-wrap"><CalendarPreview /></div> },
    mood: { eyebrow: "ЗАБОТА ДРУГ О ДРУГЕ", title: "Настроение", className: "dashboard-mood-section", node: <MoodSelector compact /> },
    habits: { wide: true, eyebrow: "МАЛЕНЬКИЕ ШАГИ К БОЛЬШИМ ПЕРЕМЕНАМ", title: "Наши привычки", hint: "Все ваши личные и общие привычки", className: "dashboard-habits-section", feature: "habits", node: <HabitsView compact /> },
    wishlist: { wide: true, eyebrow: "МАЛЕНЬКИЕ РАДОСТИ И БОЛЬШИЕ МЕЧТЫ", title: "Вишлисты", hint: "Что хочется подарить и получить", className: "dashboard-wishlist-section", feature: "wishlist", node: <WishlistView /> },
    todos: { wide: true, eyebrow: "ОБЩИЕ ДЕЛА И ПЛАНЫ", title: "Список дел", hint: "Что нужно сделать вам двоим", className: "dashboard-todos-section", feature: "todos", node: <TodosPreview /> },
    talk: { wide: true, eyebrow: "СКАЗАТЬ, СПРОСИТЬ, ПРЕДЛОЖИТЬ", title: "Разговоры", hint: "Обращения друг к другу и ответы", className: "dashboard-talk-section", feature: "talk", node: <TalkPreview /> },
    gratitude: { wide: true, eyebrow: "МАЛЕНЬКИЕ СЛОВА ВАЖНЫ", title: "Благодарности", hint: "Одна строка в день", className: "dashboard-gratitude-section", feature: "gratitude", node: <GratitudeCard /> },
    album: { wide: true, eyebrow: "ОБЩИЕ МОМЕНТЫ", title: "Фотоальбом", hint: "Ваши фотографии на двоих", className: "dashboard-album-section", feature: "album", node: <AlbumPreview /> },
    memories: { wide: true, eyebrow: "ЧТО БЫЛО В ЭТОТ ДЕНЬ", title: "Воспоминания", hint: "Месяц, полгода, год назад", className: "dashboard-memories-section", feature: "memories", node: <MemoriesCard /> },
    savings: { wide: true, eyebrow: "ОТКЛАДЫВАЕМ НА МЕЧТЫ", title: "Копилка", hint: "Общие и личные цели", className: "dashboard-savings-section", feature: "savings", node: <SavingsView /> },
    weekly: { wide: true, eyebrow: "ЗА ПОСЛЕДНИЕ 7 ДНЕЙ", title: "Итоги недели", hint: "Как прошла неделя у вас обоих", className: "dashboard-weekly-section", feature: "weekly", node: <WeeklySummary editing={editing} /> },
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
          <p className="eyebrow"><Heart size={13} fill="currentColor" /> ВАШЕ ОБЩЕЕ ПРОСТРАНСТВО</p>
          <h1 className="font-serif">Привет, {profile.display_name}</h1>
        </div>
        <div className="welcome-mark" aria-hidden="true"><span>t</span><i>ogether</i></div>
      </header>

      <div className="dash-layout-bar">
        <p>{editing ? "Настройка блоков" : "Ваши блоки"}</p>
        <div>
          {editing && <button type="button" onClick={resetLayout}><RotateCcw size={14} /> Сбросить</button>}
          <button type="button" className="primary" aria-label={editing ? "Готово" : "Настроить блоки"} title={editing ? "Готово" : "Настроить блоки"} onClick={() => setEditing((v) => !v)}>{editing ? <><Check size={14} /> <span className="dash-btn-text">Готово</span></> : <><SlidersHorizontal size={14} /> <span className="dash-btn-text">Настроить блоки</span></>}</button>
        </div>
      </div>
      {editing && <p className="dash-layout-note">Стрелки переставляют блоки (на компьютере их можно ещё перетаскивать), глаз скрывает блок на этом устройстве, стрелка вниз сворачивает. Убрать блок сразу у вас обоих можно в <Link href="/settings#features">Настройки → Функции</Link>.</p>}
      {editing && hiddenBlocks.length > 0 && (
        <div className="dash-hidden-panel">
          <span>Скрытые блоки:</span>
          {hiddenBlocks.map((id) => <button key={id} type="button" onClick={() => toggleHidden(id)}><Eye size={14} /> {blocks[id].title}</button>)}
        </div>
      )}
      {!editing && visible.length === 0 && <p className="dash-layout-note">Все блоки скрыты. Нажмите «Настроить блоки», чтобы вернуть нужные.</p>}

      <div className="dash-grid">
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
      <div className="dashboard-footnote"><Heart size={14} fill="currentColor" /> Маленькие моменты складываются в большую историю.</div>
    </div>
  );
}
