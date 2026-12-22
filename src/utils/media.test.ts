import { describe, expect, it } from "vitest";
import { cleanRatings, countByStatus, nextStatus, visibleItems, withRating } from "@/utils/media";

describe("списки «посмотреть» и «почитать»", () => {
  it("статусы идут по порядку и заканчиваются на «готово»", () => {
    expect(nextStatus("want")).toBe("doing");
    expect(nextStatus("doing")).toBe("done");
    expect(nextStatus("done")).toBeNull();
  });

  it("оставляет только целые оценки от 1 до 5", () => {
    expect(cleanRatings({ a: 4, b: 0, c: 6, d: "3", e: 2.5, f: null })).toEqual({ a: 4, d: 3 });
    expect(cleanRatings(null)).toEqual({});
    expect(cleanRatings([5])).toEqual({});
  });

  it("повторное нажатие на ту же оценку снимает её и не трогает чужую", () => {
    expect(withRating({ me: 3, you: 5 }, "me", 4)).toEqual({ me: 4, you: 5 });
    expect(withRating({ me: 4, you: 5 }, "me", 4)).toEqual({ you: 5 });
    expect(withRating({}, "me", 9)).toEqual({ me: 5 });
  });

  it("считает записи по статусам", () => {
    expect(countByStatus([{ status: "want" }, { status: "want" }, { status: "done" }])).toEqual({ want: 2, doing: 0, done: 1 });
  });

  it("новые записи сверху, готовые по дате завершения", () => {
    const items = [
      { id: 1, status: "want" as const, created_at: "2026-12-01T10:00:00Z", done_at: null },
      { id: 2, status: "want" as const, created_at: "2026-12-05T10:00:00Z", done_at: null },
      { id: 3, status: "done" as const, created_at: "2026-11-01T10:00:00Z", done_at: "2026-12-10T10:00:00Z" },
      { id: 4, status: "done" as const, created_at: "2026-12-02T10:00:00Z", done_at: "2026-12-03T10:00:00Z" },
    ];
    expect(visibleItems(items, "want").map((x) => x.id)).toEqual([2, 1]);
    expect(visibleItems(items, "done").map((x) => x.id)).toEqual([3, 4]);
    expect(visibleItems(items, "doing")).toEqual([]);
  });
});
