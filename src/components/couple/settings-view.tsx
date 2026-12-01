"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, ChevronRight, Eye, HeartHandshake, Info, PanelBottom, Smartphone, KeyRound, LayoutGrid, LifeBuoy, Palette, ShieldAlert, UserRound, type LucideIcon } from "lucide-react";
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
import { formatDateRu, todayISO } from "@/utils/days";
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
  { id: "appearance", label: "Оформление", text: "Тема, украшения, узоры, нижняя панель", icon: Palette, ids: ["appearance", "mood", "bottomnav"] },
  { id: "notifications", label: "Уведомления", text: "О чём напоминать и в какие часы", icon: Bell, ids: ["notifications"] },
  { id: "couple", label: "Пара и приватность", text: "Ваша пара, функции, что видит партнёр", icon: HeartHandshake, ids: ["couple", "features", "privacy"] },
  { id: "account", label: "Аккаунт и безопасность", text: "Профиль, пароль, данные, удаление", icon: UserRound, ids: ["account", "security", "danger"] },
  { id: "app", label: "Приложение", text: "Android-приложение, виджеты, поделиться", icon: Smartphone, ids: ["app"] },
  { id: "about", label: "О Together", text: "Версия, что нового, документы", icon: Info, ids: ["about"] },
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
      <PageHeader title="Настройки" description={shown && !desktop ? category?.label : "Выберите раздел."} />

      <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Список разделов: на телефоне крупные карточки, на компьютере боковое меню */}
        <nav aria-label="Разделы настроек" className={cn("lg:sticky lg:top-24 lg:block", shown && !desktop && "hidden")}>
          <ul className="space-y-2 lg:space-y-1">
            {CATEGORIES.map(({ id, label, text, icon: Icon }) => (
              <li key={id}>
                <button type="button" onClick={() => openCategory(id)} aria-current={shown === id ? "page" : undefined}
                  className={cn("group flex w-full items-center gap-3.5 rounded-2xl p-4 text-left ring-1 transition-colors lg:gap-3 lg:rounded-xl lg:px-3 lg:py-2.5 lg:ring-0",
                    shown === id ? "bg-paper ring-accent-300 lg:bg-accent-100" : "bg-paper ring-sand-200 hover:bg-sand-100 lg:bg-transparent")}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-100 text-accent-700 lg:size-auto lg:bg-transparent"><Icon className="size-5 lg:size-[18px]" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold lg:text-sm lg:font-medium">{label}</span>
                    <span className="mt-0.5 block text-sm text-ink-soft lg:hidden">{text}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-faint lg:hidden" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <Link href="/support" className="mt-4 flex items-center gap-3 rounded-xl bg-accent-50 px-3 py-3 text-sm font-medium text-accent-700 ring-1 ring-accent-100 hover:bg-accent-100">
            <LifeBuoy className="size-[18px]" aria-hidden /> Нужна помощь?
          </Link>
        </nav>

        {shown && (
          <div className="max-w-3xl space-y-5">
            <button type="button" onClick={() => openCategory(null)} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-700 hover:underline lg:hidden">
              <ArrowLeft className="size-4" aria-hidden /> Все настройки
            </button>

            {shown === "appearance" && (
              <>
                <Section id="appearance" icon={Palette} title="Оформление" description="Режим, цветовая тема и украшения.">
                  <AppearanceSettings />
                  {/* Иконка нужна только на телефоне */}
                  <div className="mt-6 border-t border-sand-200 pt-6 md:hidden"><AppIconSettings /></div>
                </Section>
                {/* Нижняя панель есть только на телефоне, поэтому на компьютере этой настройки нет */}
                <div className="md:hidden">
                  <Section id="bottomnav" icon={PanelBottom} title="Нижняя панель" description="Какие разделы и в каком порядке показывать внизу на телефоне.">
                    <BottomNavSettings />
                  </Section>
                </div>
              </>
            )}

            {shown === "notifications" && (
              <Section id="notifications" icon={Bell} title="Уведомления" description="О чём напоминать и куда присылать. Настройки только ваши.">
                <NotificationSettings />
              </Section>
            )}

            {shown === "couple" && (
              <>
                <Section id="couple" icon={HeartHandshake} title="Ваша пара">
                  {couple ? (
                    <dl>
                      <Row label="Участники">
                        <Avatar name={profile.display_name} src={profile.avatar_url} size="sm" />
                        {partner && <Avatar name={partner.display_name} src={partner.avatar_url} size="sm" />}
                        <span>{profile.display_name}{partner ? ` и ${partner.display_name}` : ""}</span>
                      </Row>
                      <Row label="Начало отношений">
                        {formatDateRu(couple.start_date)}
                        <EditStartDate couple={couple} />
                      </Row>
                      <Row label="Пара создана">{formatDateRu(todayISO(new Date(couple.created_at)))}</Row>
                      <Row label="Статус">{memberCount >= 2 ? "Оба участника подключены" : "Ждём партнёра"}</Row>
                    </dl>
                  ) : (
                    <div>
                      <p className="leading-relaxed text-ink-soft">Вы пока не в паре.</p>
                      <ButtonLink href="/couple" variant="secondary" size="sm" className="mt-4">Подключиться к паре</ButtonLink>
                    </div>
                  )}
                </Section>
                {couple && (
                  <Section id="features" icon={LayoutGrid} title="Функции" description="Что показывать на главной у вас двоих.">
                    <FeatureSettings />
                  </Section>
                )}
                {couple && (
                  <Section id="privacy" icon={Eye} title="Приватность" description="Что видит партнёр. Настройки только ваши.">
                    <PrivacySettings />
                  </Section>
                )}
              </>
            )}

            {shown === "account" && (
              <>
                <Section id="account" icon={UserRound} title="Аккаунт" description="Так вас видит партнёр.">
                  <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-milk p-4">
                    <Avatar name={profile.display_name} src={profile.avatar_url} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{profile.display_name}</p>
                      <p className="truncate text-sm text-ink-soft">{email}</p>
                    </div>
                    <ButtonLink href="/profile" variant="secondary" size="sm">Изменить</ButtonLink>
                  </div>
                  <dl>
                    <Row label="Email">{email}</Row>
                    <Row label="Имя">{profile.display_name}</Row>
                  </dl>
                  <div className="mt-5">
                    <ExportData />
                  </div>
                </Section>

                <Section id="security" icon={KeyRound} title="Безопасность" description="Смена пароля: сначала подтвердите текущий.">
                  <ChangePasswordForm email={email} />
                </Section>

                <Section id="danger" icon={ShieldAlert} tone="danger" title="Опасная зона" description="Эти действия нельзя отменить, поэтому мы попросим подтверждение.">
                  {couple && (
                    <ActionRow title="Расформировать пару" text="Пара будет удалена у вас обоих. Аккаунты останутся, и можно создать новую пару.">
                      <DissolveCouple />
                    </ActionRow>
                  )}
                  <ActionRow title="Удалить профиль" text="Профиль замораживается, а через 100 дней аккаунт и ваши личные данные удаляются навсегда. В течение этих 100 дней его можно восстановить, просто войдя снова. Партнёр сохранит общее пространство.">
                    <DeleteAccount />
                  </ActionRow>
                </Section>
              </>
            )}

            {shown === "app" && (
              <Section id="app" icon={Smartphone} title="Приложение" description="Где взять приложение, виджеты и как поделиться сайтом.">
                <AppSection />
              </Section>
            )}

            {shown === "about" && (
              <Section id="about" icon={Info} title="О Together" description="Версия, что изменилось в обновлениях и подсказки.">
                <AboutApp />
              </Section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
