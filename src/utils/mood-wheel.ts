/**
 * Геометрия круга эмоций. Все размеры в процентах от стороны квадрата, в который вписан круг,
 * углы в градусах по часовой стрелке от верха.
 */
export const WHEEL = { baseRadius: 27.8, variantRadius: 42.2, centerSize: 23.3, baseSize: 15.6, variantSize: 12.8, maxSpan: 200, maxStep: 34 };

/** Угол базовой категории i из n: категории стоят по кругу, первая сверху. */
export const baseAngle = (i: number, n: number) => (i * 360) / n;

/** Углы оттенков: веером вокруг угла своей категории, но не шире maxSpan, чтобы кнопки не слипались. */
export function variantAngles(center: number, count: number): number[] {
  if (count <= 1) return [center];
  const step = Math.min(WHEEL.maxStep, WHEEL.maxSpan / (count - 1));
  return Array.from({ length: count }, (_, i) => center + (i - (count - 1) / 2) * step);
}

/** Точка на круге в процентах (x вправо, y вниз) относительно левого верхнего угла квадрата. */
export function polar(angleDeg: number, radiusPct: number): { x: number; y: number } {
  const a = (angleDeg * Math.PI) / 180;
  return { x: 50 + radiusPct * Math.sin(a), y: 50 - radiusPct * Math.cos(a) };
}
