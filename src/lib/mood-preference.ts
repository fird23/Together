import { moodOf, type MoodGroup } from "@/lib/moods";

export const DEFAULT_MOOD_STORAGE_KEY = "together-default-moods";
export const FALLBACK_MOOD_ID = "good";

type MoodDefaults = Record<MoodGroup, string>;
const FALLBACKS: MoodDefaults = { positive: "good", neutral: "calm", negative: "sad" };

export function getDefaultMoodId(group: MoodGroup): string {
  if (typeof window === "undefined") return FALLBACKS[group];
  try {
    const raw = localStorage.getItem(DEFAULT_MOOD_STORAGE_KEY);
    if (!raw) return FALLBACKS[group];
    const saved = JSON.parse(raw) as Partial<MoodDefaults>;
    const id = saved[group];
    const mood = typeof id === "string" ? moodOf(id) : undefined;
    return mood?.group === group ? mood.id : FALLBACKS[group];
  } catch { return FALLBACKS[group]; }
}

export function getDefaultMoodIds(): MoodDefaults {
  return { positive: getDefaultMoodId("positive"), neutral: getDefaultMoodId("neutral"), negative: getDefaultMoodId("negative") };
}

export function setDefaultMoodId(group: MoodGroup, id: string): void {
  const mood = moodOf(id);
  if (!mood || mood.group !== group || typeof window === "undefined") return;
  try { localStorage.setItem(DEFAULT_MOOD_STORAGE_KEY, JSON.stringify({ ...getDefaultMoodIds(), [group]: id })); }
  catch { /* localStorage may be unavailable */ }
}
