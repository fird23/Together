"use client";

import { useCallback, useState } from "react";
import type { CSSProperties } from "react";
import { Check, Loader2 } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { loadMoodsForDay, saveMood } from "@/services/moods";
import { moodOf } from "@/lib/moods";
import { MoodIcon } from "@/components/mood/mood-icons";
import { MoodWheel } from "@/components/mood/mood-wheel";
import { useRealtime } from "@/hooks/use-realtime";
import type { MoodRow as Mood } from "@/services/moods";
import { useLoad } from "@/hooks/use-load";


const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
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
    if (!list) { setError("Не удалось загрузить настроение. Примените SQL-миграцию 005_mood.sql."); return; }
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
    if (!saved) setError("Не удалось сохранить отметку. Если выбрана новая эмоция, примените миграцию 033_mood_catalog.sql.");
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
          <strong>{choice?.label ?? (entry?.mood ? entry.mood : "Ещё не выбрано")}</strong>
          {entry?.note && <em title={entry.note}>{entry.note}</em>}
        </span>
      </div>
    );
  };

  return (
    <section className={`dashboard-card mood-selector-card ${compact ? "mood-selector-compact" : ""}`}>
      <div className="mood-pair">
        {renderPerson("Вы", myEntry)}
        {renderPerson(partner?.display_name ?? "Партнёр", entryOf(partner?.id))}
      </div>

      <p className="mood-question">Как вы сегодня?</p>
      <MoodWheel selected={selected} onSelect={setSelected} />
      <p className="mg-hint">Нажмите на эмоцию, затем выберите оттенок. Пальцем быстрее: коснитесь, проведите к оттенку и отпустите.</p>

      <div className="mood-note-action-row">
        <label className="sr-only" htmlFor="mood-note">Комментарий к настроению</label>
        <textarea
          id="mood-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={240}
          rows={1}
          placeholder="Комментарий…"
          className="mood-note-input"
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={!selected || saving || unchanged}
          className="mood-save"
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
          {unchanged ? "Сохранено" : "Сохранить"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
