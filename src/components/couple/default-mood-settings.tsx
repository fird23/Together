"use client";

import { useState } from "react";
import { MOOD_GROUPS, moodsOfGroup, type MoodGroup } from "@/lib/moods";
import { getDefaultMoodIds, setDefaultMoodId } from "@/lib/mood-preference";
import { MoodIcon } from "@/components/mood/mood-icons";

type MoodDefaults = Record<MoodGroup, string>;
const GROUP_TONES: Record<MoodGroup, string> = {
  positive: "border-emerald-200 bg-emerald-50/60",
  neutral: "border-sky-200 bg-sky-50/60",
  negative: "border-rose-200 bg-rose-50/60",
};

/** Три независимых значения быстрого выбора — по одному для каждой группы настроения. */
export function DefaultMoodSettings() {
  // Страница настроек открывается только после входа, поэтому localStorage можно читать сразу, без лишней перерисовки
  const [defaults, setDefaults] = useState<MoodDefaults>(() => getDefaultMoodIds());

  const changeDefaultMood = (group: MoodGroup, id: string) => {
    setDefaults((current) => ({ ...current, [group]: id }));
    setDefaultMoodId(group, id);
  };

  return (
    <div className="space-y-4">
      <p className="max-w-xl text-sm text-ink-soft">
        Выберите, какая эмоция будет ставиться при обычном нажатии на каждую из трёх групп на главной. Долгое нажатие по-прежнему открывает полный список эмоций.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {MOOD_GROUPS.map((group) => {
          const options = moodsOfGroup(group.id);
          const selected = options.find((mood) => mood.id === defaults[group.id]) ?? options[0];
          return (
            <fieldset key={group.id} className={`min-w-0 rounded-2xl border p-3 ${GROUP_TONES[group.id]}`}>
              <legend className="px-1 text-sm font-semibold text-ink">{group.label}</legend>
              <div className="mb-3 flex min-h-16 items-center gap-3 rounded-xl bg-paper/80 p-3 shadow-sm">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-milk"><MoodIcon mood={selected.id} size={30} /></span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-faint">По умолчанию</span>
                  <strong className="block truncate text-sm text-ink">{selected.label}</strong>
                </span>
              </div>
              <label className="mb-1.5 block text-xs font-medium text-ink-soft" htmlFor={`default-mood-${group.id}`}>Эмоция</label>
              <select id={`default-mood-${group.id}`} value={defaults[group.id]} onChange={(event) => changeDefaultMood(group.id, event.target.value)} className="h-10 w-full rounded-control border border-sand-200 bg-paper px-2 text-sm text-ink outline-none focus:border-accent-600">
                {options.map((mood) => <option key={mood.id} value={mood.id}>{mood.emoji} {mood.label}</option>)}
              </select>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
