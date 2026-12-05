import { Check, Plus } from "lucide-react";

import { tr } from "@/lib/i18n/tr";
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 27, circ = 2 * Math.PI * r;
  const frac = total ? done / total : 0;
  return (
    <div className={`hb-ring ${total > 0 && done === total ? "is-complete" : ""}`} role="img" aria-label={tr("habit-rings.1", { done, total })}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} className="hb-ring-bg" />
        <circle cx="32" cy="32" r={r} className="hb-ring-fg" strokeDasharray={circ} strokeDashoffset={circ * (1 - frac)} transform="rotate(-90 32 32)" />
      </svg>
      <span>{done}<small>/{total}</small></span>
    </div>
  );
}

/** Кружок привычки с числом: кольцо показывает долю нормы, внутри плюс, проценты или галочка. */
export function NumRing({ frac, done }: { frac: number; done: boolean }) {
  const r = 19, circ = 2 * Math.PI * r;
  return (
    <>
      <svg className="num-ring" viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r={r} className="bg" />
        <circle cx="22" cy="22" r={r} className="fg" strokeDasharray={circ} strokeDashoffset={circ * (1 - frac)} transform="rotate(-90 22 22)" />
      </svg>
      {done ? <Check size={20} /> : frac > 0 ? <b>{Math.round(frac * 100)}%</b> : <Plus size={18} />}
    </>
  );
}
