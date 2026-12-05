import Link from "next/link";
import { Illustration, type IllustrationKind } from "@/components/ui/illustrations";

import { tr } from "@/lib/i18n/tr";
/** Заглушка для страницы, блок которой выключен в настройках пары. */
export function FeatureOff({ kind, title }: { kind: IllustrationKind; title: string }) {
  return (
    <div className="mx-auto max-w-md rounded-card bg-paper p-8 text-center shadow-soft ring-1 ring-sand-200">
      <Illustration kind={kind} className="mx-auto" />
      <p className="mt-3 font-semibold">{tr("feature-off.1", { title })}</p>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">{tr("feature-off.2")}</p>
      <Link href="/settings#features" className="mt-4 inline-block text-sm font-semibold text-accent-700 underline underline-offset-4">{tr("invite-view.18")}</Link>
    </div>
  );
}
