/** Модель общего холста: объекты, цвета и геометрия (попадание пальца, границы, масштаб). Без обращений к базе и браузеру. */
export const BOARD_KINDS = ["sticky", "text", "rect", "ellipse", "pen", "arrow"] as const;
export type BoardKind = (typeof BOARD_KINDS)[number];

/** Цвета: `soft` заливает стикеры и фигуры, `ink` рисует линии, рисунки и текст. */
export const BOARD_COLORS = [
  { id: "yellow", soft: "#fff1a8", ink: "#b98400" },
  { id: "pink", soft: "#ffd0dc", ink: "#d6456b" },
  { id: "mint", soft: "#c9f0d8", ink: "#2a9d63" },
  { id: "sky", soft: "#cfe6fa", ink: "#2f7fc1" },
  { id: "lilac", soft: "#e0d6fa", ink: "#7b5cd0" },
  { id: "peach", soft: "#ffdcc0", ink: "#e07b2f" },
  { id: "white", soft: "#ffffff", ink: "#6b7280" },
  { id: "ink", soft: "#3b3548", ink: "#2b2733" },
] as const;
export const colorOf = (id: string) => BOARD_COLORS.find((c) => c.id === id) ?? BOARD_COLORS[0];
/** Цвет подписи на заливке: на тёмной заливке белый, на светлых тёмный. */
export const textOn = (id: string) => (id === "ink" ? "#ffffff" : "#2b2733");

export const MAX_ITEMS = 1500;
export const MAX_TEXT = 500;
export const MIN_SIZE = 40;
export const MAX_PEN_NUMBERS = 1200;

export type ItemData = {
  x: number; y: number; w: number; h: number; text: string; c: string;
  /** Рисунок: плоский список координат x0, y0, x1, y1… */
  pts: number[];
  /** Толщина линии рисунка и стрелки. */
  sw: number;
  /** Конец стрелки. */
  x2: number; y2: number;
  /** Размер шрифта текста. */
  fs: number;
};
export type BoardItem = { id: string; kind: BoardKind; data: ItemData; created_by: string; created_at: string };

export const isKind = (x: unknown): x is BoardKind => typeof x === "string" && (BOARD_KINDS as readonly string[]).includes(x);
const num = (x: unknown, min: number, max: number, fallback: number) => {
  const n = typeof x === "number" ? x : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const round = (n: number) => Math.round(n * 10) / 10;

export const DEFAULTS: Record<BoardKind, Partial<ItemData>> = {
  sticky: { w: 220, h: 200, c: "yellow" },
  text: { w: 280, h: 56, c: "ink", fs: 28 },
  rect: { w: 200, h: 130, c: "sky" },
  ellipse: { w: 200, h: 130, c: "pink" },
  pen: { c: "ink", sw: 5 },
  arrow: { c: "ink", sw: 5 },
};

/** Приводит данные объекта из базы к допустимому виду: лишнее отбрасывается, числа зажимаются в границы. */
export function cleanData(kind: BoardKind, raw: unknown): ItemData {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULTS[kind];
  const pts = (Array.isArray(r.pts) ? r.pts : []).slice(0, MAX_PEN_NUMBERS).map((n) => num(n, -1e6, 1e6, 0));
  return {
    x: round(num(r.x, -1e6, 1e6, 0)), y: round(num(r.y, -1e6, 1e6, 0)),
    w: round(num(r.w, MIN_SIZE, 4000, d.w ?? 200)), h: round(num(r.h, MIN_SIZE, 4000, d.h ?? 120)),
    text: typeof r.text === "string" ? r.text.slice(0, MAX_TEXT) : "",
    c: BOARD_COLORS.some((c) => c.id === r.c) ? (r.c as string) : (d.c ?? "ink"),
    pts: pts.length % 2 === 0 ? pts : pts.slice(0, -1),
    sw: num(r.sw, 2, 24, d.sw ?? 5),
    x2: round(num(r.x2, -1e6, 1e6, 0)), y2: round(num(r.y2, -1e6, 1e6, 0)),
    fs: num(r.fs, 14, 120, d.fs ?? 28),
  };
}

export type Box = { x: number; y: number; w: number; h: number };

/** Прямоугольник, в который помещается объект. */
export function itemBox(item: Pick<BoardItem, "kind" | "data">): Box {
  const d = item.data;
  if (item.kind === "pen") {
    if (d.pts.length < 2) return { x: d.x, y: d.y, w: 0, h: 0 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < d.pts.length; i += 2) { minX = Math.min(minX, d.pts[i]); maxX = Math.max(maxX, d.pts[i]); minY = Math.min(minY, d.pts[i + 1]); maxY = Math.max(maxY, d.pts[i + 1]); }
    const pad = d.sw / 2;
    return { x: minX - pad, y: minY - pad, w: maxX - minX + d.sw, h: maxY - minY + d.sw };
  }
  if (item.kind === "arrow") {
    const pad = d.sw + 6;
    return { x: Math.min(d.x, d.x2) - pad, y: Math.min(d.y, d.y2) - pad, w: Math.abs(d.x2 - d.x) + pad * 2, h: Math.abs(d.y2 - d.y) + pad * 2 };
  }
  return { x: d.x, y: d.y, w: d.w, h: d.h };
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Попадает ли точка (в координатах холста) в объект. `tol` это запас на неточность пальца. */
export function hitItem(item: Pick<BoardItem, "kind" | "data">, px: number, py: number, tol: number): boolean {
  const d = item.data;
  if (item.kind === "pen") {
    if (d.pts.length < 4) return d.pts.length === 2 && Math.hypot(px - d.pts[0], py - d.pts[1]) <= d.sw / 2 + tol;
    for (let i = 0; i + 3 < d.pts.length; i += 2) if (distToSegment(px, py, d.pts[i], d.pts[i + 1], d.pts[i + 2], d.pts[i + 3]) <= d.sw / 2 + tol) return true;
    return false;
  }
  if (item.kind === "arrow") return distToSegment(px, py, d.x, d.y, d.x2, d.y2) <= d.sw / 2 + tol + 4;
  const b = itemBox(item);
  if (item.kind === "ellipse") {
    const rx = b.w / 2 + tol, ry = b.h / 2 + tol;
    return ((px - (b.x + b.w / 2)) / rx) ** 2 + ((py - (b.y + b.h / 2)) / ry) ** 2 <= 1;
  }
  return px >= b.x - tol && px <= b.x + b.w + tol && py >= b.y - tol && py <= b.y + b.h + tol;
}

/** Верхний объект под точкой (рисуются по порядку, значит последний лежит выше) или null. */
export function pickItem<T extends Pick<BoardItem, "kind" | "data">>(items: T[], px: number, py: number, tol: number): T | null {
  for (let i = items.length - 1; i >= 0; i -= 1) if (hitItem(items[i], px, py, tol)) return items[i];
  return null;
}

/** Сдвиг объекта: у стрелки двигаются оба конца, у рисунка все точки. */
export function moveData(kind: BoardKind, d: ItemData, dx: number, dy: number): ItemData {
  if (kind === "pen") return { ...d, pts: d.pts.map((n, i) => round(n + (i % 2 === 0 ? dx : dy))) };
  if (kind === "arrow") return { ...d, x: round(d.x + dx), y: round(d.y + dy), x2: round(d.x2 + dx), y2: round(d.y2 + dy) };
  return { ...d, x: round(d.x + dx), y: round(d.y + dy) };
}

/** Убирает лишние точки рисунка: те, что ближе `minDist` к предыдущей. Первая и последняя остаются. */
export function thinPoints(pts: number[], minDist: number): number[] {
  if (pts.length <= 4) return pts;
  const out = [pts[0], pts[1]];
  for (let i = 2; i < pts.length - 2; i += 2) {
    if (Math.hypot(pts[i] - out[out.length - 2], pts[i + 1] - out[out.length - 1]) >= minDist) out.push(pts[i], pts[i + 1]);
  }
  out.push(pts[pts.length - 2], pts[pts.length - 1]);
  return out.map(round);
}

/** Вид холста: экранная точка = координата холста × k + (tx, ty). */
export type View = { tx: number; ty: number; k: number };
export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 3;
export const toWorld = (v: View, sx: number, sy: number) => ({ x: (sx - v.tx) / v.k, y: (sy - v.ty) / v.k });

/** Масштаб с центром в точке экрана: точка под пальцем остаётся на месте. */
export function zoomAt(v: View, sx: number, sy: number, factor: number): View {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.k * factor));
  const w = toWorld(v, sx, sy);
  return { k, tx: sx - w.x * k, ty: sy - w.y * k };
}

/** Вид, в который помещаются все объекты. Пустой холст возвращается к началу координат. */
export function fitView(boxes: Box[], width: number, height: number, pad = 60): View {
  if (boxes.length === 0 || width <= 0 || height <= 0) return { tx: width / 2, ty: height / 2, k: 1 };
  const minX = Math.min(...boxes.map((b) => b.x)), minY = Math.min(...boxes.map((b) => b.y));
  const maxX = Math.max(...boxes.map((b) => b.x + b.w)), maxY = Math.max(...boxes.map((b) => b.y + b.h));
  const k = Math.min(1.5, Math.max(MIN_ZOOM, Math.min((width - pad * 2) / Math.max(1, maxX - minX), (height - pad * 2) / Math.max(1, maxY - minY))));
  return { k, tx: width / 2 - ((minX + maxX) / 2) * k, ty: height / 2 - ((minY + maxY) / 2) * k };
}
