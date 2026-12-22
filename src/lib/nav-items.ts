import { Home, CalendarDays, Target, ListChecks, MessagesSquare, Images, Settings, Gift, Gamepad2, type LucideIcon } from "lucide-react";
import { featureOn, type FeatureKey } from "@/utils/features";
import type { Couple } from "@/types";
import type { MessageKey } from "@/lib/i18n/messages";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
export type NavId = "dashboard" | "calendar" | "habits" | "todos" | "talk" | "album" | "wishlist" | "activity" | "settings";
export type NavDef = { id: NavId; href: string; label: string; labelKey: MessageKey; icon: LucideIcon; feature?: FeatureKey | FeatureKey[] };

/** Раздел виден, если включена хотя бы одна из его функций (у «Желаний» их три: вишлист, смотреть и читать, копилка). */
export function navVisible(couple: Couple | null | undefined, def: NavDef): boolean {
  if (!def.feature) return true;
  return (Array.isArray(def.feature) ? def.feature : [def.feature]).some((key) => featureOn(couple, key));
}

/** Все разделы, которые можно поставить в нижнюю панель телефона. */
export const NAV_DEFS: Record<NavId, NavDef> = lazyI18n(() => ({
  dashboard: { id: "dashboard", href: "/dashboard", label: tr("nav-items.1"), labelKey: "nav.dashboard", icon: Home },
  calendar: { id: "calendar", href: "/calendar", label: tr("calendar-preview.1"), labelKey: "nav.calendar", icon: CalendarDays },
  habits: { id: "habits", href: "/habits", label: tr("feature-settings.1"), labelKey: "nav.habits", icon: Target, feature: "habits" },
  todos: { id: "todos", href: "/todos", label: tr("admin-overview.8"), labelKey: "nav.todos", icon: ListChecks, feature: "todos" },
  talk: { id: "talk", href: "/talk", label: tr("dashboard-view.19"), labelKey: "nav.talk", icon: MessagesSquare, feature: "talk" },
  album: { id: "album", href: "/album", label: tr("admin-overview.17"), labelKey: "nav.album", icon: Images, feature: ["album", "cards"] },
  wishlist: { id: "wishlist", href: "/wishlist", label: tr("wishes.title"), labelKey: "nav.wishlist", icon: Gift, feature: ["wishlist", "watchlist", "savings"] },
  activity: { id: "activity", href: "/activity", label: tr("activity.title"), labelKey: "nav.activity", icon: Gamepad2, feature: "activity" },
  settings: { id: "settings", href: "/settings", label: tr("notification-bell.13"), labelKey: "nav.settings", icon: Settings },
}));
export const NAV_IDS = Object.keys(NAV_DEFS) as NavId[];
/** Порядок в верхней навигации на компьютере. */
export const DESKTOP_NAV_IDS: NavId[] = ["dashboard", "habits", "todos", "talk", "album", "calendar"];
/** Дополнительные разделы в верхней панели: только на очень широких экранах. */
export const DESKTOP_EXTRA_NAV_IDS: NavId[] = ["wishlist", "activity"];
