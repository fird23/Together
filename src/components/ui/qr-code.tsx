"use client";

import { useEffect, useState } from "react";

/**
 * QR-код ссылки. Рисуется на самом устройстве (библиотека qrcode), адрес никуда не отправляется.
 * Тёмные модули на белом фоне с полем вокруг, чтобы код читался и в тёмной теме.
 */
export function QrCode({ value, size = 184, label }: { value: string; size?: number; label: string }) {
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
