/** Модель общего холста: объекты, цвета и геометрия (попадание пальца, границы, масштаб). Без обращений к базе и браузеру. */
export const BOARD_KINDS = ["sticky", "text", "rect", "ellipse", "pen", "arrow", "shape", "table", "frame"] as const;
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
  // Тёмный цвет на тёмной теме светлеет: переменная задаётся в стилях холста
  { id: "ink", soft: "#3b3548", ink: "var(--board-ink)" },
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
  /** Размер шрифта подписи. */
  fs: number;
  /** Стрелка: какие объекты она соединяет (пусто: конец свободный). */
  a: string; b: string;
  /** Фигура: вид («triangle», «star»…). */
  sh: string;
  /** Стрелка: 0 линия без наконечников, 1 наконечник на конце, 2 наконечники с обеих сторон. */
  hd: number;
  /** Таблица: число строк и столбцов и тексты ячеек по строкам. */
  rows: number; cols: number; cells: string[];
};
export type BoardItem = { id: string; kind: BoardKind; data: ItemData; created_by: string; created_at: string };

export const isKind = (x: unknown): x is BoardKind => typeof x === "string" && (BOARD_KINDS as readonly string[]).includes(x);
const num = (x: unknown, min: number, max: number, fallback: number) => {
  const n = typeof x === "number" ? x : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const round = (n: number) => Math.round(n * 10) / 10;

export const DEFAULTS: Record<BoardKind, Partial<ItemData>> = {
  sticky: { w: 220, h: 200, c: "yellow", fs: 22 },
  text: { w: 280, h: 56, c: "ink", fs: 28 },
  rect: { w: 200, h: 130, c: "sky", fs: 20 },
  ellipse: { w: 200, h: 130, c: "pink", fs: 20 },
  pen: { c: "ink", sw: 5 },
  arrow: { c: "ink", sw: 5 },
  shape: { w: 180, h: 140, c: "sky", fs: 20 },
  table: { w: 420, h: 150, c: "white", fs: 18 },
  frame: { w: 520, h: 340, c: "white", fs: 22 },
};

/** Фигуры из меню «Фигуры». У прямоугольника и овала свои виды объектов (так сделаны старые холсты), у остальных вид «shape». */
export const SHAPES = ["rect", "round", "ellipse", "circle", "triangle", "diamond", "hexagon", "star", "heart", "blockArrow"] as const;
export type ShapeId = (typeof SHAPES)[number];
export const MAX_TABLE_ROWS = 20;
export const MAX_TABLE_COLS = 10;

/** Приводит данные объекта из базы к допустимому виду: лишнее отбрасывается, числа зажимаются в границы. */
export function cleanData(kind: BoardKind, raw: unknown): ItemData {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULTS[kind];
  const rows = kind === "table" ? Math.round(num(r.rows, 1, MAX_TABLE_ROWS, 3)) : 1, cols = kind === "table" ? Math.round(num(r.cols, 1, MAX_TABLE_COLS, 3)) : 1;
  const pts = (Array.isArray(r.pts) ? r.pts : []).slice(0, MAX_PEN_NUMBERS).map((n) => num(n, -1e6, 1e6, 0));
  return {
    x: round(num(r.x, -1e6, 1e6, 0)), y: round(num(r.y, -1e6, 1e6, 0)),
    w: round(num(r.w, MIN_SIZE, 4000, d.w ?? 200)), h: round(num(r.h, MIN_SIZE, 4000, d.h ?? 120)),
    text: typeof r.text === "string" ? r.text.slice(0, MAX_TEXT) : "",
    c: BOARD_COLORS.some((c) => c.id === r.c) ? (r.c as string) : (d.c ?? "ink"),
    pts: pts.length % 2 === 0 ? pts : pts.slice(0, -1),
    sw: num(r.sw, 2, 24, d.sw ?? 5),
    x2: round(num(r.x2, -1e6, 1e6, 0)), y2: round(num(r.y2, -1e6, 1e6, 0)),
    fs: num(r.fs, 12, 120, d.fs ?? 28),
    a: typeof r.a === "string" ? r.a.slice(0, 40) : "",
    b: typeof r.b === "string" ? r.b.slice(0, 40) : "",
    sh: typeof r.sh === "string" && (SHAPES as readonly string[]).includes(r.sh) ? r.sh : "round",
    hd: Math.round(num(r.hd, 0, 2, 1)),
    rows, cols, cells: Array.from({ length: kind === "table" ? rows * cols : 0 }, (_, i) => (Array.isArray(r.cells) && typeof r.cells[i] === "string" ? (r.cells[i] as string).slice(0, 120) : "")),
  };
}

export type Box = { x: number; y: number; w: number; h: number };

/** Прямоугольник, в который помещается объект. */
export function itemBox(item: Pick<BoardItem, "kind" | "data">): Box {
  const d = item.data;
  if (item.kind === "frame") return { x: d.x, y: d.y - FRAME_TITLE, w: d.w, h: d.h + FRAME_TITLE };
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
  if (item.kind === "frame") {
    // Рамка выбирается за заголовок и за край, а внутри пустая: там лежат другие объекты
    const inTitle = px >= d.x - tol && px <= d.x + Math.min(d.w, 320) + tol && py >= d.y - FRAME_TITLE - tol && py <= d.y + tol;
    const band = 10 + tol;
    const outer = px >= d.x - band && px <= d.x + d.w + band && py >= d.y - band && py <= d.y + d.h + band;
    const inner = px > d.x + band && px < d.x + d.w - band && py > d.y + band && py < d.y + d.h - band;
    return inTitle || (outer && !inner);
  }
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

/** Объекты с подписью: у них меняется размер текста, и к ним можно прикреплять стрелки. */
/** Объекты с одной подписью: у них меняется размер текста. */
export const TEXT_KINDS: BoardKind[] = ["sticky", "text", "rect", "ellipse", "shape", "frame"];
/** К этим объектам прикрепляются стрелки. */
export const isConnectable = (kind: BoardKind) => ["sticky", "text", "rect", "ellipse", "shape"].includes(kind);
/** Заголовок рамки лежит над ней: на столько пикселей рамка выше своего прямоугольника. */
export const FRAME_TITLE = 36;

/** Размеры шрифта по шагам: кнопки «A−» и «A+» переходят к соседнему. */
export const FONT_STEPS = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 80, 100] as const;
export function stepFont(fs: number, direction: 1 | -1): number {
  if (direction > 0) return FONT_STEPS.find((s) => s > fs) ?? FONT_STEPS[FONT_STEPS.length - 1];
  return [...FONT_STEPS].reverse().find((s) => s < fs) ?? FONT_STEPS[0];
}

export type Point = { x: number; y: number };
const centerOf = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const ARROW_GAP = 5;

/** Точка на границе объекта, в которую упирается стрелка, идущая к `toward`. Для объекта без размера это его центр. */
export function anchorPoint(item: Pick<BoardItem, "kind" | "data">, toward: Point): Point {
  const box = itemBox(item);
  const c = centerOf(box);
  const vx = toward.x - c.x, vy = toward.y - c.y;
  const len = Math.hypot(vx, vy);
  if (len === 0 || box.w === 0 || box.h === 0) return c;
  const hw = box.w / 2, hh = box.h / 2;
  const t = item.kind === "ellipse" ? 1 / Math.sqrt((vx / hw) ** 2 + (vy / hh) ** 2) : Math.min(hw / Math.abs(vx || 1e-9), hh / Math.abs(vy || 1e-9));
  const edge = Math.min(1, t) * len; // не дальше самой цели
  const reach = Math.min(len, edge + ARROW_GAP);
  return { x: round(c.x + (vx / len) * reach), y: round(c.y + (vy / len) * reach) };
}

/**
 * Стрелки, привязанные к объектам, получают настоящие концы: они всегда на границе объектов и сами «ездят» за ними.
 * Если объект пропал, конец остаётся там, где был (свободный). Остальные объекты возвращаются как есть.
 */
export function resolveArrows<T extends BoardItem>(items: T[]): T[] {
  if (!items.some((i) => i.kind === "arrow" && (i.data.a || i.data.b))) return items;
  const byId = new Map(items.map((i) => [i.id, i]));
  const target = (id: string) => { const t = id ? byId.get(id) : undefined; return t && isConnectable(t.kind) ? t : undefined; };
  return items.map((item) => {
    if (item.kind !== "arrow" || (!item.data.a && !item.data.b)) return item;
    const A = target(item.data.a), B = target(item.data.b);
    const free1 = { x: item.data.x, y: item.data.y }, free2 = { x: item.data.x2, y: item.data.y2 };
    const start = A ? anchorPoint(A, B ? centerOf(itemBox(B)) : free2) : free1;
    const end = B ? anchorPoint(B, A ? centerOf(itemBox(A)) : free1) : free2;
    return { ...item, data: { ...item.data, x: start.x, y: start.y, x2: end.x, y2: end.y } };
  });
}

/** Стрелка со свободными концами в тех местах, где они сейчас на экране. */
export const freeArrowData = (resolved: ItemData): ItemData => ({ ...resolved, a: "", b: "" });

/** Объекты, которых касается прямоугольник выделения. Прикреплённые стрелки выбираются вместе с рамкой, как и обычные. */
export function itemsInRect(items: Pick<BoardItem, "id" | "kind" | "data">[], rect: Box): string[] {
  return items.filter((i) => {
    const b = itemBox(i);
    return b.x <= rect.x + rect.w && b.x + b.w >= rect.x && b.y <= rect.y + rect.h && b.y + b.h >= rect.y;
  }).map((i) => i.id);
}

/** Прямоугольник, охватывающий все объекты. */
export function unionBox(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  const minX = Math.min(...boxes.map((b) => b.x)), minY = Math.min(...boxes.map((b) => b.y));
  const maxX = Math.max(...boxes.map((b) => b.x + b.w)), maxY = Math.max(...boxes.map((b) => b.y + b.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** Прямоугольник по двум противоположным точкам. */
export const boxFrom = (p: Point, q: Point): Box => ({ x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(p.x - q.x), h: Math.abs(p.y - q.y) });

/** Как рисовать фигуру: готовая заливка по виду и размеру. Точки задают многоугольник, «d» это путь (сердце). */
export type ShapeGeometry = { kind: "rect"; rx: number } | { kind: "ellipse" } | { kind: "poly"; points: string } | { kind: "path"; d: string };

export function shapeGeometry(sh: string, b: Box): ShapeGeometry {
  const P = (fx: number, fy: number) => `${round(b.x + b.w * fx)},${round(b.y + b.h * fy)}`;
  switch (sh) {
    case "round": return { kind: "rect", rx: Math.min(b.w, b.h) * 0.28 };
    case "triangle": return { kind: "poly", points: [P(0.5, 0), P(1, 1), P(0, 1)].join(" ") };
    case "diamond": return { kind: "poly", points: [P(0.5, 0), P(1, 0.5), P(0.5, 1), P(0, 0.5)].join(" ") };
    case "hexagon": return { kind: "poly", points: [P(0.25, 0), P(0.75, 0), P(1, 0.5), P(0.75, 1), P(0.25, 1), P(0, 0.5)].join(" ") };
    case "blockArrow": return { kind: "poly", points: [P(0, 0.25), P(0.6, 0.25), P(0.6, 0), P(1, 0.5), P(0.6, 1), P(0.6, 0.75), P(0, 0.75)].join(" ") };
    case "star": {
      const pts: string[] = [];
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 0.5 : 0.22, a = -Math.PI / 2 + (i * Math.PI) / 5;
        pts.push(P(0.5 + r * Math.cos(a) * (1 / 1), 0.53 + r * Math.sin(a)));
      }
      return { kind: "poly", points: pts.join(" ") };
    }
    case "heart": {
      const X = (fx: number) => round(b.x + b.w * fx), Y = (fy: number) => round(b.y + b.h * fy);
      return { kind: "path", d: `M${X(0.5)} ${Y(0.92)} C${X(0.05)} ${Y(0.58)} ${X(-0.02)} ${Y(0.2)} ${X(0.25)} ${Y(0.1)} C${X(0.4)} ${Y(0.05)} ${X(0.5)} ${Y(0.16)} ${X(0.5)} ${Y(0.24)} C${X(0.5)} ${Y(0.16)} ${X(0.6)} ${Y(0.05)} ${X(0.75)} ${Y(0.1)} C${X(1.02)} ${Y(0.2)} ${X(0.95)} ${Y(0.58)} ${X(0.5)} ${Y(0.92)}Z` };
    }
    case "ellipse": case "circle": return { kind: "ellipse" };
    default: return { kind: "rect", rx: 10 };
  }
}

/** Номер ячейки таблицы под точкой (по строкам слева направо) или -1. */
export function tableCellAt(d: ItemData, px: number, py: number): number {
  if (px < d.x || py < d.y || px > d.x + d.w || py > d.y + d.h) return -1;
  const col = Math.min(d.cols - 1, Math.floor(((px - d.x) / d.w) * d.cols));
  const row = Math.min(d.rows - 1, Math.floor(((py - d.y) / d.h) * d.rows));
  return row * d.cols + col;
}

/** Добавляет или убирает строку или столбец. Размер ячейки не меняется: таблица растёт и сжимается. Последнюю строку и столбец убрать нельзя. */
export function resizeTable(d: ItemData, axis: "row" | "col", delta: 1 | -1): ItemData {
  const rows = d.rows + (axis === "row" ? delta : 0), cols = d.cols + (axis === "col" ? delta : 0);
  if (rows < 1 || cols < 1 || rows > MAX_TABLE_ROWS || cols > MAX_TABLE_COLS) return d;
  const cellW = d.w / d.cols, cellH = d.h / d.rows;
  const cells = Array.from({ length: rows * cols }, (_, i) => { const r = Math.floor(i / cols), c = i % cols; return r < d.rows && c < d.cols ? d.cells[r * d.cols + c] ?? "" : ""; });
  return { ...d, rows, cols, cells, w: round(cellW * cols), h: round(cellH * rows) };
}

/** Где поставить новую ветку: справа от родителя, под уже существующими ветками. `index` это сколько веток у родителя уже есть. */
export function childPosition(parent: Box, index: number, gap = 110): Point {
  return { x: round(parent.x + parent.w + gap), y: round(parent.y + index * (parent.h + 24)) };
}

/** Объекты, целиком лежащие внутри рамки: они едут вместе с ней. */
export function itemsInsideFrame(frame: Pick<BoardItem, "id" | "kind" | "data">, items: Pick<BoardItem, "id" | "kind" | "data">[]): string[] {
  const f = { x: frame.data.x, y: frame.data.y, w: frame.data.w, h: frame.data.h };
  return items.filter((i) => {
    if (i.id === frame.id || i.kind === "frame") return false;
    const b = itemBox(i);
    return b.x >= f.x && b.y >= f.y && b.x + b.w <= f.x + f.w && b.y + b.h <= f.y + f.h;
  }).map((i) => i.id);
}

