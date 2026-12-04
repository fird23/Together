"use client";

import { useState } from "react";
import { Cake } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { AppError, GENERIC_ERROR } from "@/lib/errors";
import { updateBirthday } from "@/services/profile";
import { buildBirthday, daysInMonth, parseBirthday } from "@/utils/birthday";
import { MONTH_NAMES } from "@/utils/date-grid";

const selectClass = "h-12 w-full rounded-control bg-milk px-3 text-base ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600";
const MONTHS_GENITIVE = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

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
      setMsg({ ok: true, text: clear ? "День рождения убран." : "Сохранено. Партнёр увидит его в вашем профиле." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof AppError ? e.message : GENERIC_ERROR });
    }
    setPending(false);
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ready) void save(false); }} className="mt-6 space-y-4 border-t border-sand-200 pt-6">
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold"><Cake className="size-4 text-accent-700" aria-hidden /> День рождения</p>
        <p className="mt-1 text-sm text-ink-soft">Его увидит партнёр. Год можно не указывать, тогда возраст не показывается.</p>
      </div>
      <div className="grid grid-cols-[5.25rem_1fr_6.5rem] gap-2">
        <label className="block"><span className="sr-only">День</span>
          <select className={selectClass} value={day} onChange={(e) => setDay(Number(e.target.value))} disabled={pending}>
            <option value={0}>День</option>
            {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="block"><span className="sr-only">Месяц</span>
          <select className={selectClass} value={month} onChange={(e) => { const m = Number(e.target.value); setMonth(m); if (day > daysInMonth(year ?? 1904, m || 1)) setDay(0); }} disabled={pending}>
            <option value={0}>Месяц</option>
            {MONTH_NAMES.map((name, i) => <option key={name} value={i + 1}>{MONTHS_GENITIVE[i]}</option>)}
          </select>
        </label>
        <label className="block"><span className="sr-only">Год</span>
          <select className={selectClass} value={year ?? 0} onChange={(e) => setYear(Number(e.target.value) || null)} disabled={pending}>
            <option value={0}>Без года</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      {msg && <Alert tone={msg.ok ? "success" : "error"}>{msg.text}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending} disabled={!ready}>Сохранить день рождения</Button>
        {saved && <Button type="button" variant="secondary" onClick={() => void save(true)} disabled={pending}>Убрать</Button>}
      </div>
    </form>
  );
}
