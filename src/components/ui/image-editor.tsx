"use client";

import { useEffect, useRef, useState } from "react";
import { Crop, Eraser, FlipHorizontal2, Pencil, RotateCcw, RotateCw, SlidersHorizontal, Trash2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { MAX_ZOOM, START_VIEW, normalizeView, renderCrop, rotateQuarter, scaleOf, thetaOf, zoomAbout, type CropView, type Point, type Size } from "@/lib/image-crop";
import { FILTER_PRESETS, NO_ADJUST, cssFilter, isNeutral, type Adjust } from "@/lib/image-adjust";
import { DRAW_COLORS, SIZE_RANGE, drawStrokes, type Stroke } from "@/lib/image-draw";
import { cn } from "@/utils/cn";
import { tr } from "@/lib/i18n/tr";
import { Spinner } from "@/components/ui/spinner";
import type { MessageKey } from "@/lib/i18n/messages";

export type CropAspect = { id: string; label: string; ratio: number };

type Props = {
  /** Файл, который редактируем. null: редактор закрыт. */
  file: File | null;
  title: string;
  /** "circle": рамка-круг для аватара. "rect": прямоугольная рамка. */
  shape: "circle" | "rect";
  /** Доступные пропорции рамки (первая выбрана сразу). */
  aspects: CropAspect[];
  /** Размер итоговой картинки в пикселях для выбранной пропорции. */
  outputFor: (ratio: number) => Size;
  onCancel: () => void;
  /** Сохраняет готовую картинку. Если бросает ошибку, она показывается в редакторе. */
  onSave: (blob: Blob) => Promise<void>;
};

/**
 * Редактор фото: двигайте фото под рамкой, меняйте масштаб (щипок, колесо или ползунок),
 * поворачивайте на 90° и выравнивайте горизонт. Фото не обрезается автоматически: в рамку попадает ровно то, что вы выбрали.
 */
export function ImageEditor(props: Props) {
  return (
    <Modal open={props.file !== null} onClose={props.onCancel} title={props.title} size="lg">
      {props.file && <EditorBody {...props} file={props.file} />}
    </Modal>
  );
}

const PAD = 14;
const MAX_FRAME_H = 360;
const zoomToSlider = (zoom: number) => Math.log(zoom) / Math.log(MAX_ZOOM);
const sliderToZoom = (t: number) => Math.exp(t * Math.log(MAX_ZOOM));

function EditorBody({ file, shape, aspects, outputFor, onCancel, onSave }: Props & { file: File }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [url, setUrl] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [stageW, setStageW] = useState(0);
  const [aspectId, setAspectId] = useState(aspects[0].id);
  const [view, setView] = useState<CropView>(START_VIEW);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"frame" | "color" | "draw">("frame");
  const [adjust, setAdjust] = useState<Adjust>(NO_ADJUST);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [tool, setTool] = useState<"brush" | "eraser">("brush");
  const [penColor, setPenColor] = useState<string>(DRAW_COLORS[2]);
  const [penSize, setPenSize] = useState(SIZE_RANGE.start);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const pointers = useRef(new Map<number, Point>());
  const pinchDist = useRef<number | null>(null);

  // Открываем фото: учитываем поворот с телефона (EXIF)
  useEffect(() => {
    let alive = true;
    let opened: ImageBitmap | null = null;
    const objectUrl = URL.createObjectURL(file);
    createImageBitmap(file, { imageOrientation: "from-image" })
      .then((b) => { if (alive) { opened = b; setUrl(objectUrl); setBitmap(b); } else b.close(); })
      .catch(() => { if (alive) setLoadFailed(true); });
    return () => { alive = false; opened?.close(); URL.revokeObjectURL(objectUrl); };
  }, [file]);

  // Ширина области редактирования
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageW(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [bitmap]);

  const ratio = aspects.find((a) => a.id === aspectId)?.ratio ?? 1;
  const available = Math.max((stageW || 300) - PAD * 2, 120);
  let fw = Math.min(available, 460);
  let fh = fw / ratio;
  if (fh > MAX_FRAME_H) { fh = MAX_FRAME_H; fw = fh * ratio; }
  const frame: Size = { w: fw, h: fh };
  const img: Size | null = bitmap ? { w: bitmap.width, h: bitmap.height } : null;
  const v = img ? normalizeView(view, img, frame) : view;
  const s = img ? scaleOf(v, img, frame) : 1;

  const update = (next: (cur: CropView) => CropView) => setView((cur) => next(img ? normalizeView(cur, img, frame) : cur));
  const zoomBy = (factor: number, about: Point = { x: 0, y: 0 }) => img && update((cur) => zoomAbout(cur, cur.zoom * factor, about, img, frame));

  // Колесо мыши: масштаб вокруг курсора (слушатель не пассивный, чтобы страница не прокручивалась)
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !img) return;
    const onWheel = (e: WheelEvent) => {
      if (tab !== "frame") return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const about = { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
      setView((cur) => zoomAbout(normalizeView(cur, img, frame), cur.zoom * Math.exp(-e.deltaY * 0.0018), about, img, frame));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [img, frame.w, frame.h, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Рисунок: перерисовываем при каждом новом штрихе и при смене размера рамки
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(fw * dpr);
    canvas.height = Math.round(fh * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawStrokes(ctx, strokes, canvas.width, canvas.height);
  }, [strokes, fw, fh, bitmap]);

  const toFrame = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.width };
  };
  function drawDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (tab !== "draw") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const point = toFrame(e);
    setStrokes((list) => [...list, { color: penColor, size: penSize, erase: tool === "eraser", points: [point] }]);
  }
  function drawMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const point = toFrame(e);
    setStrokes((list) => {
      const last = list[list.length - 1];
      return last ? [...list.slice(0, -1), { ...last, points: [...last.points, point] }] : list;
    });
  }
  const drawEnd = () => { drawing.current = false; };

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (tab !== "frame") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchDist.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !img || tab !== "frame") return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 1) {
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      update((c) => ({ ...c, ox: c.ox + dx, oy: c.oy + dy }));
    } else if (pointers.current.size === 2 && pinchDist.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const rect = e.currentTarget.getBoundingClientRect();
      const mid = { x: (a.x + b.x) / 2 - rect.left - rect.width / 2, y: (a.y + b.y) / 2 - rect.top - rect.height / 2 };
      const factor = dist / pinchDist.current;
      pinchDist.current = dist;
      update((c) => zoomAbout(c, c.zoom * factor, mid, img, frame));
    }
  }
  function onPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchDist.current = null;
  }
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (tab !== "frame") return;
    const step = 12;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) { e.preventDefault(); const [dx, dy] = moves[e.key]; update((c) => ({ ...c, ox: c.ox + dx, oy: c.oy + dy })); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomBy(1.12); }
    else if (e.key === "-") { e.preventDefault(); zoomBy(1 / 1.12); }
  }

  async function save() {
    if (!bitmap) return;
    setBusy(true);
    setError("");
    try {
      const blob = await renderCrop(bitmap, v, frame, outputFor(ratio), 0.88, { adjust, strokes });
      await onSave(blob);
    } catch (e) {
      setError(e instanceof Error && e.message && !["canvas", "blob"].includes(e.message) ? e.message : tr("editor.error"));
    } finally {
      setBusy(false);
    }
  }

  if (loadFailed) {
    return (
      <div className="mt-4 space-y-4">
        <Alert tone="error">{tr("avatar.3")}</Alert>
        <div className="flex justify-end"><Button variant="secondary" onClick={onCancel}>{tr("about-app.20")}</Button></div>
      </div>
    );
  }

  const stageH = fh + PAD * 2;
  return (
    <div className="mt-4 space-y-4">
      <p className="text-sm text-ink-soft">{tr("editor.hint")}</p>

      <div
        ref={stageRef}
        className="ie-stage"
        style={{ height: stageH }}
        tabIndex={0}
        role="group"
        aria-label={tr("editor.hint")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        {bitmap && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt=""
            draggable={false}
            className="ie-img"
            style={{ width: bitmap.width, height: bitmap.height, marginLeft: -bitmap.width / 2, marginTop: -bitmap.height / 2, transform: `translate(${v.ox}px, ${v.oy}px) rotate(${thetaOf(v)}rad) scale(${v.flip ? -s : s}, ${s})`, filter: cssFilter(adjust) }}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-sm text-white/80"><span className="flex items-center gap-2.5"><Spinner className="text-white" />{tr("editor.loading")}</span></div>
        )}
        <canvas ref={canvasRef} className={cn("ie-draw", tab === "draw" && "active")} style={{ width: fw, height: fh }} onPointerDown={drawDown} onPointerMove={drawMove} onPointerUp={drawEnd} onPointerCancel={drawEnd} aria-hidden />
        <div className={cn("ie-frame", shape === "circle" && "round")} style={{ width: fw, height: fh }} aria-hidden />
      </div>

      <div className="ie-tabs" role="tablist" aria-label={tr("editor.title.avatar")}>
        {([["frame", Crop, "editor.tab.frame"], ["color", SlidersHorizontal, "editor.tab.color"], ["draw", Pencil, "editor.tab.draw"]] as const).map(([id, Icon, key]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={cn(tab === id && "on")} onClick={() => setTab(id)}>
            <Icon className="size-4" aria-hidden /> {tr(key)}
          </button>
        ))}
      </div>

      {tab === "frame" && (
        <>
        {aspects.length > 1 && (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={tr("editor.aspect")}>
            {aspects.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={a.id === aspectId} onClick={() => setAspectId(a.id)}
                className={cn("h-9 rounded-full px-3.5 text-sm font-medium ring-1 transition-colors", a.id === aspectId ? "bg-accent-600 text-on-accent ring-accent-600" : "bg-paper text-ink-soft ring-sand-300 hover:bg-sand-100")}>
                {a.label}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-3">
          <label className="ie-row">
            <ZoomOut className="size-4 shrink-0 text-ink-faint" aria-hidden />
            <input type="range" min={0} max={1} step={0.005} value={zoomToSlider(v.zoom)} disabled={!img} aria-label={tr("editor.zoom")}
              onChange={(e) => img && update((cur) => zoomAbout(cur, sliderToZoom(Number(e.target.value)), { x: 0, y: 0 }, img, frame))} />
            <ZoomIn className="size-4 shrink-0 text-ink-faint" aria-hidden />
          </label>

          <div className="grid grid-cols-4 gap-2">
            <button type="button" className="ie-btn" disabled={!img} onClick={() => img && update((cur) => rotateQuarter(cur, -1, img, frame))} aria-label={tr("editor.rotateLeft")} title={tr("editor.rotateLeft")}><RotateCcw className="size-[18px]" aria-hidden /></button>
            <button type="button" className="ie-btn" disabled={!img} onClick={() => img && update((cur) => rotateQuarter(cur, 1, img, frame))} aria-label={tr("editor.rotateRight")} title={tr("editor.rotateRight")}><RotateCw className="size-[18px]" aria-hidden /></button>
            <button type="button" className={cn("ie-btn", v.flip && "on")} disabled={!img} onClick={() => update((cur) => ({ ...cur, flip: !cur.flip }))} aria-pressed={Boolean(v.flip)} aria-label={tr("editor.flip")} title={tr("editor.flip")}><FlipHorizontal2 className="size-[18px]" aria-hidden /></button>
            <button type="button" className="ie-btn" disabled={!img} onClick={() => setView(START_VIEW)} aria-label={tr("editor.reset")} title={tr("editor.reset")}><Undo2 className="size-[18px]" aria-hidden /></button>
          </div>

          <label className="ie-row">
            <span className="w-14 shrink-0 text-xs text-ink-faint">{tr("editor.straighten")}</span>
            <input type="range" min={-45} max={45} step={1} value={v.fine} disabled={!img} aria-label={tr("editor.straighten")}
              onChange={(e) => update((cur) => ({ ...cur, fine: Number(e.target.value) }))} />
            <output className="w-10 shrink-0 text-right text-xs tabular-nums text-ink-soft">{v.fine > 0 ? "+" : ""}{v.fine}°</output>
          </label>
        </div>
        </>
      )}

      {tab === "color" && (
        <div className="space-y-4">
          <div className="ie-presets" role="radiogroup" aria-label={tr("editor.tab.color")}>
            {FILTER_PRESETS.map((preset) => {
              const active = JSON.stringify(preset.adjust) === JSON.stringify(adjust);
              return (
                <button key={preset.id} type="button" role="radio" aria-checked={active} className={cn(active && "on")} onClick={() => setAdjust(preset.adjust)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {url && <img src={url} alt="" draggable={false} style={{ filter: cssFilter(preset.adjust) }} />}
                  <span>{tr(`editor.filter.${preset.id}` as MessageKey)}</span>
                </button>
              );
            })}
          </div>
          {([["brightness", "editor.brightness", 0.5, 1.5], ["contrast", "editor.contrast", 0.5, 1.5], ["saturate", "editor.saturation", 0, 2]] as const).map(([key, label, min, max]) => (
            <label key={key} className="ie-row">
              <span className="w-24 shrink-0 text-xs text-ink-faint">{tr(label)}</span>
              <input type="range" min={min} max={max} step={0.01} value={adjust[key]} aria-label={tr(label)} onChange={(e) => setAdjust((cur) => ({ ...cur, [key]: Number(e.target.value) }))} />
              <output className="w-10 shrink-0 text-right text-xs tabular-nums text-ink-soft">{Math.round((adjust[key] - 1) * 100) > 0 ? "+" : ""}{Math.round((adjust[key] - 1) * 100)}</output>
            </label>
          ))}
          <button type="button" className="text-sm font-medium text-accent-700 underline underline-offset-4 disabled:opacity-40" disabled={isNeutral(adjust)} onClick={() => setAdjust(NO_ADJUST)}>{tr("editor.colorReset")}</button>
        </div>
      )}

      {tab === "draw" && (
        <div className="space-y-4">
          <p className="text-sm text-ink-soft">{tr("editor.drawHint")}</p>
          <div className="grid grid-cols-4 gap-2">
            <button type="button" className={cn("ie-btn", tool === "brush" && "on")} aria-pressed={tool === "brush"} onClick={() => setTool("brush")} aria-label={tr("editor.brush")} title={tr("editor.brush")}><Pencil className="size-[18px]" aria-hidden /></button>
            <button type="button" className={cn("ie-btn", tool === "eraser" && "on")} aria-pressed={tool === "eraser"} onClick={() => setTool("eraser")} aria-label={tr("editor.eraser")} title={tr("editor.eraser")}><Eraser className="size-[18px]" aria-hidden /></button>
            <button type="button" className="ie-btn" disabled={strokes.length === 0} onClick={() => setStrokes((list) => list.slice(0, -1))} aria-label={tr("editor.undo")} title={tr("editor.undo")}><Undo2 className="size-[18px]" aria-hidden /></button>
            <button type="button" className="ie-btn" disabled={strokes.length === 0} onClick={() => setStrokes([])} aria-label={tr("editor.clear")} title={tr("editor.clear")}><Trash2 className="size-[18px]" aria-hidden /></button>
          </div>
          <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={tr("editor.penColor")}>
            {DRAW_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={penColor === c && tool === "brush"} aria-label={c} onClick={() => { setPenColor(c); setTool("brush"); }} className={cn("ie-swatch", penColor === c && tool === "brush" && "on")} style={{ background: c }} />
            ))}
          </div>
          <label className="ie-row">
            <span className="w-24 shrink-0 text-xs text-ink-faint">{tr("editor.penSize")}</span>
            <input type="range" min={SIZE_RANGE.min} max={SIZE_RANGE.max} step={0.002} value={penSize} aria-label={tr("editor.penSize")} onChange={(e) => setPenSize(Number(e.target.value))} />
            <span className="ie-dot" style={{ width: Math.max(6, penSize * 220), height: Math.max(6, penSize * 220), background: tool === "eraser" ? "var(--c-sand-300)" : penColor }} aria-hidden />
          </label>
        </div>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>{tr("avatar-picker.8")}</Button>
        <Button onClick={() => void save()} loading={busy} disabled={!img}>{tr("editor.save")}</Button>
      </div>
    </div>
  );
}
