"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, ChevronRight, Eye, HeartHandshake, Info, Languages, PanelBottom, Smartphone, KeyRound, LayoutGrid, LifeBuoy, Palette, ShieldAlert, UserRound, type LucideIcon, Coins, Lock } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { AppearanceSettings } from "@/components/couple/appearance-settings";
import { AppIconSettings } from "@/components/couple/app-icon-settings";
import { ChangePasswordForm } from "@/components/couple/change-password-form";
import { DissolveCouple } from "@/components/couple/dissolve-couple";
import { DeleteAccount } from "@/components/couple/delete-account";
import { ExportData } from "@/components/couple/export-data";
import { NotificationSettings } from "@/components/couple/notification-settings";
import { AppSection } from "@/components/couple/app-section";
import { BottomNavSettings } from "@/components/couple/bottom-nav-settings";
import { PrivacySettings } from "@/components/couple/privacy-settings";
import { FeatureSettings } from "@/components/couple/feature-settings";
import { EditStartDate } from "@/components/couple/edit-start-date";
import { AboutApp } from "@/components/couple/about-app";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { LanguageSettings } from "@/components/couple/language-settings";
import { CurrencySettings } from "@/components/couple/currency-settings";
import { AppLockSettings } from "@/components/couple/app-lock-settings";
import { useI18n } from "@/hooks/use-i18n";
import { formatDate, todayISO } from "@/utils/days";
import { cn } from "@/utils/cn";

function Section({
  id, icon: Icon, title, description, tone = "default", children,
}: {
  id: string; icon: LucideIcon; title: string; description?: string; tone?: "default" | "danger"; children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("scroll-mt-24 rounded-card p-4 shadow-soft ring-1 sm:p-6 lg:scroll-mt-24", tone === "danger" ? "bg-danger-soft/50 ring-danger/20" : "bg-paper ring-sand-200")}
    >
      <header className="mb-4 flex items-start gap-3 sm:mb-5 sm:gap-3.5">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-2xl sm:size-10", tone === "danger" ? "bg-danger-soft text-danger" : "bg-accent-100 text-accent-700")}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div>
          <h2 id={`${id}-title`} className={cn("font-serif text-lg font-semibold sm:text-xl", tone === "danger" && "text-danger")}>{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-soft">{description}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-y-1 border-b border-sand-100 py-3 first:pt-0 last:border-0 last:pb-0 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function ActionRow({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-danger/15 py-4 first:pt-0 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-md">
        <h3 className="font-medium">{title}</h3>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{text}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** Разделы настроек: сначала список, внутри раздела его настройки. Старые адреса (#security, #features и т. д.) ведут в нужный раздел. */
const CATEGORIES = [
  { id: "appearance", labelKey: "settings.cat.appearance", textKey: "settings.cat.appearance.text", icon: Palette, ids: ["appearance", "mood", "bottomnav"] },
  { id: "language", labelKey: "settings.cat.language", textKey: "settings.cat.language.text", icon: Languages, ids: ["language"] },
  { id: "notifications", labelKey: "settings.cat.notifications", textKey: "settings.cat.notifications.text", icon: Bell, ids: ["notifications"] },
  { id: "couple", labelKey: "settings.cat.couple", textKey: "settings.cat.couple.text", icon: HeartHandshake, ids: ["couple", "features", "currency", "privacy"] },
  { id: "account", labelKey: "settings.cat.account", textKey: "settings.cat.account.text", icon: UserRound, ids: ["account", "security", "applock", "danger"] },
  { id: "app", labelKey: "settings.cat.app", textKey: "settings.cat.app.text", icon: Smartphone, ids: ["app"] },
  { id: "about", labelKey: "settings.cat.about", textKey: "settings.cat.about.text", icon: Info, ids: ["about"] },
] as const;
type CategoryId = (typeof CATEGORIES)[number]["id"];
const catOf = (hash: string): CategoryId | null => CATEGORIES.find((c) => (c.ids as readonly string[]).includes(hash))?.id ?? null;

// Открытый раздел хранится в адресе (#раздел): так кнопка «назад» на телефоне возвращает к списку
const hashListeners = new Set<() => void>();
const subscribeHash = (cb: () => void) => {
  hashListeners.add(cb);
  window.addEventListener("popstate", cb);
  window.addEventListener("hashchange", cb);
  return () => { hashListeners.delete(cb); window.removeEventListener("popstate", cb); window.removeEventListener("hashchange", cb); };
};
const readHash = () => window.location.hash.slice(1);
function openCategory(id: CategoryId | null) {
  if (id) window.history.pushState({ settings: true }, "", `#${id}`);
  else if ((window.history.state as { settings?: boolean } | null)?.settings) { window.history.back(); return; }
  else window.history.replaceState(null, "", window.location.pathname);
  hashListeners.forEach((cb) => cb());
  window.scrollTo({ top: 0 });
}

const subscribeDesktop = (cb: () => void) => { const m = window.matchMedia("(min-width: 1024px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
const readDesktop = () => window.matchMedia("(min-width: 1024px)").matches;

export function SettingsView() {
  const { profile, partner, couple, session, memberCount } = useWorkspace();
  const { t, lang } = useI18n();
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const desktop = useSyncExternalStore(subscribeDesktop, readDesktop, () => false);

  if (!profile || !session) return null;
  const email = profile.email || session.user.email || "";
  const current = catOf(hash);
  // На компьютере слева всегда виден список, а справа открыт раздел (по умолчанию первый); на телефоне сначала список
  const shown: CategoryId | null = current ?? (desktop ? "appearance" : null);
  const category = CATEGORIES.find((c) => c.id === shown);

  return (
    <div>
      <PageHeader title={t("settings.title")} description={category && !desktop ? t(category.labelKey) : t("settings.pick")} />

      <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Список разделов: на телефоне крупные карточки, на компьютере боковое меню */}
        <nav aria-label={t("settings.navAria")} className={cn("lg:sticky lg:top-24 lg:block", shown && !desktop && "hidden")}>
          <ul className="space-y-2 lg:space-y-1">
            {CATEGORIES.map(({ id, labelKey, textKey, icon: Icon }) => (
              <li key={id}>
                <button type="button" onClick={() => openCategory(id)} aria-current={shown === id ? "page" : undefined}
                  className={cn("group flex w-full items-center gap-3.5 rounded-2xl p-4 text-left ring-1 transition-colors lg:gap-3 lg:rounded-xl lg:px-3 lg:py-2.5 lg:ring-0",
                    shown === id ? "bg-paper ring-accent-300 lg:bg-accent-100" : "bg-paper ring-sand-200 hover:bg-sand-100 lg:bg-transparent")}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-100 text-accent-700 lg:size-auto lg:bg-transparent"><Icon className="size-5 lg:size-[18px]" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold lg:text-sm lg:font-medium">{t(labelKey)}</span>
                    <span className="mt-0.5 block text-sm text-ink-soft lg:hidden">{t(textKey)}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-faint lg:hidden" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <Link href="/support" className="mt-4 flex items-center gap-3 rounded-xl bg-accent-50 px-3 py-3 text-sm font-medium text-accent-700 ring-1 ring-accent-100 hover:bg-accent-100">
            <LifeBuoy className="size-[18px]" aria-hidden /> {t("settings.help")}
          </Link>
        </nav>

        {shown && (
          <div className="max-w-3xl space-y-5">
            <button type="button" onClick={() => openCategory(null)} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-700 hover:underline lg:hidden">
              <ArrowLeft className="size-4" aria-hidden /> {t("settings.back")}
            </button>

            {shown === "appearance" && (
              <>
                <Section id="appearance" icon={Palette} title={t("settings.cat.appearance")} description={t("settings.appearance.desc")}>
                  <AppearanceSettings />
                  {/* Иконка нужна только на телефоне */}
                  <div className="mt-6 border-t border-sand-200 pt-6 md:hidden"><AppIconSettings /></div>
                </Section>
                {/* Нижняя панель есть только на телефоне, поэтому на компьютере этой настройки нет */}
                <div className="md:hidden">
                  <Section id="bottomnav" icon={PanelBottom} title={t("settings.bottomnav")} description={t("settings.bottomnav.desc")}>
                    <BottomNavSettings />
                  </Section>
                </div>
              </>
            )}

            {shown === "language" && (
              <Section id="language" icon={Languages} title={t("language.title")} description={t("language.desc")}>
                <LanguageSettings />
              </Section>
            )}

            {shown === "notifications" && (
              <Section id="notifications" icon={Bell} title={t("settings.cat.notifications")} description={t("settings.notifications.desc")}>
                <NotificationSettings />
              </Section>
            )}

            {shown === "couple" && (
              <>
                <Section id="couple" icon={HeartHandshake} title={t("settings.couple")}>
                  {couple ? (
                    <dl>
                      <Row label={t("settings.couple.members")}>
                        <Avatar name={profile.display_name} src={profile.avatar_url} size="sm" />
                        {partner && <Avatar name={partner.display_name} src={partner.avatar_url} size="sm" />}
                        <span>{profile.display_name}{partner ? `${t("settings.couple.and")}${partner.display_name}` : ""}</span>
                      </Row>
                      <Row label={t("settings.couple.start")}>
                        {formatDate(couple.start_date, lang)}
                        <EditStartDate couple={couple} />
                      </Row>
                      <Row label={t("settings.couple.created")}>{formatDate(todayISO(new Date(couple.created_at)), lang)}</Row>
                      <Row label={t("settings.couple.status")}>{memberCount >= 2 ? t("settings.couple.both") : t("settings.couple.waiting")}</Row>
                    </dl>
                  ) : (
                    <div>
                      <p className="leading-relaxed text-ink-soft">{t("settings.couple.none")}</p>
                      <ButtonLink href="/couple" variant="secondary" size="sm" className="mt-4">{t("settings.couple.join")}</ButtonLink>
                    </div>
                  )}
                </Section>
                {couple && (
                  <Section id="features" icon={LayoutGrid} title={t("settings.features")} description={t("settings.features.desc")}>
                    <FeatureSettings />
                  </Section>
                )}
                {couple && (
                  <Section id="currency" icon={Coins} title={t("settings.currency")} description={t("settings.currency.desc")}>
                    <CurrencySettings />
                  </Section>
                )}
                {couple && (
                  <Section id="privacy" icon={Eye} title={t("settings.privacy")} description={t("settings.privacy.desc")}>
                    <PrivacySettings />
                  </Section>
                )}
              </>
            )}

            {shown === "account" && (
              <>
                <Section id="account" icon={UserRound} title={t("settings.account")} description={t("settings.account.desc")}>
                  <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-milk p-4">
                    <Avatar name={profile.display_name} src={profile.avatar_url} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{profile.display_name}</p>
                      <p className="truncate text-sm text-ink-soft">{email}</p>
                    </div>
                    <ButtonLink href="/profile" variant="secondary" size="sm">{t("settings.account.edit")}</ButtonLink>
                  </div>
                  <dl>
                    <Row label={t("settings.account.email")}>{email}</Row>
                    <Row label={t("settings.account.name")}>{profile.display_name}</Row>
                  </dl>
                  <div className="mt-5">
                    <ExportData />
                  </div>
                </Section>

                <Section id="security" icon={KeyRound} title={t("settings.security")} description={t("settings.security.desc")}>
                  <ChangePasswordForm email={email} />
                </Section>

                <Section id="applock" icon={Lock} title={t("settings.applock")} description={t("settings.applock.desc")}>
                  <AppLockSettings />
                </Section>
                <Section id="danger" icon={ShieldAlert} tone="danger" title={t("settings.danger")} description={t("settings.danger.desc")}>
                  {couple && (
                    <ActionRow title={t("settings.dissolve.title")} text={t("settings.dissolve.text")}>
                      <DissolveCouple />
                    </ActionRow>
                  )}
                  <ActionRow title={t("settings.delete.title")} text={t("settings.delete.text")}>
                    <DeleteAccount />
                  </ActionRow>
                </Section>
              </>
            )}

            {shown === "app" && (
              <Section id="app" icon={Smartphone} title={t("settings.cat.app")} description={t("settings.app.desc")}>
                <AppSection />
              </Section>
            )}

            {shown === "about" && (
              <Section id="about" icon={Info} title={t("settings.cat.about")} description={t("settings.about.desc")}>
                <AboutApp />
              </Section>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 border-t border-sand-200 pt-5">
        <SignOutButton />
      </div>
    </div>
  );
}
