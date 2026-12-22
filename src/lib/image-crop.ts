/**
 * Математика редактора фото. Окно обрезки (рамка) стоит на месте, а фото под ним можно двигать,
 * увеличивать и поворачивать. Все величины в пикселях экрана; центр рамки — начало координат.
 * Фото показывается так: сдвиг (ox, oy), поворот theta, увеличение s, центр фото в точке сдвига.
 * Одна и та же формула используется и для предпросмотра, и для итоговой картинки,
 * поэтому результат совпадает с тем, что видно в рамке.
 */
import { applyAdjust, isNeutral, type Adjust } from "@/lib/image-adjust";
import { drawStrokes, type Stroke } from "@/lib/image-draw";

export type Size = { w: number; h: number };
export type Point = { x: number; y: number };

export const toRad = (deg: number) => (deg * Math.PI) / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Направления осей фото (ширины и высоты) на экране при повороте theta. */
function axes(theta: number): [Point, Point] {
  const c = Math.cos(theta), s = Math.sin(theta);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

/** Насколько рамка выступает вдоль каждой из осей фото (половина проекции рамки). */
function reach(frame: Size, theta: number): [number, number] {
  const [u0, u1] = axes(theta);
  return [
    (frame.w / 2) * Math.abs(u0.x) + (frame.h / 2) * Math.abs(u0.y),
    (frame.w / 2) * Math.abs(u1.x) + (frame.h / 2) * Math.abs(u1.y),
  ];
}

/** Наименьшее увеличение, при котором рамка целиком лежит на фото (пустых краёв нет). */
export function minScale(img: Size, frame: Size, theta: number): number {
  const [r0, r1] = reach(frame, theta);
  return Math.max(r0 / (img.w / 2), r1 / (img.h / 2));
}

/** Возвращает сдвиг в допустимые пределы: фото не уезжает от краёв рамки. */
export function clampOffset(offset: Point, s: number, img: Size, frame: Size, theta: number): Point {
  const [u0, u1] = axes(theta);
  const [r0, r1] = reach(frame, theta);
  const lim0 = Math.max(0, (s * img.w) / 2 - r0);
  const lim1 = Math.max(0, (s * img.h) / 2 - r1);
  const a = clamp(offset.x * u0.x + offset.y * u0.y, -lim0, lim0);
  const b = clamp(offset.x * u1.x + offset.y * u1.y, -lim1, lim1);
  return { x: a * u0.x + b * u1.x, y: a * u0.y + b * u1.y };
}

export type CropView = { zoom: number; ox: number; oy: number; quarter: number; fine: number; flip?: boolean };
export const MAX_ZOOM = 6;
export const START_VIEW: CropView = { zoom: 1, ox: 0, oy: 0, quarter: 0, fine: 0 };

export const thetaOf = (v: Pick<CropView, "quarter" | "fine">) => toRad(v.quarter * 90 + v.fine);
export const scaleOf = (v: CropView, img: Size, frame: Size) => minScale(img, frame, thetaOf(v)) * v.zoom;

/** Приводит вид к допустимому: масштаб в пределах, фото не уходит от рамки. */
export function normalizeView(v: CropView, img: Size, frame: Size): CropView {
  const zoom = clamp(v.zoom, 1, MAX_ZOOM);
  const s = scaleOf({ ...v, zoom }, img, frame);
  const o = clampOffset({ x: v.ox, y: v.oy }, s, img, frame, thetaOf(v));
  return { ...v, zoom, ox: o.x, oy: o.y };
}

/**
 * Меняет масштаб так, чтобы точка под пальцем (about, от центра рамки) осталась на месте.
 */
export function zoomAbout(v: CropView, nextZoom: number, about: Point, img: Size, frame: Size): CropView {
  const s = scaleOf(v, img, frame);
  const zoom = clamp(nextZoom, 1, MAX_ZOOM);
  const s2 = scaleOf({ ...v, zoom }, img, frame);
  const k = s2 / s;
  return normalizeView({ ...v, zoom, ox: about.x - (about.x - v.ox) * k, oy: about.y - (about.y - v.oy) * k }, img, frame);
}

/** Поворот на 90°: рамка остаётся на месте, масштаб пересчитывается, фото остаётся в рамке. */
export function rotateQuarter(v: CropView, dir: 1 | -1, img: Size, frame: Size): CropView {
  return normalizeView({ ...v, quarter: (v.quarter + dir + 4) % 4, ox: 0, oy: 0 }, img, frame);
}

/** Итоговая картинка: рисует фото так же, как оно показано в рамке, и сохраняет JPEG. */
export type RenderExtras = { adjust?: Adjust; strokes?: Stroke[] };

export async function renderCrop(bitmap: ImageBitmap, v: CropView, frame: Size, out: Size, quality = 0.88, extras: RenderExtras = {}): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(out.w);
  canvas.height = Math.round(out.h);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const k = canvas.width / frame.w;
  const s = scaleOf(v, { w: bitmap.width, h: bitmap.height }, frame);
  ctx.fillStyle = "#ffffff"; // у PNG с прозрачностью фон будет белым, а не чёрным
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.translate(canvas.width / 2 + v.ox * k, canvas.height / 2 + v.oy * k);
  ctx.rotate(thetaOf(v));
  ctx.scale(s * k * (v.flip ? -1 : 1), s * k);
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Цвет считаем по пикселям, а не через ctx.filter: он есть не во всех браузерах
  if (extras.adjust && !isNeutral(extras.adjust)) {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyAdjust(pixels.data, extras.adjust);
    ctx.putImageData(pixels, 0, 0);
  }
  if (extras.strokes?.length) drawStrokes(ctx, extras.strokes, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("blob");
  return blob;
}
