import { NativeBridge } from "@/components/native/native-bridge";
import { KeyboardAware } from "@/components/layout/keyboard-aware";
import { ErrorReporter } from "@/components/layout/error-reporter";
import { AppIconApplier } from "@/components/native/app-icon-applier";
import { ServiceWorkerRegister } from "@/components/layout/sw-register";
import { ThemeDecor } from "@/components/layout/theme-decor";
import { ConsentNotice } from "@/components/layout/consent-notice";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { themeInitScript } from "@/lib/theme-script";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { LangRoot } from "@/components/providers/lang-root";
import { RouteProgress } from "@/components/layout/route-progress";

export const metadata: Metadata = {
  title: { default: "Together — пространство для двоих", template: "%s — Together" },
  description: "Приватное приложение для пар: общие дни, важные даты и профиль партнёра.",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Together", statusBarStyle: "default" },
  // Приложение закрытое: поисковикам индексировать здесь нечего
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F7F5EC",
  // Android: при открытии клавиатуры страница уменьшается, а не прячется под ней
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" data-theme="hydrangea" data-mode="light" data-decor="top" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <WorkspaceProvider>
          <LangRoot>
            <RouteProgress />
            <ThemeDecor />
            <NativeBridge />
            <KeyboardAware />
            <ErrorReporter />
            <AppIconApplier />
            <ServiceWorkerRegister />
            {children}
            <ConsentNotice />
          </LangRoot>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
