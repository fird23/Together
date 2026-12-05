import { Home, CalendarDays, Target, ListChecks, MessagesSquare, Images, Settings, type LucideIcon } from "lucide-react";
import type { FeatureKey } from "@/utils/features";
import type { MessageKey } from "@/lib/i18n/messages";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
export type NavId = "dashboard" | "calendar" | "habits" | "todos" | "talk" | "album" | "settings";
export type NavDef = { id: NavId; href: string; label: string; labelKey: MessageKey; icon: LucideIcon; feature?: FeatureKey };

/** Все разделы, которые можно поставить в нижнюю панель телефона. */
export const NAV_DEFS: Record<NavId, NavDef> = lazyI18n(() => ({
  dashboard: { id: "dashboard", href: "/dashboard", label: tr("nav-items.1"), labelKey: "nav.dashboard", icon: Home },
  calendar: { id: "calendar", href: "/calendar", label: tr("calendar-preview.1"), labelKey: "nav.calendar", icon: CalendarDays },
  habits: { id: "habits", href: "/habits", label: tr("feature-settings.1"), labelKey: "nav.habits", icon: Target, feature: "habits" },
  todos: { id: "todos", href: "/todos", label: tr("admin-overview.8"), labelKey: "nav.todos", icon: ListChecks, feature: "todos" },
  talk: { id: "talk", href: "/talk", label: tr("dashboard-view.19"), labelKey: "nav.talk", icon: MessagesSquare, feature: "talk" },
  album: { id: "album", href: "/album", label: tr("admin-overview.17"), labelKey: "nav.album", icon: Images, feature: "album" },
  settings: { id: "settings", href: "/settings", label: tr("notification-bell.13"), labelKey: "nav.settings", icon: Settings },
}));
export const NAV_IDS = Object.keys(NAV_DEFS) as NavId[];
/** Порядок в верхней навигации на компьютере. */
export const DESKTOP_NAV_IDS: NavId[] = ["dashboard", "habits", "todos", "talk", "album", "calendar"];
