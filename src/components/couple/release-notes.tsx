import { Lightbulb } from "lucide-react";
import { kindLabel, localizeRelease, type ChangeKind, type Release } from "@/lib/changelog";
import { formatDateRu } from "@/utils/days";

import { tr } from "@/lib/i18n/tr";
const KIND_STYLE: Record<ChangeKind, string> = {
  new: "bg-accent-100 text-accent-700",
  improved: "bg-sand-100 text-ink-soft",
  fixed: "bg-sand-100 text-ink-soft",
};

/** Список версий с изменениями: общий вид для окна «Что нового» и истории в настройках. */
export function ReleaseNotes({ releases }: { releases: Release[] }) {
  return (
    <div className="space-y-7">
      {releases.map(localizeRelease).map((r) => (
        <article key={r.version}>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h3 className="font-serif text-lg font-semibold">{tr("release-notes.1", { version: r.version })}</h3>
            <span className="text-xs text-ink-faint">{formatDateRu(r.date)}</span>
          </div>
          <p className="mt-0.5 font-medium">{r.title}</p>
          {r.summary && <p className="mt-1 text-sm leading-relaxed text-ink-soft">{r.summary}</p>}
          <ul className="mt-3 space-y-2">
            {r.changes.map((c) => (
              <li key={c.text} className="flex items-start gap-2.5 text-sm leading-relaxed">
                <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${KIND_STYLE[c.kind]}`}>{kindLabel(c.kind)}</span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
          {r.tip && (
            <p className="mt-3 flex gap-2 rounded-xl bg-accent-50 px-3 py-2.5 text-sm leading-relaxed text-accent-700 ring-1 ring-accent-100">
              <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{r.tip}</span>
            </p>
          )}
        </article>
      ))}
    </div>
  );
}
