import { Skeleton } from "@/components/ui/skeleton";
import { tr } from "@/lib/i18n/tr";

export type SkeletonKind = "list" | "grid" | "calendar" | "form" | "cards";

/** Заготовка страницы, пока она загружается: повторяет её общий вид, чтобы экран не «прыгал». */
export function PageSkeleton({ kind = "list" }: { kind?: SkeletonKind }) {
  return (
    <div aria-busy="true" aria-label={tr("dashboard-skeleton.1")} className="mx-auto max-w-4xl">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="mt-3 h-4 w-72 max-w-full" />
      {kind === "list" && (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-14 w-full rounded-2xl" />
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
        </div>
      )}
      {kind === "grid" && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-square w-full rounded-2xl" />)}
        </div>
      )}
      {kind === "calendar" && (
        <div className="mt-6">
          <Skeleton className="h-10 w-full rounded-xl" />
          <div className="mt-3 grid grid-cols-7 gap-1.5">{Array.from({ length: 35 }, (_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
        </div>
      )}
      {kind === "form" && (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
        </div>
      )}
      {kind === "cards" && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-40 w-full rounded-2xl" />)}
        </div>
      )}
    </div>
  );
}
