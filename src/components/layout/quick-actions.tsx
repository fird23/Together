"use client";

import Link from "next/link";
import { HASH_EVENT } from "@/hooks/use-open-on-hash";
import { BookOpen, CalendarPlus, Clapperboard, Gift, Mailbox, HeartHandshake, ImagePlus, ListPlus, MessageSquarePlus, PiggyBank, Smile, Target, type LucideIcon } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { featureOn } from "@/utils/features";

import { tr } from "@/lib/i18n/tr";
type Action = { href: string; label: string; text: string; icon: LucideIcon; show: boolean };

/** Быстрые действия по кнопке-сердечку в нижней навигации телефона. */
export function QuickActions({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { couple } = useWorkspace();
  const actions: Action[] = [
    { href: "/dashboard#mood", label: tr("quick-actions.1"), text: tr("quick-actions.2"), icon: Smile, show: true },
    { href: "/calendar#new", label: tr("calendar-context-menu.3"), text: tr("quick-actions.3"), icon: CalendarPlus, show: true },
    { href: "/todos#new", label: tr("quick-actions.4"), text: tr("quick-actions.5"), icon: ListPlus, show: featureOn(couple, "todos") },
    { href: "/talk#new", label: tr("quick-actions.6"), text: tr("quick-actions.7"), icon: MessageSquarePlus, show: featureOn(couple, "talk") },
    { href: "/wishlist#new", label: tr("qa.wishlist"), text: tr("qa.wishlist.text"), icon: Gift, show: featureOn(couple, "wishlist") },
    { href: "/album#new", label: tr("qa.card"), text: tr("qa.card.text"), icon: Mailbox, show: featureOn(couple, "cards") },
    { href: "/wishlist#watch-new", label: tr("qa.watch"), text: tr("qa.watch.text"), icon: Clapperboard, show: featureOn(couple, "watchlist") },
    { href: "/wishlist#read-new", label: tr("qa.read"), text: tr("qa.read.text"), icon: BookOpen, show: featureOn(couple, "watchlist") },
    { href: "/wishlist#savings-new", label: tr("qa.savings"), text: tr("qa.savings.text"), icon: PiggyBank, show: featureOn(couple, "savings") },
    { href: "/dashboard#block-gratitude", label: tr("quick-actions.8"), text: tr("quick-actions.9"), icon: HeartHandshake, show: featureOn(couple, "gratitude") },
    { href: "/album", label: tr("avatar-picker.3"), text: tr("quick-actions.10"), icon: ImagePlus, show: featureOn(couple, "album") },
    { href: "/habits", label: tr("quick-actions.11"), text: tr("quick-actions.12"), icon: Target, show: featureOn(couple, "habits") },
  ];
  return (
    <Modal open={open} onClose={onClose} title={tr("quick-actions.13")}>
      <ul className="-mx-1 space-y-1">
        {actions.filter((a) => a.show).map(({ href, label, text, icon: Icon }) => (
          <li key={href}>
            <Link href={href} onClick={() => { onClose(); window.setTimeout(() => window.dispatchEvent(new Event(HASH_EVENT)), 60); }} className="flex items-center gap-3.5 rounded-xl px-3 py-3 transition-colors hover:bg-sand-100 focus-visible:bg-sand-100 focus-visible:outline-none">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-100 text-accent-700"><Icon className="size-5" aria-hidden /></span>
              <span><span className="block font-semibold">{label}</span><span className="block text-sm text-ink-soft">{text}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
