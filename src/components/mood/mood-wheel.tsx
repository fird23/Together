"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { Check } from "lucide-react";
import { MoodIcon } from "@/components/mood/mood-icons";
import { MOOD_WHEEL, moodOf, wheelCategoryOf } from "@/lib/moods";
import { WHEEL, baseAngle, polar, variantAngles } from "@/utils/mood-wheel";

const hue = (value: string) => ({ "--mood-hue": value }) as CSSProperties;
const place = (angle: number, radius: number, size: number): CSSProperties => {
  const p = polar(angle, radius);
  return { left: `${p.x}%`, top: `${p.y}%`, width: `${size}%` };
};

/**
 * Круг эмоций. По кругу стоят семь базовых эмоций; нажмите на одну, и снаружи кругом раскроются её оттенки.
 * Быстрее всего пальцем: коснитесь базовой эмоции, не отпуская проведите к нужному оттенку и отпустите.
 * В центре видно название того, на что указываете. На компьютере оттенки раскрываются при наведении.
 */
export function MoodWheel({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ moved: boolean; over: string | null } | null>(null);
  const justOpened = useRef(false);
  const focusFirst = useRef(false);

  const activeCat = MOOD_WHEEL.find((c) => c.id === open);
  const selectedCat = wheelCategoryOf(selected);
  const shown = moodOf(preview ?? (activeCat ? activeCat.face : selected));
  const shownLabel = preview ? shown?.label : activeCat ? activeCat.label : shown?.label;

  // Esc закрывает варианты, нажатие вне круга тоже
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setPreview(null); } };
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(null); setPreview(null); } };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [open]);

  // Открыли с клавиатуры: переводим фокус на первый оттенок
  useEffect(() => {
    if (open && focusFirst.current) {
      focusFirst.current = false;
      root.current?.querySelector<HTMLElement>(".mw-variant")?.focus();
    }
  }, [open]);

  const choose = (id: string) => { onSelect(id); setOpen(null); setPreview(null); };

  function downBase(e: ReactPointerEvent, id: string) {
    if (e.pointerType === "mouse") return; // мышью раскрываем при наведении и по клику
    justOpened.current = true;
    drag.current = { moved: false, over: null };
    setOpen(id);
    setPreview(null);
    if (e.pointerType === "touch" && typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(8);
  }
  function moveAny(e: ReactPointerEvent) {
    const d = drag.current;
    if (!d) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-mood]");
    const id = el?.dataset.mood ?? null;
    if (id) d.moved = true;
    d.over = id;
    setPreview(id);
  }
  function upAny() {
    const d = drag.current;
    drag.current = null;
    if (d?.moved && d.over) choose(d.over); // провели пальцем и отпустили на оттенке
  }

  function openFromClick(e: React.MouseEvent, id: string) {
    if (justOpened.current) { justOpened.current = false; return; } // это то же касание, что уже раскрыло оттенки
    if (e.detail === 0) focusFirst.current = true; // нажали Enter или пробел
    setOpen(id);
  }

  function keyInVariants(e: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(".mw-variant"));
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
  }

  const n = MOOD_WHEEL.length;
  return (
    <div ref={root} className={`mw ${open ? "is-open" : ""}`} onPointerMove={moveAny} onPointerUp={upAny} onPointerCancel={() => { drag.current = null; }} onMouseLeave={() => setPreview(null)}>
      {/* Центр: на что указываете, иначе выбранная эмоция */}
      <button type="button" className="mw-center" style={{ ...hue(shown?.hue ?? "#8D97A6"), ...place(0, 0, WHEEL.centerSize) }} aria-label={open ? "Закрыть варианты" : "Выбранная эмоция"} onClick={() => { setOpen(null); setPreview(null); }}>
        {shown ? <span className="mw-face"><MoodIcon mood={shown.id} size={44} /></span> : <span className="mw-q" aria-hidden="true">?</span>}
        <span className="mw-center-label">{shownLabel ?? "Как вы сегодня?"}</span>
      </button>

      {MOOD_WHEEL.map((cat, i) => {
        const active = open === cat.id;
        return (
          <button
            key={cat.id} type="button" className={`mw-b mw-base ${active ? "is-active" : ""} ${selectedCat?.id === cat.id ? "is-selected" : ""}`}
            style={{ ...hue(cat.hue), ...place(baseAngle(i, n), WHEEL.baseRadius, WHEEL.baseSize) }}
            aria-label={`${cat.label}${selectedCat?.id === cat.id ? " (выбрано)" : ""}. Открыть оттенки`} aria-expanded={active} title={cat.label}
            onPointerDown={(e) => downBase(e, cat.id)}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") { setOpen(cat.id); setPreview(null); } }}
            onClick={(e) => openFromClick(e, cat.id)}
          >
            <span className="mw-face" aria-hidden="true"><MoodIcon mood={cat.face} size={36} /></span>
          </button>
        );
      })}

      {activeCat && (
        <div className="mw-variants" role="group" aria-label={`Оттенки: ${activeCat.label}`} onKeyDown={keyInVariants}>
          {variantAngles(baseAngle(MOOD_WHEEL.indexOf(activeCat), n), activeCat.moods.length).map((angle, k) => {
            const id = activeCat.moods[k];
            const m = moodOf(id)!;
            return (
              <button
                key={id} type="button" data-mood={id} className={`mw-b mw-variant ${selected === id ? "is-selected" : ""} ${preview === id ? "is-hot" : ""}`}
                style={{ ...hue(m.hue), ...place(angle, WHEEL.variantRadius, WHEEL.variantSize), "--i": k } as CSSProperties}
                aria-label={m.label} aria-pressed={selected === id} title={m.label}
                onClick={() => choose(id)}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") setPreview(id); }}
                onFocus={() => setPreview(id)} onBlur={() => setPreview(null)}
              >
                <span className="mw-face" aria-hidden="true"><MoodIcon mood={id} size={34} /></span>
                {selected === id && <Check size={12} className="mw-check" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
