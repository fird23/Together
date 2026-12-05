import { createElement } from "react";
import {
  Apple, Bed, BookOpen, Bike, Brain, Coffee, Droplets, Dumbbell, Flame, Footprints, Heart, Languages, Leaf, Moon, Music, PenLine, Phone, Pill, Salad,
  Smile, Sparkles, Sprout, Star, Sun, Timer, Utensils, Wallet, type LucideIcon,
} from "lucide-react";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
/** Иконки для привычек. Ключ хранится в базе, поэтому ключи менять нельзя. */
export const HABIT_ICONS: { id: string; label: string; icon: LucideIcon }[] = lazyI18n(() => ([
  { id: "sparkles", label: tr("habit-icons.1"), icon: Sparkles },
  { id: "droplets", label: tr("habit-icons.2"), icon: Droplets },
  { id: "dumbbell", label: tr("habit-icons.3"), icon: Dumbbell },
  { id: "footprints", label: tr("habit-icons.4"), icon: Footprints },
  { id: "bike", label: tr("habit-icons.5"), icon: Bike },
  { id: "book", label: tr("habit-icons.6"), icon: BookOpen },
  { id: "brain", label: tr("habit-icons.7"), icon: Brain },
  { id: "moon", label: tr("habit-icons.8"), icon: Moon },
  { id: "bed", label: tr("habit-icons.9"), icon: Bed },
  { id: "sun", label: tr("habit-icons.10"), icon: Sun },
  { id: "apple", label: tr("habit-icons.11"), icon: Apple },
  { id: "salad", label: tr("habit-icons.12"), icon: Salad },
  { id: "utensils", label: tr("habit-icons.13"), icon: Utensils },
  { id: "coffee", label: tr("habit-icons.14"), icon: Coffee },
  { id: "pill", label: tr("habit-icons.15"), icon: Pill },
  { id: "heart", label: tr("habit-icons.16"), icon: Heart },
  { id: "smile", label: tr("dashboard-view.8"), icon: Smile },
  { id: "music", label: tr("habit-icons.17"), icon: Music },
  { id: "pen", label: tr("habit-icons.18"), icon: PenLine },
  { id: "languages", label: tr("habit-icons.19"), icon: Languages },
  { id: "timer", label: tr("habit-icons.20"), icon: Timer },
  { id: "wallet", label: tr("habit-icons.21"), icon: Wallet },
  { id: "phone", label: tr("habit-icons.22"), icon: Phone },
  { id: "leaf", label: tr("habit-icons.23"), icon: Leaf },
  { id: "sprout", label: tr("habit-icons.24"), icon: Sprout },
  { id: "flame", label: tr("habit-icons.25"), icon: Flame },
  { id: "star", label: tr("habit-icons.26"), icon: Star },
]));

export const habitIcon = (id: string | null | undefined): LucideIcon => HABIT_ICONS.find((i) => i.id === id)?.icon ?? Sparkles;

/** Иконка привычки по ключу. Элемент создаётся через createElement, чтобы не плодить компоненты на лету. */
export function HabitIcon({ id, size = 16 }: { id: string | null | undefined; size?: number }) {
  return createElement(habitIcon(id), { size, "aria-hidden": true });
}
