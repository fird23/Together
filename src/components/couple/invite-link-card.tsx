"use client";

import { useRef, useState } from "react";
import { Check, Copy, QrCode as QrIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QrCode } from "@/components/ui/qr-code";

import { tr } from "@/lib/i18n/tr";
/** Ссылка-приглашение с кнопкой «Копировать». Работает и там, где буфер обмена недоступен. */
export function InviteLinkCard({ url, note }: { url: string; note?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showQr, setShowQr] = useState(false);

  async function copy() {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      inputRef.current?.select();
      setFailed(true);
    }
  }

  return (
    <div className="rounded-control bg-accent-50 p-4 ring-1 ring-accent-100">
      <p className="text-sm font-medium">{tr("invite-link-card.1")}</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          ref={inputRef}
          readOnly
          value={url}
          aria-label={tr("connect-view.9")}
          onFocus={(event) => event.currentTarget.select()}
          className="h-11 min-w-0 flex-1 rounded-control bg-paper px-3.5 text-sm text-ink ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600"
        />
        <Button variant={copied ? "secondary" : "primary"} onClick={copy} className="sm:w-40">
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? tr("app-section.11") : tr("calendar-context-menu.11")}
        </Button>
      </div>
      <Button variant="secondary" size="sm" className="mt-3" onClick={() => setShowQr((v) => !v)} aria-expanded={showQr}>
        <QrIcon className="size-4" aria-hidden /> {showQr ? tr("invite-link-card.2") : tr("invite-link-card.3")}
      </Button>
      {showQr && (
        <div className="mt-3 flex flex-col items-center gap-2 sm:items-start">
          <QrCode value={url} label={tr("invite-link-card.4")} zoomable />
          <p className="text-sm text-ink-soft">{tr("invite-link-card.5")}</p>
        </div>
      )}
      {failed && <p className="mt-2 text-sm text-ink-soft">{tr("invite-link-card.6")}</p>}
      {note && <p className="mt-3 text-sm leading-relaxed text-ink-soft">{note}</p>}
    </div>
  );
}
