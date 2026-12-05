"use client";

import { Flame, Heart, Snowflake } from "lucide-react";
import { MEDALS, nextMilestone, prevMilestone } from "@/utils/habit-overview";
import { pluralRu } from "@/utils/days";

import { tr } from "@/lib/i18n/tr";
const dayWord = (n: number) => pluralRu(n, [tr("dashboard-view.4"), tr("dashboard-view.5"), tr("dashboard-view.6")]);
const initial = (name: string) => (name.trim()[0] ?? "?").toUpperCase();

/**
 * Главная карточка серий: пламя и число дней подряд, серия каждого и общая серия пары, медали.
 * Всё считается по дням, когда отмечена хотя бы одна привычка.
 */
export function HabitStreakCard({ current, best, partner, pair, meName }: {
  current: number; best: number; meName: string;
  partner: { name: string; current: number } | null; pair: number;
}) {
  const headline = partner ? Math.max(pair, 0) : current;
  const lit = headline > 0;
  const bestForMedals = Math.max(best, current);
  const next = nextMilestone(headline);
  const base = prevMilestone(headline);
  const progress = next ? Math.round(((headline - base) / (next - base)) * 100) : 100;

  return (
    <section className={`hx-hero2 ${lit ? "is-lit" : ""}`} aria-label={tr("habit-streak-card.1")}>
      <div className="hx-hero2-top">
        <div className="hx-flame" aria-hidden="true"><Flame size={40} strokeWidth={2.1} /></div>
        <div className="hx-hero2-main">
          <span className="hx-hero2-kicker">{partner ? tr("habit-streak-card.2") : tr("habit-streak-card.3")}</span>
          <div className="hx-hero2-num"><strong>{headline}</strong><span>{lit ? tr("habit-streak-card.4", { v: dayWord(headline) }) : tr("dashboard-view.6")}</span></div>
          <p>{lit ? (partner ? tr("habit-streak-card.5") : tr("habit-streak-card.6")) : tr("habit-streak-card.7")}</p>
        </div>
      </div>

      <div className={`hx-who3 ${partner ? "" : "solo"}`}>
        <div><i>{initial(meName)}</i><span>{tr("memories-card.7")}</span><b><Flame size={13} aria-hidden />{current}</b></div>
        {partner && <div className="is-pair"><i><Heart size={14} aria-hidden /></i><span>{tr("habit-detail.4")}</span><b>{pair}</b></div>}
        {partner && <div><i className="pt">{initial(partner.name)}</i><span>{partner.name}</span><b><Flame size={13} aria-hidden />{partner.current}</b></div>}
        <div className="rec"><span>{tr("habit-detail.15")}</span><b>{best}</b></div>
      </div>

      <div className="hx-medals" aria-label={tr("habit-streak-card.8")}>
        {MEDALS.map((m) => {
          const got = bestForMedals >= m;
          const isNext = !got && m === next;
          return <div key={m} className={`hx-medal ${got ? "got" : ""} ${isNext ? "next" : ""}`} title={tr("habit-streak-card.9", { m, v: dayWord(m) })}><b>{m}</b><small>{dayWord(m)}</small></div>;
        })}
      </div>
      {next ? (
        <div className="hx-goal2">
          <div className="hx-bar" role="progressbar" aria-label={tr("habit-streak-card.10")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><i style={{ width: `${progress}%` }} /></div>
          <p>{tr("habit-streak-card.11", { next, v: dayWord(next), v2: next - headline })}</p>
        </div>
      ) : <p className="hx-goal2-done">{tr("habit-streak-card.12")}</p>}
      <p className="hx-freeze-note"><Snowflake size={12} aria-hidden /> {tr("habit-streak-card.13")}</p>
    </section>
  );
}
