import { describe, expect, it } from "vitest";
import { addDays } from "@/utils/days";
import { averagePerWeek, bestAndWeakest, daysSinceLast, milestoneProgress, numberStats, periodTrend, startDay, weekBars, weekdayStats } from "@/utils/habit-insights";

const today = "2026-12-09"; // среда
const days = (from: string, n: number, skip: (i: number) => boolean = () => false) => new Set(Array.from({ length: n }, (_, i) => addDays(from, i)).filter((_, i) => !skip(i)));

describe("выводы по привычке", () => {
  it("начало привычки: раньше из создания и первой отметки", () => {
    expect(startDay("2026-11-10T08:00:00Z", new Set(["2026-11-15"]))).toBe("2026-11-10");
    expect(startDay("2026-11-10T08:00:00Z", new Set(["2026-11-02"]))).toBe("2026-11-02");
    expect(startDay(null, new Set())).toBeNull();
  });

  it("сравнивает с прошлым периодом и не сравнивает, если привычка молодая", () => {
    const done = new Set<string>([...days("2026-10-10", 30, (i) => i % 2 === 0), ...days("2026-11-10", 30)]); // раньше через день, теперь каждый день
    const trend = periodTrend({}, done, today, 30, "2026-10-10");
    expect(trend.current).toBe(100);
    expect(trend.previous).toBe(50);
    expect(trend.delta).toBe(50);
    expect(periodTrend({}, days("2026-11-25", 15), today, 30, "2026-11-25").previous).toBeNull();
  });

  it("считает выполнение по дням недели от числа раз, когда привычку надо было делать", () => {
    // 4 недели по вторникам и четвергам: пропущены вторник 1 декабря и вчерашний вторник 8 декабря
    const done = new Set(["2026-11-10", "2026-11-12", "2026-11-17", "2026-11-19", "2026-11-24", "2026-11-26", "2026-12-03"]);
    const stats = weekdayStats({ week_days: [2, 4] }, done, today, 30, "2026-11-10");
    expect(stats[1]).toEqual({ planned: 5, made: 3, rate: 60 }); // вторник
    expect(stats[3]).toEqual({ planned: 4, made: 4, rate: 100 }); // четверг
    expect(stats[0].rate).toBeNull(); // по понедельникам привычки нет
  });

  it("называет слабый день, только если он заметно хуже лучшего", () => {
    const stat = (rate: number | null) => ({ planned: 10, made: 5, rate });
    expect(bestAndWeakest([stat(90), stat(40), stat(85), stat(null), stat(null), stat(null), stat(null)])).toEqual({ best: 0, weakest: 1 });
    expect(bestAndWeakest([stat(90), stat(80), stat(85), stat(null), stat(null), stat(null), stat(null)])).toEqual({ best: 0, weakest: null });
    expect(bestAndWeakest([stat(90), stat(null), stat(null), stat(null), stat(null), stat(null), stat(null)])).toEqual({ best: null, weakest: null });
  });

  it("недели с нормой по расписанию", () => {
    const done = days("2026-11-30", 5); // пн–пт этой недели; сегодня среда, значит отметки и в будущем: считаем как есть
    const bars = weekBars({ per_week: 3 }, done, today, 3, "2026-11-01");
    expect(bars).toHaveLength(3);
    expect(bars[2]).toMatchObject({ start: "2026-12-07", made: 0, target: 3, rate: 0, lived: true });
    expect(bars[1]).toMatchObject({ start: "2026-11-30", made: 5, rate: 100 });
    expect(weekBars({}, done, today, 3, "2026-12-01")[0].lived).toBe(false);
  });

  it("давность последней отметки и среднее в неделю", () => {
    expect(daysSinceLast(new Set(["2026-12-06", "2026-11-01"]), today)).toBe(3);
    expect(daysSinceLast(new Set(), today)).toBeNull();
    // привычка 2 недели: 7 и 3 отметки
    const done = new Set([...days("2026-11-23", 7), ...days("2026-12-01", 3)]);
    expect(averagePerWeek(done, today, 8, "2026-11-23")).toBe(5);
  });

  it("прогресс до следующей медали", () => {
    expect(milestoneProgress(10)).toEqual({ next: 14, left: 4, from: 7, percent: 43 });
    expect(milestoneProgress(400)).toBeNull();
  });

  it("итоги по числам", () => {
    const s = numberStats([{ day: "a", value: 5000 }, { day: "b", value: 9000 }, { day: "c", value: 0 }, { day: "d", value: 10000 }], 8000);
    expect(s).toEqual({ total: 24000, activeDays: 3, average: 8000, record: { day: "d", value: 10000 }, hitDays: 2 });
    expect(numberStats([], 100)).toEqual({ total: 0, activeDays: 0, average: 0, record: null, hitDays: 0 });
  });
});
