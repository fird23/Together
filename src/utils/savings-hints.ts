import { finishDate, formatRub, planPerWeek, requiredPerWeek, weeklyPace, type Contribution } from "@/utils/savings";

const dateRu = (iso: string) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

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
  if (price > 0 && left <= 0) return ["Цель достигнута."];
  const hints: string[] = [];

  if (deadline) {
    if (deadline < today) hints.push(`Срок ${dateRu(deadline)} прошёл, осталось накопить ${formatRub(left)}.`);
    else {
      const need = requiredPerWeek(left, deadline, today);
      if (need !== null) hints.push(`Чтобы успеть к ${dateRu(deadline)}, нужно откладывать по ${formatRub(need)} в неделю.`);
    }
  }

  const perWeek = planPerWeek(planAmount, planPeriod);
  if (perWeek > 0) {
    const finish = finishDate(left, perWeek, today);
    if (finish) {
      const late = deadline && finish > deadline && deadline >= today ? " Это позже срока." : "";
      hints.push(`По плану (${formatRub(planAmount ?? 0)} ${planPeriod === "week" ? "в неделю" : "в месяц"}) накопите к ${dateRu(finish)}.${late}`);
    }
  } else {
    const pace = weeklyPace(contributions, today);
    const finish = finishDate(left, pace, today);
    if (finish) hints.push(`При вашем темпе (около ${formatRub(Math.round(pace))} в неделю) накопите к ${dateRu(finish)}.`);
  }
  return hints;
}
