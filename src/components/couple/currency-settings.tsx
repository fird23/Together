"use client";

import { useState } from "react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Alert } from "@/components/ui/alert";
import { setCoupleCurrency } from "@/services/currency";
import { CURRENCIES, currencySymbol, getMoneyCurrency, isCurrency, setMoneyCurrency, type CurrencyCode } from "@/utils/money";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";

/** Валюта копилки: одна на пару, меняется подписью без пересчёта сумм. */
export function CurrencySettings() {
  const { couple, refresh } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const current: CurrencyCode = isCurrency(couple?.currency) ? couple.currency : "RUB";

  async function change(code: CurrencyCode) {
    if (code === current || busy) return;
    setBusy(true); setMessage(null);
    try {
      await setCoupleCurrency(code);
      setMoneyCurrency(code);
      await refresh();
      setMessage({ ok: true, text: tr("currency.saved") });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error && e.message ? e.message : tr("currency.error") });
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{tr("currency.label")}</span>
        <select value={current} disabled={busy} onChange={(e) => void change(e.target.value as CurrencyCode)}
          className="h-12 w-full rounded-control bg-paper px-3.5 text-[15px] ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600 disabled:opacity-60 sm:max-w-sm">
          {CURRENCIES.map((code) => <option key={code} value={code}>{currencySymbol(code)} · {code} · {tr(`currency.${code}` as MessageKey)}</option>)}
        </select>
      </label>
      <p className="text-sm text-ink-soft">{tr("currency.note")}</p>
      {message && <Alert tone={message.ok ? "success" : "error"}>{message.text}</Alert>}
      <span className="sr-only" aria-live="polite">{getMoneyCurrency()}</span>
    </div>
  );
}
