import { CARD_H, CARD_W, STICKER_BASE, backgroundOf, wrapLines, type CardDesign, type CardFont, type CardSize, type StickerKind } from "@/utils/postcard";

/** Шрифты берём системные: открытка выглядит одинаково при показе и при сохранении картинкой на этом устройстве. */
const FONT_STACKS: Record<CardFont, string> = {
  serif: 'Georgia, "Times New Roman", serif',
  hand: '"Segoe Script", "Bradley Hand", "Snell Roundhand", "Marker Felt", "Comic Sans MS", cursive',
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
};
const FONT_WEIGHT: Record<CardFont, string> = { serif: "italic 600", hand: "400", sans: "600" };
const SIZE_PX: Record<CardSize, number> = { s: 58, m: 78, l: 106 };
const MARGIN = 150;

type Ctx = CanvasRenderingContext2D;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function heartPath(ctx: Ctx, cx: number, cy: number, size: number) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, 0.9);
  ctx.bezierCurveTo(-1.2, 0, -1, -0.9, 0, -0.35);
  ctx.bezierCurveTo(1, -0.9, 1.2, 0, 0, 0.9);
  ctx.restore();
}

function starPath(ctx: Ctx, cx: number, cy: number, outer: number, inner: number, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / points;
    const px = cx + Math.cos(angle) * radius, py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawPattern(ctx: Ctx, d: CardDesign, color: string) {
  if (d.pattern === "none") return;
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = color; ctx.strokeStyle = color;
  const step = 96;
  if (d.pattern === "stripes") {
    ctx.lineWidth = 18;
    for (let i = -CARD_H; i < CARD_W; i += 72) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + CARD_H, CARD_H); ctx.stroke(); }
  } else if (d.pattern === "waves") {
    ctx.lineWidth = 7;
    for (let y = 40; y < CARD_H; y += 70) {
      ctx.beginPath();
      for (let x = 0; x <= CARD_W; x += 12) { const wy = y + Math.sin(x / 38) * 14; if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy); }
      ctx.stroke();
    }
  } else {
    for (let row = 0, y = 48; y < CARD_H + step; row += 1, y += step) {
      for (let col = 0, x = row % 2 ? step / 2 : 0; x < CARD_W + step; col += 1, x += step) {
        if (d.pattern === "dots") { ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); }
        else if (d.pattern === "hearts") { heartPath(ctx, x, y, 19); ctx.fill(); }
        else if (d.pattern === "stars") { starPath(ctx, x, y, 17, 7.5); ctx.fill(); }
        else if (d.pattern === "checks" && (row + col) % 2 === 0) ctx.fillRect(x - step / 2, y - step / 2, step, step);
      }
    }
  }
  ctx.restore();
}

function drawFrame(ctx: Ctx, d: CardDesign, color: string) {
  if (d.frame === "none") return;
  ctx.save();
  ctx.strokeStyle = color; ctx.globalAlpha = 0.6;
  if (d.frame === "line") { ctx.lineWidth = 6; roundRect(ctx, 48, 48, CARD_W - 96, CARD_H - 96, 30); ctx.stroke(); }
  if (d.frame === "double") {
    ctx.lineWidth = 6; roundRect(ctx, 40, 40, CARD_W - 80, CARD_H - 80, 28); ctx.stroke();
    ctx.lineWidth = 2.5; roundRect(ctx, 66, 66, CARD_W - 132, CARD_H - 132, 18); ctx.stroke();
  }
  if (d.frame === "stitch") { ctx.lineWidth = 6; ctx.setLineDash([24, 16]); ctx.lineCap = "round"; roundRect(ctx, 56, 56, CARD_W - 112, CARD_H - 112, 26); ctx.stroke(); }
  ctx.restore();
}

function drawText(ctx: Ctx, d: CardDesign, color: string) {
  const text = d.text.trim();
  const family = FONT_STACKS[d.font];
  const font = (px: number) => `${FONT_WEIGHT[d.font]} ${px}px ${family}`;
  const maxWidth = CARD_W - MARGIN * 2;
  ctx.save();
  ctx.fillStyle = color; ctx.textBaseline = "top"; ctx.textAlign = d.align;
  if (text) {
    let px = SIZE_PX[d.size];
    let lines: string[] = [];
    // Длинный текст сам уменьшается, чтобы поместиться
    for (;;) {
      ctx.font = font(px);
      lines = wrapLines(text, maxWidth, (s) => ctx.measureText(s).width);
      if (lines.length * px * 1.32 <= 900 || px <= 34) break;
      px -= 4;
    }
    const lineHeight = px * 1.32;
    const block = lines.length * lineHeight;
    const top = d.spot === "top" ? 190 : d.spot === "bottom" ? CARD_H - 280 - block : (CARD_H - block) / 2 - 20;
    const x = d.align === "left" ? MARGIN : d.align === "right" ? CARD_W - MARGIN : CARD_W / 2;
    lines.forEach((line, i) => ctx.fillText(line, x, top + i * lineHeight));
  }
  if (d.sign.trim()) {
    ctx.font = font(60); ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
    ctx.fillText(d.sign.trim(), CARD_W - MARGIN, CARD_H - 150);
  }
  ctx.restore();
}

/** Рисует наклейку в квадрате от -1 до 1 с центром в начале координат. */
function drawSticker(ctx: Ctx, kind: StickerKind, color: string) {
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineJoin = "round"; ctx.lineCap = "round";
  switch (kind) {
    case "heart":
      heartPath(ctx, 0, 0, 1); ctx.fill();
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(-0.48, -0.3, 0.2, 0.12, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      break;
    case "star": starPath(ctx, 0, 0.05, 1, 0.46); ctx.lineWidth = 0.14; ctx.fill(); ctx.stroke(); break;
    case "sparkle":
      ctx.beginPath(); ctx.moveTo(0, -1); ctx.quadraticCurveTo(0.12, -0.12, 1, 0); ctx.quadraticCurveTo(0.12, 0.12, 0, 1);
      ctx.quadraticCurveTo(-0.12, 0.12, -1, 0); ctx.quadraticCurveTo(-0.12, -0.12, 0, -1); ctx.fill();
      break;
    case "flower":
      for (let i = 0; i < 6; i += 1) { const a = (i * Math.PI) / 3; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.5, 0.3, a, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#fff1a8"; ctx.beginPath(); ctx.arc(0, 0, 0.27, 0, Math.PI * 2); ctx.fill();
      break;
    case "leaf":
      ctx.beginPath(); ctx.moveTo(-0.85, 0.85); ctx.quadraticCurveTo(-0.95, -0.6, 0.85, -0.85); ctx.quadraticCurveTo(0.95, 0.6, -0.85, 0.85); ctx.fill();
      ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = "#fff"; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(-0.85, 0.85); ctx.lineTo(0.5, -0.5); ctx.stroke(); ctx.restore();
      break;
    case "moon":
      ctx.beginPath(); ctx.arc(0, 0, 0.95, -0.9876, 0.9876, true); ctx.arc(0.42, 0, 0.8, 1.4415, -1.4415, false); ctx.closePath(); ctx.fill();
      break;
    case "sun":
      ctx.beginPath(); ctx.arc(0, 0, 0.46, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 0.15;
      for (let i = 0; i < 8; i += 1) { const a = (i * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.65, Math.sin(a) * 0.65); ctx.lineTo(Math.cos(a) * 0.95, Math.sin(a) * 0.95); ctx.stroke(); }
      break;
    case "snowflake":
      ctx.lineWidth = 0.1;
      for (let i = 0; i < 6; i += 1) {
        ctx.save(); ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -0.95);
        ctx.moveTo(0, -0.55); ctx.lineTo(-0.26, -0.8); ctx.moveTo(0, -0.55); ctx.lineTo(0.26, -0.8); ctx.stroke();
        ctx.restore();
      }
      break;
    case "tree":
      ctx.fillStyle = "#8a5a3c"; ctx.fillRect(-0.14, 0.62, 0.28, 0.34);
      ctx.fillStyle = color;
      for (const [top, half, bottom] of [[-0.88, 0.5, -0.25], [-0.55, 0.72, 0.2], [-0.2, 0.92, 0.68]]) { ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(-half, bottom); ctx.lineTo(half, bottom); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = "#f5cf5b"; starPath(ctx, 0, -0.92, 0.16, 0.07); ctx.fill();
      break;
    case "gift":
      ctx.fillRect(-0.8, -0.18, 1.6, 0.98);
      ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = "#000"; ctx.fillRect(-0.9, -0.44, 1.8, 0.3); ctx.restore();
      ctx.fillStyle = color; ctx.fillRect(-0.9, -0.46, 1.8, 0.3);
      ctx.save(); ctx.globalAlpha = 0.88; ctx.fillStyle = "#fff"; ctx.fillRect(-0.12, -0.46, 0.24, 1.26); ctx.restore();
      ctx.save(); ctx.strokeStyle = "#fff"; ctx.globalAlpha = 0.88; ctx.lineWidth = 0.13;
      ctx.beginPath(); ctx.ellipse(-0.3, -0.66, 0.3, 0.2, -0.4, 0, Math.PI * 2); ctx.ellipse(0.3, -0.66, 0.3, 0.2, 0.4, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      break;
  }
}

/** Рисует открытку в canvas шириной `width` пикселей (высота по пропорции). `selected` подсвечивает наклейку в редакторе. */
export function drawPostcard(ctx: Ctx, d: CardDesign, width: number, selected = -1) {
  const bg = backgroundOf(d.bg);
  const ink = bg.ink;
  const textColor = d.color === "auto" ? ink : d.color;
  const decor = bg.dark ? "#ffffff" : ink;
  ctx.save();
  ctx.scale(width / CARD_W, width / CARD_W);
  const gradient = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  gradient.addColorStop(0, bg.from); gradient.addColorStop(1, bg.to);
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, CARD_W, CARD_H);
  drawPattern(ctx, d, decor);
  drawFrame(ctx, d, decor);
  drawText(ctx, d, textColor);
  d.stickers.forEach((s, i) => {
    ctx.save();
    ctx.translate(s.x * CARD_W, s.y * CARD_H); ctx.rotate((s.r * Math.PI) / 180);
    const half = (STICKER_BASE * s.s) / 2;
    ctx.scale(half, half);
    drawSticker(ctx, s.k, s.c);
    ctx.restore();
    if (i === selected) {
      ctx.save();
      ctx.translate(s.x * CARD_W, s.y * CARD_H);
      ctx.setLineDash([14, 10]); ctx.lineWidth = 5; ctx.strokeStyle = "#ffffff"; ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.arc(0, 0, half * 1.18, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  });
  ctx.restore();
}

/** Картинка открытки для скачивания: 1080 × 1350, PNG. */
export function postcardToBlob(d: CardDesign): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W; canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas is not supported"));
  drawPostcard(ctx, d, CARD_W);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create the image"))), "image/png"));
}

/** Маленькая иконка наклейки для палитры в редакторе. */
export function drawStickerIcon(ctx: Ctx, kind: StickerKind, size: number, color: string) {
  ctx.save(); ctx.translate(size / 2, size / 2); ctx.scale(size * 0.42, size * 0.42); drawSticker(ctx, kind, color); ctx.restore();
}
