"use client";

import { useState } from "react";
import { Cake } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { AppError, genericError } from "@/lib/errors";
import { updateBirthday } from "@/services/profile";
import { buildBirthday, daysInMonth, parseBirthday } from "@/utils/birthday";
import { MONTH_NAMES } from "@/utils/date-grid";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const selectClass = "h-12 w-full rounded-control bg-milk px-3 text-base ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600";
const MONTHS_GENITIVE = lazyI18n(() => ([tr("birthday-form.1"), tr("birthday-form.2"), tr("birthday-form.3"), tr("birthday-form.4"), tr("birthday-form.5"), tr("birthday-form.6"), tr("birthday-form.7"), tr("birthday-form.8"), tr("birthday-form.9"), tr("birthday-form.10"), tr("birthday-form.11"), tr("birthday-form.12")]));

/** День рождения: день, месяц и год выбираются списками (без системного календаря). Год можно не указывать. */
export function BirthdayForm() {
  const { profile, session, refresh } = useWorkspace();
  const saved = parseBirthday(profile?.birthday);
  const [day, setDay] = useState(saved?.day ?? 0);
  const [month, setMonth] = useState(saved?.month ?? 0);
  const [year, setYear] = useState<number | null>(saved?.year ?? null);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!profile || !session) return null;
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - 1929 }, (_, i) => thisYear - i);
  const maxDay = month ? daysInMonth(year ?? 1904, month) : 31;
  const ready = day >= 1 && month >= 1;

  async function save(clear: boolean) {
    setPending(true); setMsg(null);
    try {
      const value = clear ? null : buildBirthday(day, month, year);
      await updateBirthday(session!.user.id, value);
      await refresh();
      if (clear) { setDay(0); setMonth(0); setYear(null); }
      setMsg({ ok: true, text: clear ? tr("birthday-form.13") : tr("birthday-form.14") });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof AppError ? e.message : genericError() });
    }
    setPending(false);
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ready) void save(false); }} className="mt-6 space-y-4 border-t border-sand-200 pt-6">
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold"><Cake className="size-4 text-accent-700" aria-hidden /> {tr("birthday-form.15")}</p>
        <p className="mt-1 text-sm text-ink-soft">{tr("birthday-form.16")}</p>
      </div>
      <div className="grid grid-cols-[5.25rem_1fr_6.5rem] gap-2">
        <label className="block"><span className="sr-only">{tr("birthday-form.17")}</span>
          <select className={selectClass} value={day} onChange={(e) => setDay(Number(e.target.value))} disabled={pending}>
            <option value={0}>{tr("birthday-form.17")}</option>
            {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="block"><span className="sr-only">{tr("birthday-form.18")}</span>
          <select className={selectClass} value={month} onChange={(e) => { const m = Number(e.target.value); setMonth(m); if (day > daysInMonth(year ?? 1904, m || 1)) setDay(0); }} disabled={pending}>
            <option value={0}>{tr("birthday-form.18")}</option>
            {MONTH_NAMES.map((name, i) => <option key={name} value={i + 1}>{MONTHS_GENITIVE[i]}</option>)}
          </select>
        </label>
        <label className="block"><span className="sr-only">{tr("birthday-form.19")}</span>
          <select className={selectClass} value={year ?? 0} onChange={(e) => setYear(Number(e.target.value) || null)} disabled={pending}>
            <option value={0}>{tr("birthday-form.20")}</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      {msg && <Alert tone={msg.ok ? "success" : "error"}>{msg.text}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending} disabled={!ready}>{tr("birthday-form.21")}</Button>
        {saved && <Button type="button" variant="secondary" onClick={() => void save(true)} disabled={pending}>{tr("birthday-form.22")}</Button>}
      </div>
    </form>
  );
}
