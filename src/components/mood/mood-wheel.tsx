"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { MoodIcon } from "@/components/mood/mood-icons";
import { MOOD_WHEEL, moodOf, wheelCategoryOf } from "@/lib/moods";
import { VIEW, baseAngle, baseRange, centroid, pop, sectorPath, wheelDragStep } from "@/utils/mood-wheel";

import { tr } from "@/lib/i18n/tr";
const hue = (value: string) => ({ "--mood-hue": value }) as CSSProperties;
const at = (c: { x: number; y: number }, size: number, dy = 0): CSSProperties => ({ left: `${c.x}%`, top: `${c.y + dy}%`, width: `${size}%` });

/**
 * Внешнее кольцо всегда поделено на 12 равных ячеек.
 * Оттенки активной эмоции занимают N подряд идущих ячеек (по центру её сектора),
 * остальные 12 − N остаются нейтральными. Поэтому у любой категории
 * на кольце ровно 12 ячеек, а ширина ячейки не зависит от числа эмоций.
 */
const SUB_CELLS = 12;
const SUB_STEP = 360 / SUB_CELLS;
const SUB_GAP = 1;
const SUB_ICON = SUB_STEP * 0.34;

/** Начало группы из count ячеек, отцентрованной на угле angle. */
const subStart = (angle: number, count: number) => angle - (count * SUB_STEP) / 2;

/** k-я ячейка группы: [a1, a2] с равномерным зазором. */
function subCell(angle: number, k: number, count: number): [number, number] {
  const a = subStart(angle, count) + k * SUB_STEP;
  return [a + SUB_GAP, a + SUB_STEP - SUB_GAP];
}

/**
 * Круг эмоций. Внутреннее кольцо: восемь базовых эмоций. Наведите или нажмите на одну, и сектор выступает вперёд,
 * а снаружи раскрываются её оттенки на дуге того же цвета. Остальные сектора притухают.
 * На телефоне быстрее всего жестом: коснитесь сектора, не отпуская ведите палец: над другим сектором раскрывается он, над оттенком тот подсвечивается; отпустите на оттенке, чтобы выбрать.
 * В центре видно название того, на что указываете. С клавиатуры: Tab, Enter, стрелки, Esc.
 */
export function MoodWheel({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ over: string | null; moved: boolean; touch: boolean } | null>(null);
  const openRef = useRef<string | null>(null);
  const lastTick = useRef<string | null>(null);
  const focusFirst = useRef(false);
  // Касание, открывшее категорию, заканчивается «кликом» уже по новому оттенку под пальцем: его нужно игнорировать
  const ignoreClick = useRef(false);

  const n = MOOD_WHEEL.length;
  const activeIndex = MOOD_WHEEL.findIndex((c) => c.id === open);
  const active = activeIndex >= 0 ? MOOD_WHEEL[activeIndex] : undefined;
  const selectedCat = wheelCategoryOf(selected);
  const shownMood = moodOf(preview ?? (active ? active.face : selected));
  const shownLabel = preview ? shownMood?.label : active ? active.label : moodOf(selected)?.label;
  const centerHue = preview ? moodOf(preview)?.hue : active?.hue ?? moodOf(selected)?.hue;

  useEffect(() => { openRef.current = open; }, [open]);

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
    const el = (e.target as Element).closest<SVGElement>("[data-cat],[data-mood]");
    if (!el) return;
    const touch = e.pointerType === "touch";
    ignoreClick.current = true;
    // Нажатие сразу на оттенок тоже начинает жест: можно скользить между оттенками и отпустить на нужном
    if (el.dataset.mood) {
      drag.current = { over: el.dataset.mood, moved: true, touch };
      lastTick.current = el.dataset.mood;
      setPreview(el.dataset.mood);
    } else {
      drag.current = { over: null, moved: false, touch };
      lastTick.current = null;
      openRef.current = el.dataset.cat ?? null;
      setOpen(el.dataset.cat ?? null);
      setPreview(null);
    }
    if (touch && "vibrate" in navigator) navigator.vibrate(8);
  }
  function pointerMove(e: ReactPointerEvent) {
    const d = drag.current;
    if (!d) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGElement>("[data-cat],[data-mood]");
    const step = wheelDragStep(openRef.current, { cat: el?.dataset.cat, mood: el?.dataset.mood });
    d.over = step.over;
    if (step.moved) d.moved = true;
    setPreview(step.preview);
    if (step.open !== openRef.current) { openRef.current = step.open; setOpen(step.open); }
    // Лёгкий «щелчок» при переходе на новый сектор или оттенок
    const tick = step.over ?? step.open;
    if (tick && tick !== lastTick.current) { lastTick.current = tick; if (d.touch && "vibrate" in navigator) navigator.vibrate(4); }
  }
  function pointerUp() {
    const d = drag.current;
    drag.current = null;
    if (ignoreClick.current) window.setTimeout(() => { ignoreClick.current = false; }, 500);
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
  // Геометрия базового кольца остаётся постоянной: при раскрытии анимируем
  // всю группу целиком через transform, чтобы SVG-сектора не перескакивали.
  const baseRing = { baseIn: 76, baseOut: 190 };
  const subRing = { subIn: 118, subOut: 196 };
  return (
    <div ref={root} className={`mw ${open ? "is-open" : ""}`} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={() => { drag.current = null; }} onMouseLeave={() => setPreview(null)}>
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="mw-svg" role="group" aria-label={tr("mood-wheel.1")}>
        {/* Подложка оттенков того же цвета, что и выбранная эмоция */}
        {active && <path className="mw-band" d={sectorPath(subCell(activeAngle, 0, active.moods.length)[0] - 3, subCell(activeAngle, active.moods.length - 1, active.moods.length)[1] + 3, baseRing.baseOut + 1, subRing.subOut + 3)} style={hue(active.hue)} />}

        <g className={`mw-base-ring ${open ? "is-compact" : ""}`}>
          {MOOD_WHEEL.map((cat, i) => {
            const [a1, a2] = baseRange(i, n);
            const isActive = open === cat.id;
            const shift = isActive ? pop(baseAngle(i, n), 7) : { x: 0, y: 0 };
            return (
              <path
                key={cat.id} className={`mw-wedge mw-base ${isActive ? "is-active" : ""} ${selectedCat?.id === cat.id ? "is-selected" : ""}`}
                d={sectorPath(a1, a2, baseRing.baseIn, baseRing.baseOut)} data-cat={cat.id} style={{ ...hue(cat.hue), transform: `translate(${shift.x}px, ${shift.y}px)` }}
                tabIndex={0} role="button" aria-label={`${cat.label}${selectedCat?.id === cat.id ? tr("mood-wheel.3") : ""}${tr("mood-wheel.2")}`} aria-expanded={isActive}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") { setOpen(cat.id); setPreview(null); } }}
                onClick={() => { if (!drag.current) setOpen(cat.id); }}
                onKeyDown={(e) => keyOnWedge(e, cat.id)}
              />
            );
          })}
        </g>

        {active && (() => {
          // Внешнее кольцо всегда из 12 ячеек: оттенки занимают первые N,
          // свободный остаток дуги добиваем нейтральными ячейками того же размера.
          const count = active.moods.length;
          const freeStart = subStart(activeAngle, count) + count * SUB_STEP;
          const placeholderCount = Math.max(0, SUB_CELLS - count);
          return Array.from({ length: placeholderCount }, (_, i) => {
            const a1 = freeStart + i * SUB_STEP + SUB_GAP;
            const a2 = freeStart + (i + 1) * SUB_STEP - SUB_GAP;
            return <path key={`empty-${i}`} className="mw-placeholder" d={sectorPath(a1, a2, subRing.subIn, subRing.subOut)} />;
          });
        })()}

        {active && active.moods.map((id, k) => {
          const [a1, a2] = subCell(activeAngle, k, active.moods.length);
          const m = moodOf(id)!;
          const mid = (a1 + a2) / 2;
          const shift = preview === id ? pop(mid, 6) : { x: 0, y: 0 };
          return (
            <path
              key={id} className={`mw-wedge mw-sub ${selected === id ? "is-selected" : ""} ${preview === id ? "is-hot" : ""}`}
              d={sectorPath(a1, a2, subRing.subIn, subRing.subOut)} data-mood={id} style={{ ...hue(active.hue), transform: `translate(${shift.x}px, ${shift.y}px)`, ["--i" as string]: k }}
              tabIndex={0} role="button" aria-label={m.label} aria-pressed={selected === id}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setPreview(id); }}
              onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setPreview(id); }} onBlur={() => setPreview(null)}
              onClick={() => { if (!ignoreClick.current) choose(id); }} onKeyDown={(e) => keyOnSub(e, id)}
            />
          );
        })}
      </svg>

      {/* Значки лежат поверх секторов и не перехватывают нажатия */}
      <div className={`mw-base-icons ${open ? "is-compact" : ""}`} aria-hidden="true">
        {MOOD_WHEEL.map((cat, i) => {
          const [a1, a2] = baseRange(i, n);
          const shift = open === cat.id ? pop(baseAngle(i, n), 7) : { x: 0, y: 0 };
          const c = centroid(a1, a2, baseRing.baseIn, baseRing.baseOut);
          return (
            <span key={cat.id} className={`mw-icon mw-icon-base ${open && open !== cat.id ? "is-dim" : ""}`} style={{ ...at({ x: c.x + (shift.x / VIEW) * 100, y: c.y + (shift.y / VIEW) * 100 }, open ? 12.5 : 11, open ? 0 : -1.8) }}>
              <MoodIcon mood={cat.face} size={44} />
              {!open && <span className="mw-label mw-label-base">{cat.label}</span>}
            </span>
          );
        })}
      </div>
      {active && active.moods.map((id, k) => {
        const [a1, a2] = subCell(activeAngle, k, active.moods.length);
        const c = centroid(a1, a2, subRing.subIn, subRing.subOut);
        const m = moodOf(id)!;
        const shift = preview === id ? pop((a1 + a2) / 2, 6) : { x: 0, y: 0 };
        return (
          <span key={id} className={`mw-icon mw-icon-sub ${preview === id ? "is-hot" : ""}`} style={{ ...at({ x: c.x + (shift.x / VIEW) * 100, y: c.y + (shift.y / VIEW) * 100 }, SUB_ICON, -2.4), ["--i" as string]: k } as CSSProperties} aria-hidden="true">
            <MoodIcon mood={id} size={34} />
            <span className="mw-label mw-label-sub">{m.label}</span>
          </span>
        );
      })}

      <button type="button" className={`mw-center ${open ? "is-compact" : ""}`} style={{ ...hue(centerHue ?? "#8D97A6") }} aria-label={open ? tr("mood-wheel.4") : tr("mood-wheel.5")} onClick={() => { setOpen(null); setPreview(null); }}>
        {shownMood ? <span className="mw-face"><MoodIcon mood={shownMood.id} size={44} /></span> : <span className="mw-q" aria-hidden="true">?</span>}
        <span className="mw-center-label">{shownLabel ?? tr("mood-selector.4")}</span>
      </button>
    </div>
  );
}