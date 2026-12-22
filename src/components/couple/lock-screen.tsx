"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Delete, Heart } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useConfirm } from "@/hooks/use-confirm";
import { checkPin, getLock, readFails, recordFail, removeLock } from "@/lib/app-lock";
import { tr } from "@/lib/i18n/tr";
import { cn } from "@/utils/cn";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Экран ввода кода поверх приложения. Цифры можно вводить и с клавиатуры. */
export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { signOut } = useWorkspace();
  const { confirm, confirmDialog } = useConfirm();
  const len = getLock()?.len ?? 4;
  const [digits, setDigits] = useState("");
  const [shake, setShake] = useState(false);
  const [message, setMessage] = useState("");
  const [waitUntil, setWaitUntil] = useState(() => readFails().until);
  const [now, setNow] = useState(() => Date.now());
  const checking = useRef(false);
  const waiting = Math.max(0, Math.ceil((waitUntil - now) / 1000));

  // Обратный отсчёт паузы после неверных кодов
  useEffect(() => {
    if (waitUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [waitUntil]);

  const submit = useCallback(async (value: string) => {
    if (checking.current) return;
    checking.current = true;
    try {
      if (await checkPin(value)) { onUnlock(); return; }
      const fails = recordFail();
      setWaitUntil(fails.until); setNow(Date.now());
      setMessage(tr("lock.wrong"));
      setShake(true); setTimeout(() => setShake(false), 450);
      setDigits("");
    } finally { checking.current = false; }
  }, [onUnlock]);

  const press = useCallback((d: string) => {
    if (waitUntil > Date.now()) return;
    setMessage("");
    setDigits((old) => {
      if (old.length >= len) return old;
      const next = old + d;
      if (next.length === len) queueMicrotask(() => void submit(next));
      return next;
    });
  }, [len, submit, waitUntil]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setDigits((old) => old.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  async function forgot() {
    if (!(await confirm({ title: tr("lock.forgot.title"), description: tr("lock.forgot.text"), confirmLabel: tr("lock.forgot.confirm"), tone: "primary" }))) return;
    removeLock();
    await signOut();
  }

  return (
    <div className="lock-screen" role="dialog" aria-modal="true" aria-label={tr("lock.title")}>
      <div className="lock-card">
        <span className="lock-logo"><Heart size={26} className="fill-current" aria-hidden /></span>
        <h1>{tr("lock.title")}</h1>
        <p className="lock-sub">{tr("lock.subtitle")}</p>
        <div className={cn("lock-dots", shake && "shake")} role="img" aria-label={tr("lock.dots.aria", { n: digits.length, len })}>
          {Array.from({ length: len }, (_, i) => <i key={i} className={i < digits.length ? "on" : ""} />)}
        </div>
        <p className="lock-msg" role="alert">{waiting > 0 ? tr("lock.wait", { n: waiting }) : message}</p>
        <div className="lock-pad" role="group" aria-label={tr("lock.pad.aria")}>
          {KEYS.map((k) => <button key={k} type="button" disabled={waiting > 0} aria-label={tr("lock.key.digit", { n: k })} onClick={() => press(k)}>{k}</button>)}
          <span />
          <button type="button" disabled={waiting > 0} aria-label={tr("lock.key.digit", { n: 0 })} onClick={() => press("0")}>0</button>
          <button type="button" className="lock-del" aria-label={tr("lock.key.delete")} onClick={() => setDigits((old) => old.slice(0, -1))}><Delete size={22} aria-hidden /></button>
        </div>
        <button type="button" className="lock-forgot" onClick={() => void forgot()}>{tr("lock.forgot")}</button>
      </div>
      {confirmDialog}
    </div>
  );
}
