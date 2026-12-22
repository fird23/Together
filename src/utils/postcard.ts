/** Модель открытки: описание хранится в базе, картинка рисуется на устройстве по этому описанию. Без обращений к базе и браузеру. */
export const CARD_W = 1080;
export const CARD_H = 1350;
export const MAX_STICKERS = 30;
export const MAX_TEXT = 400;
export const MAX_SIGN = 40;

export const FONTS = ["serif", "hand", "sans"] as const;
export const SIZES = ["s", "m", "l"] as const;
export const ALIGNS = ["left", "center", "right"] as const;
export const SPOTS = ["top", "middle", "bottom"] as const;
export const PATTERNS = ["none", "dots", "hearts", "stars", "stripes", "checks", "waves"] as const;
export const FRAMES = ["none", "line", "double", "stitch"] as const;
export const STICKERS = ["heart", "star", "sparkle", "flower", "leaf", "moon", "sun", "snowflake", "tree", "gift"] as const;

export type CardFont = (typeof FONTS)[number];
export type CardSize = (typeof SIZES)[number];
export type CardAlign = (typeof ALIGNS)[number];
export type CardSpot = (typeof SPOTS)[number];
export type CardPattern = (typeof PATTERNS)[number];
export type CardFrame = (typeof FRAMES)[number];
export type StickerKind = (typeof STICKERS)[number];

export type Sticker = { k: StickerKind; x: number; y: number; s: number; r: number; c: string };
export type CardDesign = {
  v: 1; bg: string; pattern: CardPattern; frame: CardFrame;
  text: string; font: CardFont; size: CardSize; align: CardAlign; spot: CardSpot; color: string; sign: string;
  stickers: Sticker[];
};

/** Фоны: два цвета градиента и цвет текста по умолчанию (светлый на тёмном, тёмный на светлом). */
export const BACKGROUNDS: { id: string; from: string; to: string; ink: string; dark: boolean }[] = [
  { id: "rose", from: "#ffe3e8", to: "#ffc2cf", ink: "#7a2037", dark: false },
  { id: "peach", from: "#fff0e0", to: "#ffcfa8", ink: "#7a3a14", dark: false },
  { id: "sun", from: "#fff8d6", to: "#ffe27a", ink: "#6b4a06", dark: false },
  { id: "mint", from: "#e3f7ec", to: "#a9e2c4", ink: "#1d5a3b", dark: false },
  { id: "sky", from: "#e4f1fb", to: "#a9d1ef", ink: "#1f4a6e", dark: false },
  { id: "lilac", from: "#efe8fb", to: "#c9b8f0", ink: "#443072", dark: false },
  { id: "cream", from: "#fffaf0", to: "#f1e3c8", ink: "#4a3b28", dark: false },
  { id: "dusk", from: "#5b4b8a", to: "#e0708c", ink: "#ffffff", dark: true },
  { id: "night", from: "#1f2a52", to: "#4b3a7a", ink: "#fff6d8", dark: true },
  { id: "forest", from: "#1f5a45", to: "#5fa883", ink: "#f4fff2", dark: true },
];
export const COLORS = ["#e8647c", "#f2a65a", "#f5cf5b", "#7cc49a", "#6aaed6", "#9b86d6", "#ffffff", "#3b3340"];

const has = <T extends string>(list: readonly T[], x: unknown): x is T => typeof x === "string" && (list as readonly string[]).includes(x);
const num = (x: unknown, min: number, max: number, fallback: number) => {
  const n = typeof x === "number" ? x : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const hex = (x: unknown, fallback: string) => (typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : fallback);

export const backgroundOf = (id: string) => BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0];
export const blankCard = (sign = ""): CardDesign => ({
  v: 1, bg: "rose", pattern: "hearts", frame: "line", text: "", font: "hand", size: "m", align: "center", spot: "middle", color: "auto", sign: sign.slice(0, MAX_SIGN), stickers: [],
});

/** Приводит всё, что пришло из базы или из редактора, к допустимому виду: лишнее отбрасывается, числа зажимаются в границы. */
export function cleanDesign(raw: unknown): CardDesign {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const base = blankCard();
  const stickers = (Array.isArray(r.stickers) ? r.stickers : []).slice(0, MAX_STICKERS).flatMap((item): Sticker[] => {
    const s = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    if (!has(STICKERS, s.k)) return [];
    return [{ k: s.k, x: num(s.x, 0, 1, 0.5), y: num(s.y, 0, 1, 0.5), s: num(s.s, 0.4, 4, 1), r: num(s.r, -180, 180, 0), c: hex(s.c, COLORS[0]) }];
  });
  return {
    v: 1,
    bg: BACKGROUNDS.some((b) => b.id === r.bg) ? (r.bg as string) : base.bg,
    pattern: has(PATTERNS, r.pattern) ? r.pattern : base.pattern,
    frame: has(FRAMES, r.frame) ? r.frame : base.frame,
    text: typeof r.text === "string" ? r.text.slice(0, MAX_TEXT) : "",
    font: has(FONTS, r.font) ? r.font : base.font,
    size: has(SIZES, r.size) ? r.size : base.size,
    align: has(ALIGNS, r.align) ? r.align : base.align,
    spot: has(SPOTS, r.spot) ? r.spot : base.spot,
    color: r.color === "auto" ? "auto" : hex(r.color, "auto"),
    sign: typeof r.sign === "string" ? r.sign.slice(0, MAX_SIGN) : "",
    stickers,
  };
}

/** Есть ли что отправлять: хотя бы текст или одна наклейка. */
export const isCardEmpty = (d: CardDesign) => d.text.trim() === "" && d.stickers.length === 0;

/** Разбивает текст на строки по ширине. Слово длиннее строки переносится по буквам. `measure` возвращает ширину строки в пикселях. */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const attempt = line ? `${line} ${word}` : word;
      if (measure(attempt) <= maxWidth) { line = attempt; continue; }
      if (line) { lines.push(line); line = ""; }
      let rest = word;
      while (measure(rest) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line);
  }
  return lines;
}

/** Номер наклейки под точкой (x, y в долях открытки) или -1. Проверка с последней: верхняя наклейка выбирается первой. */
export function stickerAt(stickers: Sticker[], x: number, y: number): number {
  for (let i = stickers.length - 1; i >= 0; i -= 1) {
    const s = stickers[i];
    const radius = (STICKER_BASE * s.s * 0.62) / CARD_W;
    const dx = x - s.x, dy = (y - s.y) * (CARD_H / CARD_W);
    if (Math.hypot(dx, dy) <= Math.max(radius, 0.05)) return i;
  }
  return -1;
}
/** Размер наклейки при масштабе 1, в пикселях открытки. */
export const STICKER_BASE = 170;
