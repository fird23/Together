import { finishDate, formatMoney, planPerWeek, requiredPerWeek, weeklyPace, type Contribution } from "@/utils/savings";

import { tr, currentLocale } from "@/lib/i18n/tr";
const dateRu = (iso: string) => new Intl.DateTimeFormat(currentLocale(), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export type HintInput = {
  price: number;
  saved: number;
  deadline: string | null;
  planAmount: number | null;
  planPeriod: "week" | "month" | null;
  contributions: Contribution[];
  today: string;
};

/** Короткие подсказки под целью: сколько нужно откладывать и когда цель будет достигнута. */
export function goalHints({ price, saved, deadline, planAmount, planPeriod, contributions, today }: HintInput): string[] {
  const left = Math.max(0, price - saved);
  if (price > 0 && left <= 0) return [tr("goal-detail.6")];
  const hints: string[] = [];

  if (deadline) {
    if (deadline < today) hints.push(tr("savings-hints.1", { v: dateRu(deadline), v2: formatMoney(left) }));
    else {
      const need = requiredPerWeek(left, deadline, today);
      if (need !== null) hints.push(tr("savings-hints.2", { v: dateRu(deadline), v2: formatMoney(need) }));
    }
  }

  const perWeek = planPerWeek(planAmount, planPeriod);
  if (perWeek > 0) {
    const finish = finishDate(left, perWeek, today);
    if (finish) {
      const late = deadline && finish > deadline && deadline >= today ? tr("savings-hints.3") : "";
      hints.push(`${tr("savings-hints.4")}${formatMoney(planAmount ?? 0)} ${planPeriod === "week" ? tr("habit-stats.1") : tr("savings-hints.6")}${tr("savings-hints.5")} ${dateRu(finish)}.${late}`);
    }
  } else {
    const pace = weeklyPace(contributions, today);
    const finish = finishDate(left, pace, today);
    if (finish) hints.push(tr("savings-hints.7", { v: formatMoney(Math.round(pace)), v2: dateRu(finish) }));
  }
  return hints;
}
