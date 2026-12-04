import { describe, expect, it } from "vitest";
import { UNKNOWN_YEAR, buildBirthday, nextBirthday, parseBirthday, turningAge } from "@/utils/birthday";

describe("день рождения", () => {
  it("разбирает дату и понимает «год не указан»", () => {
    expect(parseBirthday("1996-05-14")).toEqual({ day: 14, month: 5, year: 1996 });
    expect(parseBirthday(`${UNKNOWN_YEAR}-02-29`)).toEqual({ day: 29, month: 2, year: null });
    for (const bad of [null, undefined, "", "1996-13-01", "1996-02-30", "мусор"]) expect(parseBirthday(bad as string)).toBeNull();
  });
  it("собирает дату и подгоняет день под месяц", () => {
    expect(buildBirthday(14, 5, 1996)).toBe("1996-05-14");
    expect(buildBirthday(31, 2, 1999)).toBe("1999-02-28");
    expect(buildBirthday(29, 2, null)).toBe("1904-02-29");
  });
  it("считает дни до ближайшего дня рождения", () => {
    expect(nextBirthday("1996-05-14", "2026-12-01")).toEqual({ date: "2027-05-14", inDays: 164 });
    expect(nextBirthday("1996-12-01", "2026-12-01")).toEqual({ date: "2026-12-01", inDays: 0 });
    expect(nextBirthday("1996-02-29", "2026-12-01")?.date).toBe("2027-02-28");
  });
  it("возраст виден только когда указан год", () => {
    expect(turningAge("1996-05-14", "2026-12-01")).toBe(31);
    expect(turningAge(`${UNKNOWN_YEAR}-05-14`, "2026-12-01")).toBeNull();
  });
});
