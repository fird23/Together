"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { Check, ChevronDown } from "lucide-react";
import { MOOD_GROUPS, moodOf, moodsOfGroup, type MoodGroup } from "@/lib/moods";
import { getDefaultMoodIds, setDefaultMoodId } from "@/lib/mood-preference";
import { MoodIcon } from "@/components/mood/mood-icons";
import { cn } from "@/utils/cn";

type MoodDefaults = Record<MoodGroup, string>;

const GROUP_STYLE: Record<MoodGroup, { accent: string; subtitle: string }> = {
  positive: { accent: "#269b70", subtitle: "Хорошее настроение" },
  neutral: { accent: "#5798c8", subtitle: "Спокойное состояние" },
  negative: { accent: "#d66e78", subtitle: "Сложные эмоции" },
};

/** Выбор эмоции по умолчанию для каждой группы на главной странице. */
export function DefaultMoodSettings() {
  const [defaults, setDefaults] = useState<MoodDefaults>(() => getDefaultMoodIds());
  const [openGroup, setOpenGroup] = useState<MoodGroup | null>(null);

  const choose = (group: MoodGroup, id: string) => {
    setDefaults((current) => ({ ...current, [group]: id }));
    setDefaultMoodId(group, id);
    setOpenGroup(null);
  };

  return (
    <div className="default-mood-settings">
      <p className="default-mood-description">
        Выберите эмоцию по умолчанию для каждой категории. Нажмите на карточку, чтобы открыть список и выбрать нужную эмоцию.
      </p>

      <div className="default-mood-groups">
        {MOOD_GROUPS.map((group) => {
          const style = GROUP_STYLE[group.id];
          const current = moodOf(defaults[group.id]);
          const open = openGroup === group.id;
          return (
            <section
              key={group.id}
              className={cn("default-mood-group", open && "is-open")}
              style={{ "--default-mood-accent": style.accent, "--mood-hue": current?.hue ?? style.accent } as CSSProperties}
              aria-label={group.label}
            >
              <button
                type="button"
                className="default-mood-trigger"
                onClick={() => setOpenGroup(open ? null : group.id)}
                aria-expanded={open}
              >
                <span className="default-mood-trigger-copy">
                  <span className="default-mood-trigger-title">{group.label}</span>
                  <span className="default-mood-trigger-subtitle">{style.subtitle}</span>
                </span>
                <span className="default-mood-trigger-current">
                  {current && <MoodIcon mood={current.id} size={34} />}
                  <span>{current?.label ?? "Не выбрано"}</span>
                  <ChevronDown size={17} className="default-mood-chevron" aria-hidden="true" />
                </span>
              </button>

              {open && (
                <div className="default-mood-options" role="listbox" aria-label={`Эмоции: ${group.label}`}>
                  {moodsOfGroup(group.id).map((mood) => {
                    const selected = defaults[group.id] === mood.id;
                    return (
                      <button
                        key={mood.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => choose(group.id, mood.id)}
                        className={cn("default-mood-option", selected && "is-selected")}
                        style={{ "--option-hue": mood.hue } as CSSProperties}
                      >
                        <MoodIcon mood={mood.id} size={32} />
                        <span className="default-mood-option-label">{mood.label}</span>
                        {selected && <Check className="default-mood-option-check" size={15} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
