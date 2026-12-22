"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { drawPostcard, drawStickerIcon } from "@/lib/postcard-render";
import { CARD_H, CARD_W, type CardDesign, type StickerKind } from "@/utils/postcard";

type Pointer = (x: number, y: number, e: ReactPointerEvent<HTMLCanvasElement>) => void;

/**
 * Открытка на canvas. `width` задаёт чёткость картинки, а на экране она растягивается на всю ширину блока.
 * Обработчики получают точку в долях открытки (0–1), поэтому не зависят от размера на экране.
 */
export function PostcardCanvas({ design, width = 540, selected = -1, label, className, onDown, onMove, onUp }: {
  design: CardDesign; width?: number; selected?: number; label: string; className?: string; onDown?: Pointer; onMove?: Pointer; onUp?: Pointer;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) drawPostcard(ctx, design, width, selected);
  }, [design, width, selected]);

  const at = (handler?: Pointer) => handler && ((e: ReactPointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    handler((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height, e);
  });
  return (
    <canvas ref={ref} width={width} height={Math.round((width * CARD_H) / CARD_W)} role="img" aria-label={label} className={className}
      style={{ touchAction: onDown ? "none" : undefined }} onPointerDown={at(onDown)} onPointerMove={at(onMove)} onPointerUp={at(onUp)} onPointerCancel={at(onUp)} />
  );
}

/** Маленькая картинка наклейки для палитры. */
export function StickerIcon({ kind, color, size = 44 }: { kind: StickerKind; color: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, size * 2, size * 2);
    ctx.save(); ctx.scale(2, 2);
    drawStickerIcon(ctx, kind, size, color);
    ctx.restore();
  }, [kind, color, size]);
  return <canvas ref={ref} width={size * 2} height={size * 2} aria-hidden style={{ width: size, height: size }} />;
}
