"use client";

import { useCallback, useState } from "react";
import { Illustration } from "@/components/ui/illustrations";
import { MoodIcon } from "@/components/mood/mood-icons";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { loadGratitudeOnDays } from "@/services/insights";
import { loadMoodsOnDays } from "@/services/moods";
import { listEvents } from "@/services/calendar";
import { expandEvents, eventsOnDay } from "@/utils/calendar";
import { addMonths, todayISO } from "@/utils/days";
import type { CalendarEvent } from "@/types";
import { useLoad } from "@/hooks/use-load";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
import { LoadingState } from "@/components/ui/spinner";
type Memory = {
  date: string;
  label: string;
  moods: { me?: string; partner?: string };
  gratitude: { who: string; text: string }[];
  events: CalendarEvent[];
};

const PERIODS: { months: number; label: string }[] = lazyI18n(() => ([
  { months: 1, label: tr("memories-card.1") }, { months: 3, label: tr("memories-card.2") }, { months: 6, label: tr("memories-card.3") },
  { months: 12, label: tr("memories-card.4") }, { months: 24, label: tr("memories-card.5") }, { months: 36, label: tr("memories-card.6") },
]));
const longDate = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** «В этот день»: что у вас было в этот же день месяц, полгода, год назад: настроение, благодарности и события. */
export function MemoriesCard() {
  const { couple, profile, partner } = useWorkspace();
  const [items, setItems] = useState<Memory[] | null>(null);

  const load = useCallback(async () => {
    if (!couple || !profile) return;
    const today = todayISO();
    const dates = PERIODS.map((p) => ({ date: addMonths(today, -p.months), label: p.label }));
    const days = dates.map((d) => d.date);
    const [moodRows, gratRows, events] = await Promise.all([
      loadMoodsOnDays(couple.id, days),
      loadGratitudeOnDays(couple.id, days),
      listEvents(couple.id, days[days.length - 1], days[0]).then((raw) => expandEvents(raw, days[days.length - 1], days[0])).catch(() => [] as CalendarEvent[]),
    ]);
    const result: Memory[] = [];
    for (const { date, label } of dates) {
      const mood = (uid?: string) => moodRows.find((m) => m.day === date && m.user_id === uid)?.mood;
      const gratitude = gratRows.filter((g) => g.day === date).map((g) => ({ who: g.user_id === profile.id ? tr("memories-card.7") : partner?.display_name ?? tr("couple-hero.7"), text: g.text }));
      const dayEvents = eventsOnDay(events, date);
      const moods = { me: mood(profile.id), partner: mood(partner?.id) };
      if (moods.me || moods.partner || gratitude.length || dayEvents.length) result.push({ date, label, moods, gratitude, events: dayEvents });
    }
    setItems(result);
  }, [couple, profile, partner]);
  useLoad(load);

  if (!couple || !profile) return null;
  const partnerName = partner?.display_name ?? tr("couple-hero.7");

  return (
    <section className="dashboard-card memories-card">
      {items === null ? (
        <LoadingState label={tr("memories-card.8")} />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center text-center text-sm text-ink-faint">
          <Illustration kind="gratitude" />
          <p className="max-w-sm">{tr("memories-card.9")}</p>
        </div>
      ) : (
        <ul className="memories-list">
          {items.map((m) => (
            <li key={m.date}>
              <p className="memories-when"><strong>{m.label}</strong><span>{longDate(m.date)}</span></p>
              {(m.moods.me || m.moods.partner) && (
                <div className="memories-moods">
                  {m.moods.me && <span><MoodIcon mood={m.moods.me} size={26} />{tr("memories-card.7")}</span>}
                  {m.moods.partner && <span><MoodIcon mood={m.moods.partner} size={26} />{partnerName}</span>}
                </div>
              )}
              {m.gratitude.map((g, i) => <p key={i} className="memories-text"><b>{g.who}:</b> {g.text}</p>)}
              {m.events.map((e) => <p key={`${e.id}:${e.start_day}`} className="memories-event">📅 {e.title}</p>)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
