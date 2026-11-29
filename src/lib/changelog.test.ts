import { describe, expect, it } from "vitest";
import pkg from "../../package.json";
import { APP_VERSION, RELEASES, compareVersions, isValidVersion, releasesSince } from "@/lib/changelog";

describe("версии и список изменений", () => {
  it("версия в package.json совпадает с последней записью списка изменений", () => {
    expect(pkg.version).toBe(APP_VERSION);
  });
  it("все версии корректны, не повторяются и идут от новых к старым", () => {
    for (const r of RELEASES) {
      expect(isValidVersion(r.version)).toBe(true);
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.changes.length).toBeGreaterThan(0);
    }
    for (let i = 1; i < RELEASES.length; i++) expect(compareVersions(RELEASES[i - 1].version, RELEASES[i].version)).toBeGreaterThan(0);
  });
  it("сравнивает версии по числам, а не по строкам", () => {
    expect(compareVersions("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("0.9.9", "1.0.0")).toBeLessThan(0);
  });
  it("показывает только то, что новее виденного", () => {
    expect(releasesSince(null)).toHaveLength(1);
    expect(releasesSince(APP_VERSION)).toHaveLength(0);
    expect(releasesSince("0.1.0")[0]?.version).toBe(APP_VERSION);
    expect(releasesSince("мусор")).toHaveLength(1);
  });
});
