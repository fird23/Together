/**
 * Геометрия круга эмоций, нарисованного секторами в квадрате 400×400.
 * Углы в градусах по часовой стрелке от верха; внутреннее кольцо хранит базовые эмоции, внешнее показывает оттенки выбранной.
 */
export const VIEW = 400;
export const CENTER = VIEW / 2;
export const RING = { baseIn: 72, baseOut: 128, subIn: 136, subOut: 196 } as const;
const GAP = 2; // зазор между соседними секторами, градусы

/** Угол середины базовой эмоции i из n: первая сверху. */
export const baseAngle = (i: number, n: number) => (i * 360) / n;

/** Ширина сектора одного оттенка: не больше 30°, а вся дуга оттенков не шире 170°. */
export const subWidth = (count: number) => Math.min(30, 170 / count);

/** Границы сектора оттенка k из count вокруг угла своей базовой эмоции. */
export function subRange(center: number, k: number, count: number): [number, number] {
  const w = subWidth(count);
  const start = center - (w * count) / 2 + k * w;
  return [start + GAP / 2, start + w - GAP / 2];
}

/** Границы сектора базовой эмоции i из n. */
export function baseRange(i: number, n: number): [number, number] {
  const half = 180 / n;
  const c = baseAngle(i, n);
  return [c - half + GAP / 2, c + half - GAP / 2];
}

const pt = (angle: number, r: number) => {
  const a = (angle * Math.PI) / 180;
  return [CENTER + r * Math.sin(a), CENTER - r * Math.cos(a)] as const;
};
const f = (n: number) => Math.round(n * 100) / 100;

/** Контур кольцевого сектора (для SVG-атрибута d). */
export function sectorPath(a1: number, a2: number, r1: number, r2: number): string {
  const large = a2 - a1 > 180 ? 1 : 0;
  const [x1, y1] = pt(a1, r2), [x2, y2] = pt(a2, r2), [x3, y3] = pt(a2, r1), [x4, y4] = pt(a1, r1);
  return `M${f(x1)} ${f(y1)}A${r2} ${r2} 0 ${large} 1 ${f(x2)} ${f(y2)}L${f(x3)} ${f(y3)}A${r1} ${r1} 0 ${large} 0 ${f(x4)} ${f(y4)}Z`;
}

/** Середина сектора в процентах стороны квадрата (x вправо, y вниз): сюда ставится значок. */
export function centroid(a1: number, a2: number, r1: number, r2: number): { x: number; y: number } {
  const [x, y] = pt((a1 + a2) / 2, (r1 + r2) / 2);
  return { x: (x / VIEW) * 100, y: (y / VIEW) * 100 };
}

/** Сдвиг сектора наружу вдоль его луча (в единицах квадрата): выбранный сектор «выступает». */
export function pop(angle: number, distance: number): { x: number; y: number } {
  const a = (angle * Math.PI) / 180;
  return { x: f(distance * Math.sin(a)), y: f(-distance * Math.cos(a)) };
}

/** Что под пальцем: категория, оттенок или ничего. */
export type WheelTarget = { cat?: string | null; mood?: string | null } | null;
export type WheelDrag = { open: string | null; preview: string | null; over: string | null; moved: boolean };

/**
 * Шаг жеста «коснулся и ведёшь палец по кругу». Над другой категорией раскрывается она (палец можно вести от сектора к сектору),
 * над оттенком он подсвечивается и выбирается при отпускании, над пустым местом подсветка пропадает, а раскрытая категория остаётся.
 */
export function wheelDragStep(open: string | null, target: WheelTarget): WheelDrag {
  if (target?.mood) return { open, preview: target.mood, over: target.mood, moved: true };
  if (target?.cat) return { open: target.cat, preview: null, over: null, moved: false };
  return { open, preview: null, over: null, moved: false };
}

