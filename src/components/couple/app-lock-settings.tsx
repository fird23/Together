"use client";

import { useState, type FormEvent } from "react";
import { Lock, LockOpen } from "lucide-react";
import { LOCK_CHANGED } from "@/components/couple/app-lock-gate";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LOCK_DELAYS, checkPin, getLock, isValidPin, removeLock, setLock, setLockDelay, type LockDelay } from "@/lib/app-lock";
import { tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";

type Mode = "idle" | "enable" | "change" | "disable";
const input = "h-12 w-full rounded-control bg-paper px-3.5 text-[15px] tracking-widest ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600 sm:max-w-xs";
const PinField = ({ label, value, onChange, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-medium">{label}</span>
    <input type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={6} value={value} autoFocus={autoFocus} className={input}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} />
  </label>
);

/** Включение, смена и выключение блокировки кодом. Всё хранится на этом устройстве. */
export function AppLockSettings() {
  const [lock, setLockState] = useState(() => (typeof window === "undefined" ? null : getLock()));
  const [mode, setMode] = useState<Mode>("idle");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [delay, setDelay] = useState<LockDelay>(lock?.delay ?? 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const reset = (to: Mode = "idle") => { setMode(to); setCurrent(""); setNext(""); setRepeat(""); };
  const changed = () => { setLockState(getLock()); window.dispatchEvent(new Event(LOCK_CHANGED)); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null); setBusy(true);
    try {
      if (mode === "enable" || mode === "change") {
        if (!isValidPin(next)) return setMessage({ ok: false, text: tr("applock.err.format") });
        if (next !== repeat) return setMessage({ ok: false, text: tr("applock.err.mismatch") });
        if (mode === "change" && !(await checkPin(current))) return setMessage({ ok: false, text: tr("applock.err.current") });
        try { await setLock(next, mode === "change" ? lock?.delay ?? delay : delay); } catch { return setMessage({ ok: false, text: tr("applock.err.save") }); }
        changed(); reset();
        setMessage({ ok: true, text: mode === "enable" ? tr("applock.done.on") : tr("applock.done.changed") });
      } else if (mode === "disable") {
        if (!(await checkPin(current))) return setMessage({ ok: false, text: tr("applock.err.current") });
        removeLock(); changed(); reset();
        setMessage({ ok: true, text: tr("applock.done.off") });
      }
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-2xl bg-milk p-4">
        <span className="grid size-10 place-items-center rounded-full bg-accent-50 text-accent-700">{lock ? <Lock size={20} aria-hidden /> : <LockOpen size={20} aria-hidden />}</span>
        <p className="font-medium">{lock ? tr("applock.on") : tr("applock.off")}</p>
      </div>

      {mode === "idle" && (
        <div className="space-y-4">
          {lock && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">{tr("applock.delay")}</span>
              <select value={lock.delay} className="h-12 w-full rounded-control bg-paper px-3.5 text-[15px] ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600 sm:max-w-sm"
                onChange={(e) => { setLockDelay(Number(e.target.value) as LockDelay); setLockState(getLock()); }}>
                {LOCK_DELAYS.map((d) => <option key={d} value={d}>{tr(`applock.delay.${d}` as MessageKey)}</option>)}
              </select>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            {!lock && <Button type="button" onClick={() => reset("enable")}>{tr("applock.enable")}</Button>}
            {lock && <Button type="button" variant="secondary" onClick={() => reset("change")}>{tr("applock.change")}</Button>}
            {lock && <Button type="button" variant="secondary" onClick={() => reset("disable")}>{tr("applock.disable")}</Button>}
          </div>
        </div>
      )}

      {mode !== "idle" && (
        <form onSubmit={submit} className="space-y-4">
          {(mode === "change" || mode === "disable") && <PinField label={tr("applock.pin.current")} value={current} onChange={setCurrent} autoFocus />}
          {(mode === "enable" || mode === "change") && (
            <>
              <PinField label={tr("applock.pin.new")} value={next} onChange={setNext} autoFocus={mode === "enable"} />
              <PinField label={tr("applock.pin.repeat")} value={repeat} onChange={setRepeat} />
            </>
          )}
          {mode === "enable" && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">{tr("applock.delay")}</span>
              <select value={delay} onChange={(e) => setDelay(Number(e.target.value) as LockDelay)} className="h-12 w-full rounded-control bg-paper px-3.5 text-[15px] ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600 sm:max-w-sm">
                {LOCK_DELAYS.map((d) => <option key={d} value={d}>{tr(`applock.delay.${d}` as MessageKey)}</option>)}
              </select>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={busy}>{mode === "disable" ? tr("applock.disable") : tr("applock.save")}</Button>
            <Button type="button" variant="secondary" onClick={() => { reset(); setMessage(null); }}>{tr("applock.cancel")}</Button>
          </div>
        </form>
      )}

      {message && <Alert tone={message.ok ? "success" : "error"}>{message.text}</Alert>}
      <p className="text-sm text-ink-faint">{tr("applock.note")}</p>
    </div>
  );
}
