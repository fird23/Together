"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HASH_EVENT } from "@/hooks/use-open-on-hash";
import { BookOpen, CalendarPlus, Clapperboard, Gift, HeartHandshake, ImagePlus, ListPlus, Mailbox, MessageSquarePlus, PenTool, PiggyBank, Smile, type LucideIcon } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { NAV_DEFS, NAV_IDS, navVisible } from "@/lib/nav-items";
import { featureOn } from "@/utils/features";
import { useI18n } from "@/hooks/use-i18n";
import { tr } from "@/lib/i18n/tr";
import { cn } from "@/utils/cn";

type Action = { href: string; label: string; text: string; icon: LucideIcon; show: boolean };

/**
 * Окно за кнопкой-сердечком в нижней панели: сверху быстрые действия (добавить настроение, дело, событие…),
 * ниже все разделы сайта. Так до любого места два нажатия, и отдельная кнопка «Ещё» не нужна.
 */
export function QuickActions({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { couple } = useWorkspace();
  const { t } = useI18n();
  const pathname = usePathname();
  const actions: Action[] = [
    { href: "/dashboard#mood", label: tr("quick-actions.1"), text: tr("quick-actions.2"), icon: Smile, show: true },
    { href: "/todos#new", label: tr("quick-actions.4"), text: tr("quick-actions.5"), icon: ListPlus, show: featureOn(couple, "todos") },
    { href: "/calendar#new", label: tr("calendar-context-menu.3"), text: tr("quick-actions.3"), icon: CalendarPlus, show: true },
    { href: "/talk#new", label: tr("quick-actions.6"), text: tr("quick-actions.7"), icon: MessageSquarePlus, show: featureOn(couple, "talk") },
    { href: "/wishlist#new", label: tr("qa.wishlist"), text: tr("qa.wishlist.text"), icon: Gift, show: featureOn(couple, "wishlist") },
    { href: "/wishlist#watch-new", label: tr("qa.watch"), text: tr("qa.watch.text"), icon: Clapperboard, show: featureOn(couple, "watchlist") },
    { href: "/wishlist#read-new", label: tr("qa.read"), text: tr("qa.read.text"), icon: BookOpen, show: featureOn(couple, "watchlist") },
    { href: "/wishlist#savings-new", label: tr("qa.savings"), text: tr("qa.savings.text"), icon: PiggyBank, show: featureOn(couple, "savings") },
    { href: "/dashboard#block-gratitude", label: tr("quick-actions.8"), text: tr("quick-actions.9"), icon: HeartHandshake, show: featureOn(couple, "gratitude") },
    { href: "/album", label: tr("avatar-picker.3"), text: tr("quick-actions.10"), icon: ImagePlus, show: featureOn(couple, "album") },
    { href: "/album#new", label: tr("qa.card"), text: tr("qa.card.text"), icon: Mailbox, show: featureOn(couple, "cards") },
    { href: "/activity", label: tr("qa.activity"), text: tr("qa.activity.text"), icon: PenTool, show: featureOn(couple, "activity") },
  ];
  const pages = NAV_IDS.map((id) => NAV_DEFS[id]).filter((d) => navVisible(couple, d));
  // После перехода даём странице открыться и только потом сообщаем ей об адресе (#new, #mood…), чтобы форма раскрылась
  const go = () => { onClose(); window.setTimeout(() => window.dispatchEvent(new Event(HASH_EVENT)), 60); };

  return (
    <Modal open={open} onClose={onClose} title={tr("qa.title")}>
      <section aria-labelledby="qa-add" className="qa-group">
        <h3 id="qa-add">{tr("qa.group.add")}</h3>
        <ul className="qa-grid">
          {actions.filter((a) => a.show).map(({ href, label, text, icon: Icon }) => (
            <li key={href}>
              <Link href={href} onClick={go} title={text} className="qa-tile qa-tile-add"><span><Icon className="size-6" aria-hidden /></span><b>{label}</b></Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="qa-pages" className="qa-group">
        <h3 id="qa-pages">{tr("qa.group.pages")}</h3>
        <ul className="qa-grid">
          {pages.map(({ href, labelKey, icon: Icon }) => {
            const current = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link href={href} onClick={go} aria-current={current ? "page" : undefined} className={cn("qa-tile qa-tile-page", current && "is-current")}>
                  <span><Icon className="size-6" aria-hidden /></span><b>{t(labelKey)}</b>
                  {current && <i className="sr-only">{tr("qa.current")}</i>}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </Modal>
  );
}
