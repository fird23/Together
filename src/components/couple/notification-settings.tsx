"use client";

import { formatHour } from "@/lib/clock-prefs";
import { useCallback, useState, type ReactNode } from "react";
import { AlarmClock, Bell, BellOff, CalendarDays, CalendarHeart, CalendarPlus, CheckCheck, EyeOff, Flame, Gift, HeartHandshake, Shapes, Images, LifeBuoy, ListChecks, Mailbox, MessagesSquare, PiggyBank, Smile, type LucideIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { statusCopy, usePush } from "@/components/notifications/use-push";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { errorText } from "@/lib/errors";
import { PREF_MIGRATION, defaultPrefs, getPrefs, savePrefs } from "@/services/notifications";
import { featureOn } from "@/utils/features";
import { getDefaultReminder, setDefaultReminder } from "@/utils/event-reminder";
import type { NotificationPrefs } from "@/types";
import { useLoad } from "@/hooks/use-load";
import { NotificationPause } from "@/components/couple/notification-pause";
import { NotificationQuietHours } from "@/components/couple/notification-quiet-hours";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";

const hours = Array.from({ length: 17 }, (_, i) => i + 7); // 7:00–23:00
const morningHours = Array.from({ length: 8 }, (_, i) => i + 5); // 5:00–12:00
const hourLabel = (h: number) => formatHour(h);
/** Напоминание «по умолчанию» для новых событий со временем, в минутах до начала. */
const DEFAULT_REMINDER_CHOICES = [null, 0, 10, 30, 60] as const;

/** Названия новых настроек для сообщения «не сохранилось» (до миграции 052 этих колонок нет). */
const SHARED_TITLE: Record<string, MessageKey> = {
  partner_talk: "notif.talk", partner_todos: "notif.todos", partner_gratitude: "notif.gratitude", partner_wishes: "notif.wishes",
  partner_album: "notif.album", partner_calendar: "notif.calendar", partner_cards: "notif.cards", partner_boards: "notif.boards", hide_previews: "notif.hide",
};

const selectClass = "h-10 rounded-lg border border-sand-300 bg-paper px-2.5 text-sm text-ink";

type ToggleKey = "habits" | "dates" | "events" | "event_reminders" | "partner_mood" | "partner_habits" | "support_replies" | "savings"
  | "partner_talk" | "partner_todos" | "partner_gratitude" | "partner_wishes" | "partner_album" | "partner_calendar" | "partner_cards" | "partner_boards" | "hide_previews";
type Row = { key: ToggleKey; icon: LucideIcon; title: string; text: string; hidden?: boolean; extra?: ReactNode };

/** Карточка-группа настроек: заголовок и строки с переключателями. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-sand-200 bg-paper">
      <h3 className="border-b border-sand-100 bg-milk/60 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">{title}</h3>
      <div className="divide-y divide-sand-100">{children}</div>
    </section>
  );
}

/** Настройки уведомлений: состояние этого устройства, тишина и то, о чём напоминать. */
export function NotificationSettings() {
  const { profile, couple } = useWorkspace();
  const push = usePush();
  const [prefs, setPrefs] = useState<NotificationPrefs>(defaultPrefs);
  const [prefsError, setPrefsError] = useState("");
  const [defaultReminder, setDefaultReminderState] = useState<number | null>(() => (typeof window === "undefined" ? null : getDefaultReminder()));

  const loadPrefs = useCallback(async () => {
    if (!profile) return;
    try { setPrefs(await getPrefs(profile.id)); } catch (e) { setPrefsError(errorText(e)); }
  }, [profile]);
  useLoad(loadPrefs);

  if (!profile) return null;
  const habitsOn = featureOn(couple, "habits");
  const { status } = push;
  const copy = statusCopy(status, push.native);
  const subscribed = status === "on";
  const actionable = status === "off";
  // Пока уведомления включены, карточку состояния не показываем: она нужна, только когда их нет или они недоступны
  const showStatus = status !== "on" && status !== "loading";

  /** Названия настроек для сообщения «не сохранилось» */
  const prefTitle = (key: keyof NotificationPrefs) => {
    if (key === "support_replies") return tr("notification-settings.11");
    if (key === "morning_hour") return tr("notification-settings.20");
    if (key === "savings") return tr("dashboard-view.31");
    if (SHARED_TITLE[key]) return tr(SHARED_TITLE[key]);
    if (key === "event_reminders") return tr("notif.eventReminders");
    if (key === "paused_until") return tr("notification-pause.5");
    return tr("notification-quiet-hours.1");
  };

  const change = (patch: Partial<NotificationPrefs>) => {
    const before = prefs;
    const next = { ...prefs, ...patch, timezone: defaultPrefs().timezone };
    // Если не сохранилось, возвращаем переключатель назад: экран не должен показывать то, чего нет на сервере
    const revert = (keys: string[]) => setPrefs((cur) => ({ ...cur, ...Object.fromEntries(keys.map((k) => [k, before[k as keyof NotificationPrefs]])) }) as NotificationPrefs);
    setPrefs(next);
    setPrefsError("");
    void savePrefs(profile.id, next)
      .then(({ unsaved }) => {
        if (!unsaved.length) return;
        revert(unsaved.filter((k) => k in patch));
        const names = unsaved.map(prefTitle).filter((v, i, all) => all.indexOf(v) === i).join(", ");
        const migrations = [...new Set(unsaved.map((k) => PREF_MIGRATION[k]).filter(Boolean))].join(", ");
        setPrefsError(tr("notifications.partial", { names, migrations }));
      })
      .catch((e) => { revert(Object.keys(patch)); setPrefsError(errorText(e)); });
  };

  const pickDefault = (value: string) => {
    const minutes = value === "none" ? null : Number(value);
    setDefaultReminderState(minutes);
    setDefaultReminder(minutes);
  };
  const reminderLabel = (m: number | null) =>
    m === null ? tr("notif.defaultReminder.none") : m === 0 ? tr("reminder.atStart") : m < 60 ? tr("reminder.beforeMin", { n: m }) : tr("reminder.beforeHour", { n: m / 60 });

  const reminders: Row[] = [
    {
      key: "event_reminders", icon: AlarmClock, title: tr("notif.eventReminders"), text: tr("notif.eventReminders.text"),
      extra: prefs.event_reminders && (
        <label className="mt-2.5 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          {tr("notif.defaultReminder")}
          <select value={defaultReminder === null ? "none" : String(defaultReminder)} onChange={(e) => pickDefault(e.target.value)} className={selectClass}>
            {DEFAULT_REMINDER_CHOICES.map((m) => <option key={String(m)} value={m === null ? "none" : String(m)}>{reminderLabel(m)}</option>)}
          </select>
          <span className="basis-full text-xs text-ink-faint">{tr("notif.defaultReminder.hint")}</span>
        </label>
      ),
    },
    {
      key: "habits", icon: Flame, title: tr("feature-settings.1"), text: tr("notification-settings.1"), hidden: !habitsOn,
      extra: prefs.habits && (
        <label className="mt-2.5 flex items-center gap-2 text-sm text-ink-soft">
          {tr("notification-settings.13")}
          <select value={prefs.habits_hour} onChange={(e) => change({ habits_hour: Number(e.target.value) })} className={selectClass}>
            {hours.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select>
        </label>
      ),
    },
    { key: "dates", icon: CalendarHeart, title: tr("notification-settings.2"), text: tr("notification-settings.3") },
    { key: "events", icon: CalendarDays, title: tr("notif.digest"), text: tr("notif.digest.text") },
  ];
  const partner: Row[] = [
    { key: "partner_mood", icon: Smile, title: tr("notification-settings.6"), text: tr("notification-settings.7") },
    { key: "savings", icon: PiggyBank, title: tr("dashboard-view.31"), text: tr("notification-settings.8") },
    { key: "partner_habits", icon: CheckCheck, title: tr("notification-settings.9"), text: tr("notification-settings.10"), hidden: !habitsOn },
  ];
  const shared: Row[] = [
    { key: "partner_talk", icon: MessagesSquare, title: tr("notif.talk"), text: tr("notif.talk.text"), hidden: !featureOn(couple, "talk") },
    { key: "partner_todos", icon: ListChecks, title: tr("notif.todos"), text: tr("notif.todos.text"), hidden: !featureOn(couple, "todos") },
    { key: "partner_gratitude", icon: HeartHandshake, title: tr("notif.gratitude"), text: tr("notif.gratitude.text"), hidden: !featureOn(couple, "gratitude") },
    { key: "partner_wishes", icon: Gift, title: tr("notif.wishes"), text: tr("notif.wishes.text"), hidden: !featureOn(couple, "wishlist") && !featureOn(couple, "watchlist") },
    { key: "partner_album", icon: Images, title: tr("notif.album"), text: tr("notif.album.text"), hidden: !featureOn(couple, "album") },
    { key: "partner_calendar", icon: CalendarPlus, title: tr("notif.calendar"), text: tr("notif.calendar.text") },
    { key: "partner_cards", icon: Mailbox, title: tr("notif.cards"), text: tr("notif.cards.text"), hidden: !featureOn(couple, "cards") },
    { key: "partner_boards", icon: Shapes, title: tr("notif.boards"), text: tr("notif.boards.text"), hidden: !featureOn(couple, "activity") },
  ];
  const privacy: Row[] = [
    { key: "hide_previews", icon: EyeOff, title: tr("notif.hide"), text: tr("notif.hide.text") },
  ];
  const other: Row[] = [
    { key: "support_replies", icon: LifeBuoy, title: tr("notification-settings.11"), text: tr("notification-settings.12") },
  ];

  const renderRows = (list: Row[]) =>
    list.filter((r) => !r.hidden).map(({ key, icon: Icon, title, text, extra }) => (
      <div key={key} className="flex items-start gap-3 px-4 py-3.5">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-sand-100 text-ink-soft" aria-hidden><Icon className="size-[18px]" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-ink-soft">{text}</p>
          {extra}
        </div>
        <Switch checked={Boolean(prefs[key])} onChange={(v) => change({ [key]: v } as Partial<NotificationPrefs>)} label={title} className="mt-1" />
      </div>
    ));

  const morningSelect = (prefs.dates || prefs.events) && (
    <label className="flex flex-wrap items-center gap-2 border-t border-sand-100 bg-milk/40 px-4 py-3 text-sm text-ink-soft">
      {tr("notification-settings.20")}
      <select value={prefs.morning_hour} onChange={(e) => change({ morning_hour: Number(e.target.value) })} className={selectClass}>
        {morningHours.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-4">
      {showStatus && (
        <div className="flex flex-col gap-4 rounded-2xl bg-milk p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sand-200 text-ink-soft">
              <BellOff className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-semibold">{copy.title || tr("notification-settings.15")}</p>
              <p className="text-sm text-ink-soft">{copy.text}</p>
            </div>
          </div>
          {actionable && (
            <div className="shrink-0">
              <Button size="sm" onClick={() => void push.enable()} loading={push.busy}><Bell className="size-4" aria-hidden /> {tr("notification-settings.18")}</Button>
            </div>
          )}
        </div>
      )}

      {push.error && <Alert tone="error">{push.error}</Alert>}
      {prefsError && <Alert tone="error">{prefsError}</Alert>}
      {push.info && !push.error && <Alert tone="success">{push.info}</Alert>}

      <section className="space-y-4 rounded-2xl border border-sand-200 bg-paper p-4">
        <NotificationPause pausedUntil={prefs.paused_until} timeZone={prefs.timezone} onChange={(until) => change({ paused_until: until })} />
        <NotificationQuietHours enabled={prefs.quiet_enabled} from={prefs.quiet_from} to={prefs.quiet_to} onChange={(patch) => change(patch)} />
      </section>

      <Group title={tr("notification-settings.19")}>
        {renderRows(reminders)}
        {morningSelect}
      </Group>

      <Group title={tr("notification-settings.21")}>{renderRows(partner)}</Group>

      <Group title={tr("notif.group.shared")}>{renderRows(shared)}</Group>

      <Group title={tr("notification-settings.22")}>{renderRows(other)}</Group>

      <Group title={tr("notif.group.privacy")}>{renderRows(privacy)}</Group>

      {subscribed && (
        <button type="button" onClick={() => void push.disable()} disabled={push.busy} className="text-sm text-ink-faint underline underline-offset-4 hover:text-ink disabled:opacity-50">
          {tr("notif.turnOffHere")}
        </button>
      )}
    </div>
  );
}
