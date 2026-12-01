"use client";

import { usePathname } from "next/navigation";
import { Logo } from "@/components/layout/logo";
import { DesktopNav, MobileNav } from "@/components/layout/nav-links";
import { SiteFooter } from "@/components/layout/site-footer";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { PullToRefresh } from "@/components/layout/pull-to-refresh";
import { NativeSync } from "@/components/native/native-sync";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh bg-milk">
      <NativeSync />
      <PullToRefresh />
      <header className="sticky top-0 z-30 border-b border-sand-200 bg-milk/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Logo href="/dashboard" />
          <DesktopNav />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <NotificationBell />
            <UserMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-5 pb-28 pt-8 md:pb-16 md:pt-10"><div key={pathname} className="page-enter">{children}</div><SiteFooter className="mt-14" /></main>
      <MobileNav />
    </div>
  );
}
