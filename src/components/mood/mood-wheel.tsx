"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { MoodIcon } from "@/components/mood/mood-icons";
import { MOOD_WHEEL, moodOf, wheelCategoryOf } from "@/lib/moods";
import { RING, VIEW, baseAngle, baseRange, centroid, pop, sectorPath, subRange, subWidth } from "@/utils/mood-wheel";

const hue = (value: string) => ({ "--mood-hue": value }) as CSSProperties;
const at = (c: { x: number; y: number }, size: number): CSSProperties => ({ left: `${c.x}%`, top: `${c.y}%`, width: `${size}%` });

/**
 * Круг эмоций. Внутреннее кольцо: восемь базовых эмоций. Наведите или нажмите на одну, и сектор выступает вперёд,
 * а снаружи раскрываются её оттенки на дуге того же цвета. Остальные сектора притухают.
 * На телефоне быстрее всего жестом: коснитесь сектора, не отпуская проведите к оттенку (можно перейти и к другому сектору) и отпустите.
 * В центре видно название того, на что указываете. С клавиатуры: Tab, Enter, стрелки, Esc.
 */
export function MoodWheel({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ over: string | null; moved: boolean } | null>(null);
  const focusFirst = useRef(false);

  const n = MOOD_WHEEL.length;
  const activeIndex = MOOD_WHEEL.findIndex((c) => c.id === open);
  const active = activeIndex >= 0 ? MOOD_WHEEL[activeIndex] : undefined;
  const selectedCat = wheelCategoryOf(selected);
  const shownMood = moodOf(preview ?? (active ? active.face : selected));
  const shownLabel = preview ? shownMood?.label : active ? active.label : moodOf(selected)?.label;
  const centerHue = preview ? moodOf(preview)?.hue : active?.hue ?? moodOf(selected)?.hue;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setPreview(null); } };
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(null); setPreview(null); } };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [open]);

  useEffect(() => {
    if (open && focusFirst.current) {
      focusFirst.current = false;
      root.current?.querySelector<SVGElement>(".mw-sub")?.focus();
    }
  }, [open]);

  // Пока ведёте палец по кругу, страница не должна прокручиваться (touch-action у секторов SVG работает не везде)
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const block = (e: TouchEvent) => { if (drag.current && e.cancelable) e.preventDefault(); };
    el.addEventListener("touchmove", block, { passive: false });
    return () => el.removeEventListener("touchmove", block);
  }, []);

  const choose = (id: string) => { onSelect(id); setOpen(null); setPreview(null); };

  function pointerDown(e: ReactPointerEvent) {
    if (e.pointerType === "mouse") return; // мышью: наведение и щелчок
    const cat = (e.target as Element).closest<SVGElement>("[data-cat]")?.dataset.cat;
    if (!cat) return;
    drag.current = { over: null, moved: false };
    setOpen(cat);
    setPreview(null);
    if (e.pointerType === "touch" && "vibrate" in navigator) navigator.vibrate(8);
  }
  function pointerMove(e: ReactPointerEvent) {
    const d = drag.current;
    if (!d) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGElement>("[data-cat],[data-mood]");
    const mood = el?.dataset.mood ?? null;
    const cat = el?.dataset.cat;
    if (cat && cat !== open) { setOpen(cat); setPreview(null); d.over = null; return; } // перешли на другой сектор
    if (mood) d.moved = true;
    d.over = mood;
    setPreview(mood);
  }
  function pointerUp() {
    const d = drag.current;
    drag.current = null;
    if (d?.moved && d.over) choose(d.over);
  }

  function keyOnWedge(e: ReactKeyboardEvent<SVGElement>, id: string) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); focusFirst.current = true; setOpen(id); if (open === id) root.current?.querySelector<SVGElement>(".mw-sub")?.focus(); }
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const items = Array.from(root.current?.querySelectorAll<SVGElement>(".mw-base") ?? []);
      const i = items.indexOf(e.currentTarget);
      items[(i + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length]?.focus();
    }
  }
  function keyOnSub(e: ReactKeyboardEvent<SVGElement>, id: string) {
    const items = Array.from(root.current?.querySelectorAll<SVGElement>(".mw-sub") ?? []);
    const i = items.indexOf(e.currentTarget);
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(id); }
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === "Escape") { setOpen(null); setPreview(null); root.current?.querySelector<SVGElement>(`.mw-base[data-cat="${active?.id}"]`)?.focus(); }
  }

  const activeAngle = active ? baseAngle(activeIndex, n) : 0;
  return (
    <div ref={root} className={`mw ${open ? "is-open" : ""}`} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={() => { drag.current = null; }} onMouseLeave={() => setPreview(null)}>
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="mw-svg" role="group" aria-label="Выбор эмоции">
        {/* Подложка оттенков того же цвета, что и выбранная эмоция */}
        {active && <path className="mw-band" d={sectorPath(subRange(activeAngle, 0, active.moods.length)[0] - 3, subRange(activeAngle, active.moods.length - 1, active.moods.length)[1] + 3, RING.baseOut + 1, RING.subOut + 3)} style={hue(active.hue)} />}

        {MOOD_WHEEL.map((cat, i) => {
          const [a1, a2] = baseRange(i, n);
          const isActive = open === cat.id;
          const shift = isActive ? pop(baseAngle(i, n), 7) : { x: 0, y: 0 };
          return (
            <path
              key={cat.id} className={`mw-wedge mw-base ${isActive ? "is-active" : ""} ${selectedCat?.id === cat.id ? "is-selected" : ""}`}
              d={sectorPath(a1, a2, RING.baseIn, RING.baseOut)} data-cat={cat.id} style={{ ...hue(cat.hue), transform: `translate(${shift.x}px, ${shift.y}px)` }}
              tabIndex={0} role="button" aria-label={`${cat.label}${selectedCat?.id === cat.id ? " (выбрано)" : ""}. Открыть оттенки`} aria-expanded={isActive}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") { setOpen(cat.id); setPreview(null); } }}
              onClick={() => { if (!drag.current) setOpen(cat.id); }}
              onKeyDown={(e) => keyOnWedge(e, cat.id)}
            />
          );
        })}

        {active && active.moods.map((id, k) => {
          const [a1, a2] = subRange(activeAngle, k, active.moods.length);
          const m = moodOf(id)!;
          const mid = (a1 + a2) / 2;
          const shift = preview === id ? pop(mid, 6) : { x: 0, y: 0 };
          return (
            <path
              key={id} className={`mw-wedge mw-sub ${selected === id ? "is-selected" : ""} ${preview === id ? "is-hot" : ""}`}
              d={sectorPath(a1, a2, RING.subIn, RING.subOut)} data-mood={id} style={{ ...hue(active.hue), transform: `translate(${shift.x}px, ${shift.y}px)`, ["--i" as string]: k }}
              tabIndex={0} role="button" aria-label={m.label} aria-pressed={selected === id}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setPreview(id); }}
              onFocus={() => setPreview(id)} onBlur={() => setPreview(null)}
              onClick={() => choose(id)} onKeyDown={(e) => keyOnSub(e, id)}
            />
          );
        })}
      </svg>

      {/* Значки лежат поверх секторов и не перехватывают нажатия */}
      {MOOD_WHEEL.map((cat, i) => {
        const [a1, a2] = baseRange(i, n);
        const shift = open === cat.id ? pop(baseAngle(i, n), 7) : { x: 0, y: 0 };
        const c = centroid(a1, a2, RING.baseIn, RING.baseOut);
        return (
          <span key={cat.id} className={`mw-icon mw-icon-base ${open && open !== cat.id ? "is-dim" : ""}`} style={{ ...at({ x: c.x + (shift.x / VIEW) * 100, y: c.y + (shift.y / VIEW) * 100 }, 11), }} aria-hidden="true">
            <MoodIcon mood={cat.face} size={40} />
          </span>
        );
      })}
      {active && active.moods.map((id, k) => {
        const [a1, a2] = subRange(activeAngle, k, active.moods.length);
        const c = centroid(a1, a2, RING.subIn, RING.subOut);
        const shift = preview === id ? pop((a1 + a2) / 2, 6) : { x: 0, y: 0 };
        return (
          <span key={id} className={`mw-icon mw-icon-sub ${preview === id ? "is-hot" : ""}`} style={{ ...at({ x: c.x + (shift.x / VIEW) * 100, y: c.y + (shift.y / VIEW) * 100 }, Math.min(10.5, subWidth(active.moods.length) * 0.34)), ["--i" as string]: k } as CSSProperties} aria-hidden="true">
            <MoodIcon mood={id} size={36} />
          </span>
        );
      })}

      <button type="button" className="mw-center" style={{ ...hue(centerHue ?? "#8D97A6") }} aria-label={open ? "Закрыть оттенки" : "Выбранная эмоция"} onClick={() => { setOpen(null); setPreview(null); }}>
        {shownMood ? <span className="mw-face"><MoodIcon mood={shownMood.id} size={44} /></span> : <span className="mw-q" aria-hidden="true">?</span>}
        <span className="mw-center-label">{shownLabel ?? "Как вы сегодня?"}</span>
      </button>
    </div>
  );
}
