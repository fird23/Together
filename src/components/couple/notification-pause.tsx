"use client";

import { useEffect, useState } from "react";
import { BellOff, Moon, Sun, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isPaused, pauseLabel, pauseUntil, type PauseKind } from "@/utils/notification-time";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
type Props = {
  pausedUntil: string | null;
  timeZone: string;
  /** null — снять паузу. */
  onChange: (until: string | null) => void;
};

const OPTIONS: { kind: PauseKind; label: string; icon: typeof Clock }[] = lazyI18n(() => ([
  { kind: "hour", label: tr("notification-pause.1"), icon: Clock },
  { kind: "morning", label: tr("notification-pause.2"), icon: Sun },
  { kind: "day", label: tr("notification-pause.3"), icon: Moon },
]));

/** Пауза уведомлений одним нажатием. Уведомления за время паузы остаются в колокольчике, но не звонят. */
export function NotificationPause({ pausedUntil, timeZone, onChange }: Props) {
  // Время обновляем раз в полминуты, чтобы подпись и состояние паузы не устаревали
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const current = new Date(now);
  const paused = isPaused(pausedUntil, current);

  return (
    <div className="rounded-2xl bg-milk p-4">
      <div className="flex items-start gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-full ${paused ? "bg-accent-600 text-on-accent" : "bg-sand-200 text-ink-soft"}`}>
          <BellOff className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{paused ? tr("notification-pause.4") : tr("notification-pause.5")}</p>
          <p className="text-sm text-ink-soft">
            {paused && pausedUntil
              ? tr("notification-pause.6", { v: pauseLabel(pausedUntil, current, timeZone) })
              : tr("notification-pause.7")}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {paused ? (
          <Button size="sm" onClick={() => onChange(null)}>{tr("notification-pause.8")}</Button>
        ) : (
          OPTIONS.map(({ kind, label, icon: Icon }) => (
            <Button key={kind} variant="secondary" size="sm" onClick={() => onChange(pauseUntil(kind, new Date(), timeZone).toISOString())}>
              <Icon className="size-4" aria-hidden /> {label}
            </Button>
          ))
        )}
      </div>
    </div>
  );
}
