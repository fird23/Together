import { cn } from "@/utils/cn";
import { tr } from "@/lib/i18n/tr";

/** Вращающееся кольцо: цвет берётся из текущей темы (или из текста, если задан className). */
export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={cn("animate-spin text-accent-600", className)}>
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity=".18" strokeWidth="3" />
      <path d="M21.5 12a9.5 9.5 0 0 0-9.5-9.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Единый индикатор «идёт загрузка»: кольцо и подпись. Замена обычной надписи «Загрузка…». */
export function LoadingState({ label, className }: { label?: string; className?: string }) {
  const text = label ?? tr("hero-photo-settings.18");
  return (
    <div role="status" aria-live="polite" className={cn("flex items-center gap-2.5 py-3 text-sm text-ink-soft", className)}>
      <Spinner />
      <span className="loading-label">{text}</span>
    </div>
  );
}
