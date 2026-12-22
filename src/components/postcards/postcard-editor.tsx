"use client";

import { useRef, useState } from "react";
import { Copy, Gift, Loader2, Minus, Plus, RotateCcw, RotateCw, Save, Trash2, AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import { PostcardCanvas, StickerIcon } from "@/components/postcards/postcard-canvas";
import { ALIGNS, BACKGROUNDS, COLORS, FONTS, FRAMES, MAX_SIGN, MAX_STICKERS, MAX_TEXT, PATTERNS, SIZES, SPOTS, STICKERS, blankCard, isCardEmpty, stickerAt, type CardDesign, type Sticker, type StickerKind } from "@/utils/postcard";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/utils/cn";

type Panel = "text" | "bg" | "stickers" | "frame";
const PANELS: Panel[] = ["text", "bg", "stickers", "frame"];
const DEFAULT_COLOR: Record<StickerKind, string> = { heart: COLORS[0], star: COLORS[2], sparkle: COLORS[1], flower: COLORS[0], leaf: COLORS[3], moon: COLORS[2], sun: COLORS[1], snowflake: COLORS[4], tree: COLORS[3], gift: COLORS[0] };
const ALIGN_ICON = { left: AlignLeft, center: AlignCenter, right: AlignRight };
const t = (key: string) => tr(key as MessageKey);

function Chips<T extends string>({ label, items, value, name, onPick }: { label: string; items: readonly T[]; value: T; name: string; onPick: (v: T) => void }) {
  return (
    <div className="card-field">
      <span className="card-field-label">{label}</span>
      <div className="media-chips" role="radiogroup" aria-label={label}>
        {items.map((item) => (
          <button key={item} type="button" role="radio" aria-checked={value === item} className={cn("media-chip", value === item && "active")} onClick={() => onPick(item)}>{t(`cards.${name}.${item}`)}</button>
        ))}
      </div>
    </div>
  );
}

function Swatches({ label, colors, value, onPick, extra }: { label: string; colors: readonly string[]; value: string; onPick: (c: string) => void; extra?: React.ReactNode }) {
  return (
    <div className="card-field">
      <span className="card-field-label">{label}</span>
      <div className="card-swatches" role="radiogroup" aria-label={label}>
        {extra}
        {colors.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={`${tr("cards.color.pick")} ${c}`} className={cn("card-swatch", value === c && "active")} style={{ background: c }} onClick={() => onPick(c)} />
        ))}
      </div>
    </div>
  );
}

/** Редактор открытки: превью с перетаскиванием наклеек и четыре вкладки настроек. */
export function PostcardEditor({ signature, partnerName, busy, error, onSend }: {
  signature: string; partnerName: string | null; busy: boolean; error: string; onSend: (design: CardDesign, toPartner: boolean) => Promise<boolean>;
}) {
  const [design, setDesign] = useState<CardDesign>(() => blankCard(signature));
  const [selected, setSelected] = useState(-1);
  const [panel, setPanel] = useState<Panel>("text");
  const drag = useRef<{ index: number; dx: number; dy: number } | null>(null);
  const sel: Sticker | undefined = design.stickers[selected];
  const empty = isCardEmpty(design);
  const full = design.stickers.length >= MAX_STICKERS;

  const patch = (change: Partial<CardDesign>) => setDesign((d) => ({ ...d, ...change }));
  const patchSticker = (index: number, change: Partial<Sticker>) => setDesign((d) => ({ ...d, stickers: d.stickers.map((s, i) => (i === index ? { ...s, ...change } : s)) }));
  const clamp = (n: number) => Math.min(1, Math.max(0, n));

  function addSticker(k: StickerKind) {
    if (full) return;
    const n = design.stickers.length;
    setDesign((d) => ({ ...d, stickers: [...d.stickers, { k, x: 0.3 + ((n * 0.17) % 0.4), y: 0.3 + ((n * 0.13) % 0.35), s: 1, r: 0, c: DEFAULT_COLOR[k] }] }));
    setSelected(n);
  }
  function removeSelected() {
    if (!sel) return;
    setDesign((d) => ({ ...d, stickers: d.stickers.filter((_, i) => i !== selected) }));
    setSelected(-1);
  }
  function duplicateSelected() {
    if (!sel || full) return;
    setDesign((d) => ({ ...d, stickers: [...d.stickers, { ...sel, x: clamp(sel.x + 0.06), y: clamp(sel.y + 0.04) }] }));
    setSelected(design.stickers.length);
  }

  const send = async (toPartner: boolean) => { if (!empty) await onSend(design, toPartner); };
  const bgName = (id: string) => t(`cards.bg.${id}`);

  return (
    <div className="card-editor">
      <div className="card-stage">
        <PostcardCanvas design={design} selected={selected} width={720} label={tr("cards.preview.alt")} className="card-canvas"
          onDown={(x, y, e) => {
            const i = stickerAt(design.stickers, x, y);
            setSelected(i);
            if (i < 0) return;
            drag.current = { index: i, dx: x - design.stickers[i].x, dy: y - design.stickers[i].y };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onMove={(x, y) => { const d = drag.current; if (d) patchSticker(d.index, { x: clamp(x - d.dx), y: clamp(y - d.dy) }); }}
          onUp={() => { drag.current = null; }} />
        {sel && (
          <div className="card-selbar" role="toolbar" aria-label={tr("cards.panel.stickers")}>
            <button type="button" aria-label={tr("cards.sel.smaller")} title={tr("cards.sel.smaller")} onClick={() => patchSticker(selected, { s: Math.max(0.4, +(sel.s - 0.2).toFixed(2)) })}><Minus size={18} /></button>
            <button type="button" aria-label={tr("cards.sel.bigger")} title={tr("cards.sel.bigger")} onClick={() => patchSticker(selected, { s: Math.min(4, +(sel.s + 0.2).toFixed(2)) })}><Plus size={18} /></button>
            <button type="button" aria-label={tr("cards.sel.rotateLeft")} title={tr("cards.sel.rotateLeft")} onClick={() => patchSticker(selected, { r: Math.max(-180, sel.r - 15) })}><RotateCcw size={18} /></button>
            <button type="button" aria-label={tr("cards.sel.rotateRight")} title={tr("cards.sel.rotateRight")} onClick={() => patchSticker(selected, { r: Math.min(180, sel.r + 15) })}><RotateCw size={18} /></button>
            <button type="button" aria-label={tr("cards.sel.duplicate")} title={tr("cards.sel.duplicate")} onClick={duplicateSelected} disabled={full}><Copy size={18} /></button>
            <button type="button" className="danger" aria-label={tr("cards.sel.remove")} title={tr("cards.sel.remove")} onClick={removeSelected}><Trash2 size={18} /></button>
          </div>
        )}
      </div>

      <div className="card-controls">
        <div className="wishlist-tabs card-panels" role="tablist" aria-label={tr("cards.panels.aria")}>
          {PANELS.map((p) => <button key={p} type="button" role="tab" aria-selected={panel === p} className={panel === p ? "active" : ""} onClick={() => setPanel(p)}>{t(`cards.panel.${p}`)}</button>)}
        </div>

        <div className="card-panel">
          {panel === "text" && (
            <>
              <textarea value={design.text} onChange={(e) => patch({ text: e.target.value })} maxLength={MAX_TEXT} rows={4} placeholder={tr("cards.text.ph")} aria-label={tr("cards.text.ph")} className="card-textarea" />
              <input value={design.sign} onChange={(e) => patch({ sign: e.target.value })} maxLength={MAX_SIGN} placeholder={tr("cards.sign.ph")} aria-label={tr("cards.sign.ph")} />
              <Chips label={tr("cards.font")} items={FONTS} value={design.font} name="font" onPick={(font) => patch({ font })} />
              <Chips label={tr("cards.size")} items={SIZES} value={design.size} name="size" onPick={(size) => patch({ size })} />
              <div className="card-field">
                <span className="card-field-label">{tr("cards.align")}</span>
                <div className="media-chips" role="radiogroup" aria-label={tr("cards.align")}>
                  {ALIGNS.map((a) => { const Icon = ALIGN_ICON[a]; return (
                    <button key={a} type="button" role="radio" aria-checked={design.align === a} aria-label={t(`cards.align.${a}`)} title={t(`cards.align.${a}`)} className={cn("media-chip card-icon-chip", design.align === a && "active")} onClick={() => patch({ align: a })}><Icon size={18} /></button>
                  ); })}
                </div>
              </div>
              <Chips label={tr("cards.spot")} items={SPOTS} value={design.spot} name="spot" onPick={(spot) => patch({ spot })} />
              <Swatches label={tr("cards.color")} colors={COLORS} value={design.color} onPick={(color) => patch({ color })}
                extra={<button type="button" role="radio" aria-checked={design.color === "auto"} className={cn("media-chip", design.color === "auto" && "active")} onClick={() => patch({ color: "auto" })}>{tr("cards.color.auto")}</button>} />
            </>
          )}

          {panel === "bg" && (
            <>
              <div className="card-field">
                <span className="card-field-label">{tr("cards.bg.label")}</span>
                <div className="card-bgs" role="radiogroup" aria-label={tr("cards.bg.label")}>
                  {BACKGROUNDS.map((b) => (
                    <button key={b.id} type="button" role="radio" aria-checked={design.bg === b.id} aria-label={bgName(b.id)} title={bgName(b.id)} className={cn("card-bg", design.bg === b.id && "active")} style={{ background: `linear-gradient(135deg, ${b.from}, ${b.to})` }} onClick={() => patch({ bg: b.id })} />
                  ))}
                </div>
              </div>
              <Chips label={tr("cards.pattern.label")} items={PATTERNS} value={design.pattern} name="pattern" onPick={(pattern) => patch({ pattern })} />
            </>
          )}

          {panel === "stickers" && (
            <>
              <p className="text-sm text-ink-soft">{full ? tr("cards.stickers.full") : tr("cards.stickers.hint")}</p>
              <div className="card-stickers">
                {STICKERS.map((k) => (
                  <button key={k} type="button" disabled={full} aria-label={t(`cards.sticker.${k}`)} title={t(`cards.sticker.${k}`)} onClick={() => addSticker(k)}><StickerIcon kind={k} color={DEFAULT_COLOR[k]} /></button>
                ))}
              </div>
              {sel && <Swatches label={tr("cards.sel.color")} colors={COLORS} value={sel.c} onPick={(c) => patchSticker(selected, { c })} />}
            </>
          )}

          {panel === "frame" && <Chips label={tr("cards.frame.label")} items={FRAMES} value={design.frame} name="frame" onPick={(frame) => patch({ frame })} />}
        </div>

        <div className="card-send">
          {empty && <p className="text-sm text-ink-soft">{tr("cards.send.empty")}</p>}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="card-send-buttons">
            {partnerName && (
              <button type="button" className="wishlist-submit" disabled={empty || busy} onClick={() => void send(true)}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}{busy ? tr("cards.send.sending") : tr("cards.send.to", { name: partnerName })}
              </button>
            )}
            <button type="button" className={partnerName ? "wishlist-cancel" : "wishlist-submit"} disabled={empty || busy} onClick={() => void send(false)}><Save size={16} />{tr("cards.send.self")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
