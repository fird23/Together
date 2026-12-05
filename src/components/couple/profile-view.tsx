"use client";

import { useState } from "react";
import { LogOut, Pencil, UserRound } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { TextField } from "@/components/ui/field";
import { AvatarPicker } from "@/components/couple/avatar-picker";
import { BirthdayForm } from "@/components/couple/birthday-form";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useValidatedForm } from "@/hooks/use-validated-form";
import { profileNameSchema } from "@/lib/validation";
import { setPartnerAlias, updateDisplayName } from "@/services/profile";
import { formatDateRu, todayISO } from "@/utils/days";
import { nextBirthday, parseBirthday, turningAge } from "@/utils/birthday";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const MONTHS = lazyI18n(() => ([tr("birthday-form.1"), tr("birthday-form.2"), tr("birthday-form.3"), tr("birthday-form.4"), tr("birthday-form.5"), tr("birthday-form.6"), tr("birthday-form.7"), tr("birthday-form.8"), tr("birthday-form.9"), tr("birthday-form.10"), tr("birthday-form.11"), tr("birthday-form.12")]));
/** «14 мая», а при известном годе и ближайшая дата: «через 12 дней, исполнится 31». */
function birthdayLine(iso: string | null | undefined): string | null {
  const b = parseBirthday(iso);
  if (!b || !iso) return null;
  const today = todayISO();
  const next = nextBirthday(iso, today);
  const age = turningAge(iso, today);
  const when = next ? (next.inDays === 0 ? tr("profile-view.1") : tr("profile-view.2", { inDays: next.inDays })) : "";
  return `${b.day} ${MONTHS[b.month - 1]}${when ? `, ${when}` : ""}${age ? tr("profile-view.3", { age }) : ""}`;
}

const joined = (iso: string) => formatDateRu(todayISO(new Date(iso)));

export function ProfileView() {
  const { profile, partner, session, couple, refresh, signOut } = useWorkspace();
  const [saved, setSaved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [alias, setAlias] = useState<string | null>(null); // null: поле не трогали, показываем текущее
  const [aliasPending, setAliasPending] = useState(false);
  const [aliasMsg, setAliasMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const { errors, formError, pending, handleSubmit } = useValidatedForm(profileNameSchema, async (data) => {
    setSaved(false);
    if (!session) return;
    await updateDisplayName(session.user.id, data.name);
    await refresh();
    setSaved(true);
  });

  if (!profile || !session) return null;

  const realName = partner?.real_name ?? partner?.display_name ?? "";
  const hasAlias = Boolean(partner && partner.display_name !== realName);
  const aliasValue = alias ?? (hasAlias ? (partner?.display_name ?? "") : "");

  async function saveAlias(next: string | null) {
    if (!partner) return;
    setAliasPending(true); setAliasMsg(null);
    try {
      await setPartnerAlias(session!.user.id, partner.id, next);
      await refresh();
      setAlias(null);
      setAliasMsg({ ok: true, text: next?.trim() ? tr("profile-view.4") : tr("profile-view.5") });
    } catch (e) {
      setAliasMsg({ ok: false, text: e instanceof Error ? e.message : tr("profile-view.6") });
    }
    setAliasPending(false);
  }

  async function logout() {
    setLeaving(true);
    await signOut(); // после выхода провайдер сам ведёт на главную
  }

  return (
    <div>
      <PageHeader title={tr("profile-view.7")} description={tr("profile-view.8")} />
      <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card padding="lg">
          <div className="flex items-center gap-4">
            <Avatar name={profile.display_name} src={profile.avatar_url} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-serif text-2xl font-semibold">{profile.display_name}</p>
              <p className="truncate text-ink-soft">{profile.email || session.user.email}</p>
              <p className="mt-1 text-sm text-ink-faint">{tr("profile-view.9", { v: joined(profile.created_at) })}</p>
            </div>
          </div>
          <div className="mt-6">
            <AvatarPicker userId={session.user.id} path={profile.avatar_url} />
          </div>
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4 border-t border-sand-200 pt-6">
            <TextField
              key={profile.display_name}
              name="name"
              label={tr("profile-view.10")}
              icon={UserRound}
              defaultValue={profile.display_name}
              autoComplete="given-name"
              error={errors.name}
              disabled={pending}
            />
            {formError && <Alert tone="error">{formError}</Alert>}
            {saved && !formError && <Alert tone="success">{tr("profile-view.11")}</Alert>}
            <Button type="submit" loading={pending}>
              {tr("profile-view.12")}
            </Button>
          </form>
          <BirthdayForm />
        </Card>

        <aside className="rounded-card bg-accent-50 p-6 ring-1 ring-accent-100 sm:p-7">
          <h2 className="font-serif text-xl font-semibold">{tr("invite-view.19")}</h2>
          {partner ? (
            <div className="mt-5 flex items-center gap-4">
              <Avatar name={partner.display_name} src={partner.avatar_url} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-serif text-xl font-semibold">{partner.display_name}</p>
                {hasAlias && <p className="truncate text-sm text-ink-soft">{tr("profile-view.13", { realName })}</p>}
                <p className="text-sm text-ink-soft">{tr("profile-view.9", { v: joined(partner.created_at) })}</p>
                {birthdayLine(partner.birthday) && <p className="text-sm text-ink-soft">{tr("profile-view.14", { v: birthdayLine(partner.birthday) })}</p>}
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <p className="leading-relaxed text-ink-soft">
                {couple ? tr("profile-view.15") : tr("profile-view.16")}
              </p>
              <ButtonLink href={couple ? "/dashboard" : "/couple"} variant="secondary" size="sm" className="mt-4">
                {couple ? tr("profile-view.17") : tr("profile-view.18")}
              </ButtonLink>
            </div>
          )}
          {partner && (
            <form
              className="mt-5 space-y-3 border-t border-accent-100 pt-5"
              onSubmit={(e) => { e.preventDefault(); void saveAlias(aliasValue); }}
            >
              <TextField
                name="partner-alias"
                label={tr("profile-view.19")}
                icon={Pencil}
                value={aliasValue}
                onChange={(e) => setAlias(e.target.value)}
                maxLength={40}
                placeholder={realName}
                disabled={aliasPending}
              />
              <p className="text-xs leading-relaxed text-ink-soft">{tr("profile-view.20")}</p>
              {aliasMsg && <Alert tone={aliasMsg.ok ? "success" : "error"}>{aliasMsg.text}</Alert>}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm" loading={aliasPending} disabled={!aliasValue.trim() || aliasValue.trim() === partner.display_name}>{tr("calendar-event-modal.26")}</Button>
                {hasAlias && <Button type="button" size="sm" variant="secondary" onClick={() => void saveAlias(null)} disabled={aliasPending}>{tr("profile-view.21")}</Button>}
              </div>
            </form>
          )}
        </aside>
      </div>

      <div className="mt-10 border-t border-sand-200 pt-6">
        <Button variant="secondary" onClick={logout} loading={leaving}>
          <LogOut className="size-4" aria-hidden /> {tr("profile-view.22")}
        </Button>
      </div>
    </div>
  );
}
