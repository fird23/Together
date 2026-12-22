"use client";

import { useCallback, useState } from "react";
import type { CSSProperties } from "react";
import { Check, Loader2 } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { loadMoodsForDay, saveMood } from "@/services/moods";
import { moodOf } from "@/lib/moods";
import { MoodIcon } from "@/components/mood/mood-icons";
import { MoodWheel } from "@/components/mood/mood-wheel";
import { AutoTextarea } from "@/components/ui/auto-textarea";
import { useRealtime } from "@/hooks/use-realtime";
import type { MoodRow as Mood } from "@/services/moods";
import { useLoad } from "@/hooks/use-load";


import { tr } from "@/lib/i18n/tr";
import { lastDbFailure } from "@/lib/errors";
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const MOOD_NOTE_MAX = 240;
const hueStyle = (hue: string) => ({ "--mood-hue": hue }) as CSSProperties;

export function MoodSelector({ compact = false }: { compact?: boolean }) {
  const { couple, profile, partner } = useWorkspace();
  const [rows, setRows] = useState<Mood[]>([]);
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const today = todayISO();

  const load = useCallback(async () => {
    if (!couple || !profile) return;
    const list = await loadMoodsForDay(couple.id, today);
    if (!list) { setError(lastDbFailure(tr("mood-selector.1"))); return; }
    setRows(list);
    const mine = list.find((r) => r.user_id === profile.id);
    setSelected(mine?.mood ?? "");
    setNote(mine?.note ?? "");
  }, [couple, profile, today]);

  useLoad(load);
  useRealtime("mood_entries", load, { filter: couple ? `couple_id=eq.${couple.id}` : undefined, enabled: Boolean(couple) });

  const save = async () => {
    if (!couple || !profile || !selected) return;
    setSaving(true); setError("");
    const saved = await saveMood(couple.id, profile.id, today, selected, note.trim() || null);
    if (!saved) setError(lastDbFailure(tr("mood-selector.2")));
    else await load();
    setSaving(false);
  };

  const entryOf = (id?: string) => rows.find((r) => r.user_id === id);
  const myEntry = entryOf(profile?.id);
  const unchanged = !!myEntry && myEntry.mood === selected && (myEntry.note ?? "") === note.trim();
  const renderPerson = (name: string, entry?: Mood) => {
    const choice = moodOf(entry?.mood);
    return (
      <div className={`mood-person ${choice ? "has-mood" : ""}`} style={choice ? hueStyle(choice.hue) : undefined}>
        <span className="mood-face" aria-hidden="true">{choice ? <MoodIcon mood={choice.id} size={30} /> : <span className="mood-face-empty">?</span>}</span>
        <span className="mood-person-copy">
          <small className="mood-person-name">{name}</small>
          <strong>{choice?.label ?? (entry?.mood ? entry.mood : tr("mood-selector.3"))}</strong>
          {entry?.note && <em>{entry.note}</em>}
        </span>
      </div>
    );
  };

  return (
    <section className={`dashboard-card mood-selector-card ${compact ? "mood-selector-compact" : ""}`}>
      <div className="mood-pair">
        {renderPerson(tr("memories-card.7"), myEntry)}
        {renderPerson(partner?.display_name ?? tr("couple-hero.7"), entryOf(partner?.id))}
      </div>

      <p className="mood-question">{tr("mood-selector.4")}</p>
      <MoodWheel selected={selected} onSelect={setSelected} />

      <div className="mood-note-action-row">
        <label className="sr-only" htmlFor="mood-note">{tr("mood-selector.5")}</label>
        <div className="mood-note-wrap">
          <AutoTextarea
            id="mood-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={MOOD_NOTE_MAX}
            rows={1}
            placeholder={tr("mood-selector.6")}
            className="mood-note-input"
          />
          {note.length >= 160 && <span className={`mood-note-count ${note.length >= MOOD_NOTE_MAX - 20 ? "near" : ""}`}>{tr("mood.counter", { n: note.length, max: MOOD_NOTE_MAX })}</span>}
        </div>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!selected || saving || unchanged}
          className="mood-save"
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
          {unchanged ? tr("gratitude-card.3") : tr("calendar-event-modal.26")}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
