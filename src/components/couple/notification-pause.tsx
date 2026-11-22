"use client";

import { useEffect, useState } from "react";
import { BellOff, Moon, Sun, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isPaused, pauseLabel, pauseUntil, type PauseKind } from "@/utils/notification-time";

type Props = {
  pausedUntil: string | null;
  timeZone: string;
  /** null — снять паузу. */
  onChange: (until: string | null) => void;
};

const OPTIONS: { kind: PauseKind; label: string; icon: typeof Clock }[] = [
  { kind: "hour", label: "На час", icon: Clock },
  { kind: "morning", label: "До утра", icon: Sun },
  { kind: "day", label: "На сутки", icon: Moon },
];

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
          <p className="font-semibold">{paused ? "Уведомления на паузе" : "Не беспокоить"}</p>
          <p className="text-sm text-ink-soft">
            {paused && pausedUntil
              ? `Звонить не будем ${pauseLabel(pausedUntil, current, timeZone)}. Всё пропущенное останется в колокольчике.`
              : "Поставьте на паузу, если нужна тишина. Всё пропущенное останется в колокольчике."}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {paused ? (
          <Button size="sm" onClick={() => onChange(null)}>Вернуть уведомления</Button>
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
