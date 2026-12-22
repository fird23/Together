"use client";

import { formatHour } from "@/lib/clock-prefs";
import { Moon } from "lucide-react";
import { Switch } from "@/components/ui/switch";

import { tr } from "@/lib/i18n/tr";
type Props = {
  enabled: boolean;
  from: number;
  to: number;
  onChange: (patch: { quiet_enabled?: boolean; quiet_from?: number; quiet_to?: number }) => void;
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const hourLabel = (h: number) => formatHour(h);

/** Тихие часы: в это время пуши не приходят, а в колокольчике уведомления сохраняются. */
export function NotificationQuietHours({ enabled, from, to, onChange }: Props) {
  const select = (value: number, label: string, key: "quiet_from" | "quiet_to") => (
    <label className="flex items-center gap-2 text-sm text-ink-soft">
      {label}
      <select value={value} onChange={(e) => onChange({ [key]: Number(e.target.value) })} className="h-9 rounded-lg border border-sand-300 bg-paper px-2 text-ink">
        {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
      </select>
    </label>
  );
  return (
    <div className="border-t border-sand-100 pt-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <Moon className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
          <div>
            <p className="font-medium">{tr("notification-quiet-hours.1")}</p>
            <p className="text-sm text-ink-soft">{tr("notification-quiet-hours.2")}</p>
          </div>
        </div>
        <Switch checked={enabled} onChange={(v) => onChange({ quiet_enabled: v })} label={tr("notification-quiet-hours.1")} />
      </div>
      {enabled && (
        <div className="mt-3 flex flex-wrap items-center gap-4 pl-8">
          {select(from, tr("calendar-event-modal.15"), "quiet_from")}
          {select(to, tr("notification-quiet-hours.3"), "quiet_to")}
        </div>
      )}
    </div>
  );
}
