/**
 * Рисунок поверх фото. Штрихи хранятся в долях ширины рамки, поэтому один и тот же рисунок
 * получается и в окне редактора, и в итоговой картинке любого размера.
 */
export type Stroke = {
  color: string;
  /** Толщина линии в долях ширины рамки. */
  size: number;
  /** Ластик стирает ранее нарисованное, фото не трогает. */
  erase?: boolean;
  /** Точки в долях ширины рамки (по обеим осям). */
  points: { x: number; y: number }[];
};

export const DRAW_COLORS = ["#ffffff", "#111111", "#e5484d", "#f5a524", "#f7d046", "#30a46c", "#3e8ef7", "#9b5de5", "#ff7eb6"] as const;
export const SIZE_RANGE = { min: 0.004, max: 0.09, start: 0.02 };

/** Рисует штрихи на ctx. width: ширина холста в пикселях (к ней приведены доли). */
export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], width: number, height: number): void {
  if (strokes.length === 0) return;
  const layer = document.createElement("canvas");
  layer.width = Math.max(1, Math.round(width));
  layer.height = Math.max(1, Math.round(height));
  const l = layer.getContext("2d");
  if (!l) return;
  l.lineCap = "round";
  l.lineJoin = "round";
  for (const s of strokes) {
    if (s.points.length === 0) continue;
    l.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
    l.strokeStyle = s.color;
    l.fillStyle = s.color;
    const w = Math.max(1, s.size * width);
    l.lineWidth = w;
    if (s.points.length === 1) {
      const p = s.points[0];
      l.beginPath(); l.arc(p.x * width, p.y * width, w / 2, 0, Math.PI * 2); l.fill();
      continue;
    }
    l.beginPath();
    l.moveTo(s.points[0].x * width, s.points[0].y * width);
    for (let i = 1; i < s.points.length; i++) l.lineTo(s.points[i].x * width, s.points[i].y * width);
    l.stroke();
  }
  ctx.drawImage(layer, 0, 0, layer.width, layer.height, 0, 0, width, height);
}
