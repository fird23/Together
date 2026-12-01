"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";

/** Картинка QR-кода. Рисуется на самом устройстве (библиотека qrcode), адрес никуда не отправляется. */
function QrImage({ value, size, label }: { value: string; size: number; label: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("qrcode")
      .then((QR) => QR.toDataURL(value, { margin: 2, width: size * 2, errorCorrectionLevel: "M", color: { dark: "#1b1f3a", light: "#ffffff" } }))
      .then((url) => { if (!cancelled) setSrc(url); })
      .catch(() => { if (!cancelled) setSrc(null); });
    return () => { cancelled = true; };
  }, [value, size]);

  return (
    <div className="inline-block rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-sand-200" style={{ width: size + 12, height: size + 12 }}>
      {src
        // eslint-disable-next-line @next/next/no-img-element -- data-URL, оптимизация изображений не нужна
        ? <img src={src} alt={label} width={size} height={size} className="block rounded-xl" />
        : <div className="grid place-items-center text-sm text-ink-faint" style={{ width: size, height: size }} aria-hidden="true">QR…</div>}
    </div>
  );
}

/**
 * QR-код ссылки. С zoomable по нажатию открывается крупно на весь экран, чтобы его мог навести камерой другой телефон.
 */
export function QrCode({ value, size = 184, label, zoomable = false }: { value: string; size?: number; label: string; zoomable?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!zoomable) return <QrImage value={value} size={size} label={label} />;

  const big = typeof window === "undefined" ? 280 : Math.min(300, Math.max(200, window.innerWidth - 96));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${label}: показать крупно`} className="group relative rounded-2xl transition hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-600">
        <QrImage value={value} size={size} label={label} />
        <span className="pointer-events-none absolute inset-x-1.5 bottom-1.5 rounded-b-xl bg-ink/70 py-0.5 text-center text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">Нажмите, чтобы увеличить</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={label} size="md">
        <div className="flex flex-col items-center gap-4 pb-2">
          <QrImage value={value} size={big} label={label} />
          <p className="text-center text-sm text-ink-soft">Наведите камеру телефона на код. Яркость экрана лучше сделать побольше.</p>
          <p className="break-all text-center text-xs text-ink-faint">{value}</p>
        </div>
      </Modal>
    </>
  );
}
