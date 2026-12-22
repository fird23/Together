"use client";

import { cn } from "@/utils/cn";

/** Переключатель из нескольких вариантов в одну строку (как выбор языка и размера текста). */
export function Segmented<T extends string>({ name, label, options, value, onChange }: {
  name: string; label: string; options: { id: T; label: string }[]; value: T; onChange: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className={cn("grid gap-1 rounded-control bg-sand-100 p-1", options.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
        {options.map((o) => (
          <label key={o.id} className="relative cursor-pointer">
            <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="peer sr-only" />
            <span className="flex h-11 items-center justify-center rounded-[0.65rem] px-2 text-center text-sm font-medium text-ink-soft transition-colors hover:text-ink peer-checked:bg-paper peer-checked:text-ink peer-checked:shadow-soft peer-focus-visible:outline-2 peer-focus-visible:outline-accent-600">
              <span className="truncate">{o.label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
