"use client";

import { Moon } from "lucide-react";
import { Switch } from "@/components/ui/switch";

type Props = {
  enabled: boolean;
  from: number;
  to: number;
  onChange: (patch: { quiet_enabled?: boolean; quiet_from?: number; quiet_to?: number }) => void;
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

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
            <p className="font-medium">Тихие часы</p>
            <p className="text-sm text-ink-soft">В это время пуши не беспокоят. Напоминания, которые попали на тихие часы, не придут.</p>
          </div>
        </div>
        <Switch checked={enabled} onChange={(v) => onChange({ quiet_enabled: v })} label="Тихие часы" />
      </div>
      {enabled && (
        <div className="mt-3 flex flex-wrap items-center gap-4 pl-8">
          {select(from, "С", "quiet_from")}
          {select(to, "До", "quiet_to")}
        </div>
      )}
    </div>
  );
}
