/**
 * Цветокоррекция фото. Те же функции, что в CSS-фильтрах (brightness, contrast, saturate, sepia, grayscale, hue-rotate),
 * поэтому предпросмотр на странице (CSS) и итоговая картинка (пиксели) выглядят одинаково, в том числе в браузерах,
 * где у canvas нет собственного filter (старый Safari).
 */
export type Adjust = { brightness: number; contrast: number; saturate: number; sepia: number; grayscale: number; hue: number };

export const NO_ADJUST: Adjust = { brightness: 1, contrast: 1, saturate: 1, sepia: 0, grayscale: 0, hue: 0 };

export const isNeutral = (a: Adjust) => (Object.keys(NO_ADJUST) as (keyof Adjust)[]).every((k) => Math.abs(a[k] - NO_ADJUST[k]) < 1e-6);

/** Строка для CSS-свойства filter. */
export function cssFilter(a: Adjust): string {
  const parts: string[] = [];
  if (a.brightness !== 1) parts.push(`brightness(${a.brightness})`);
  if (a.contrast !== 1) parts.push(`contrast(${a.contrast})`);
  if (a.saturate !== 1) parts.push(`saturate(${a.saturate})`);
  if (a.sepia !== 0) parts.push(`sepia(${a.sepia})`);
  if (a.grayscale !== 0) parts.push(`grayscale(${a.grayscale})`);
  if (a.hue !== 0) parts.push(`hue-rotate(${a.hue}deg)`);
  return parts.length ? parts.join(" ") : "none";
}

type Matrix = [number, number, number, number, number, number, number, number, number];
const saturateMatrix = (s: number): Matrix => [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s];
const sepiaMatrix = (a: number): Matrix => { const k = 1 - a; return [0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k]; };
const grayscaleMatrix = (g: number): Matrix => { const k = 1 - g; return [0.2126 + 0.7874 * k, 0.7152 - 0.7152 * k, 0.0722 - 0.0722 * k, 0.2126 - 0.2126 * k, 0.7152 + 0.2848 * k, 0.0722 - 0.0722 * k, 0.2126 - 0.2126 * k, 0.7152 - 0.7152 * k, 0.0722 + 0.9278 * k]; };
const hueMatrix = (deg: number): Matrix => {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return [0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072];
};
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Применяет коррекцию к пикселям (RGBA 0–255) на месте. Порядок шагов такой же, как в строке cssFilter. */
export function applyAdjust(data: Uint8ClampedArray, a: Adjust): void {
  if (isNeutral(a)) return;
  const steps: ((rgb: [number, number, number]) => void)[] = [];
  const matrix = (m: Matrix) => (p: [number, number, number]) => {
    const [r, g, b] = p;
    p[0] = clamp01(m[0] * r + m[1] * g + m[2] * b); p[1] = clamp01(m[3] * r + m[4] * g + m[5] * b); p[2] = clamp01(m[6] * r + m[7] * g + m[8] * b);
  };
  if (a.brightness !== 1) steps.push((p) => { p[0] = clamp01(p[0] * a.brightness); p[1] = clamp01(p[1] * a.brightness); p[2] = clamp01(p[2] * a.brightness); });
  if (a.contrast !== 1) steps.push((p) => { const c = a.contrast, off = 0.5 - 0.5 * c; p[0] = clamp01(c * p[0] + off); p[1] = clamp01(c * p[1] + off); p[2] = clamp01(c * p[2] + off); });
  if (a.saturate !== 1) steps.push(matrix(saturateMatrix(a.saturate)));
  if (a.sepia !== 0) steps.push(matrix(sepiaMatrix(a.sepia)));
  if (a.grayscale !== 0) steps.push(matrix(grayscaleMatrix(a.grayscale)));
  if (a.hue !== 0) steps.push(matrix(hueMatrix(a.hue)));
  const px: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    px[0] = data[i] / 255; px[1] = data[i + 1] / 255; px[2] = data[i + 2] / 255;
    for (const step of steps) step(px);
    data[i] = Math.round(px[0] * 255); data[i + 1] = Math.round(px[1] * 255); data[i + 2] = Math.round(px[2] * 255);
  }
}

export type FilterPreset = { id: string; adjust: Adjust };
/** Готовые образы. Подписи берутся из словаря по ключу editor.filter.<id>. */
export const FILTER_PRESETS: FilterPreset[] = [
  { id: "original", adjust: NO_ADJUST },
  { id: "warm", adjust: { ...NO_ADJUST, sepia: 0.22, saturate: 1.18, brightness: 1.04 } },
  { id: "cool", adjust: { ...NO_ADJUST, hue: -12, saturate: 1.1, brightness: 1.02, contrast: 1.04 } },
  { id: "vivid", adjust: { ...NO_ADJUST, saturate: 1.45, contrast: 1.12 } },
  { id: "soft", adjust: { ...NO_ADJUST, contrast: 0.88, brightness: 1.08, saturate: 0.92 } },
  { id: "drama", adjust: { ...NO_ADJUST, contrast: 1.3, brightness: 0.95, saturate: 1.1 } },
  { id: "vintage", adjust: { ...NO_ADJUST, sepia: 0.55, contrast: 0.95, saturate: 0.9, brightness: 1.03 } },
  { id: "mono", adjust: { ...NO_ADJUST, grayscale: 1, contrast: 1.08 } },
];
