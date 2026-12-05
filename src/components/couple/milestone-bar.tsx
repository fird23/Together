import { DAYS_FORMS, nextMilestone, pluralRu } from "@/utils/days";

import { tr } from "@/lib/i18n/tr";
/** Сколько осталось до ближайшей круглой даты или годовщины. */
export function MilestoneBar({ days }: { days: number }) {
  const { target, previous, remaining, label } = nextMilestone(days);
  const percent = Math.max(2, Math.min(100, ((days - previous) / (target - previous)) * 100));

  return (
    <div className="mt-8 w-full max-w-sm">
      <p className="text-sm text-ink">
        {tr("milestone-bar.1", { remaining, v: pluralRu(remaining, DAYS_FORMS), label })}
      </p>
      <div
        role="progressbar"
        aria-label={tr("milestone-bar.2", { label })}
        aria-valuemin={previous}
        aria-valuemax={target}
        aria-valuenow={days}
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-sand-200"
      >
        <div className="h-full rounded-full bg-accent-600 transition-[width] duration-700" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
