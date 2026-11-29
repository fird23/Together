import { describe, expect, it } from "vitest";
import { isApkNewer, parseApkInfo } from "@/lib/android-app";

const ok = { versionCode: 3, versionName: "0.9.1", apkUrl: "/android/together.apk", notes: "Исправления", sizeMb: 8.4 };

describe("описание сборки Android", () => {
  it("принимает корректный version.json", () => {
    expect(parseApkInfo(ok)).toEqual(ok);
    expect(parseApkInfo({ ...ok, apkUrl: "https://github.com/u/r/releases/download/v1/together.apk" })?.apkUrl).toContain("github.com");
  });
  it("не принимает пустую или небезопасную ссылку и неверные номера", () => {
    expect(parseApkInfo({ ...ok, apkUrl: "" })).toBeNull();
    expect(parseApkInfo({ ...ok, apkUrl: "//evil.example/a.apk" })).toBeNull();
    expect(parseApkInfo({ ...ok, apkUrl: "http://example.com/a.apk" })).toBeNull();
    expect(parseApkInfo({ ...ok, apkUrl: "javascript:alert(1)" })).toBeNull();
    expect(parseApkInfo({ ...ok, versionCode: 0 })).toBeNull();
    expect(parseApkInfo({ ...ok, versionCode: "x" })).toBeNull();
    expect(parseApkInfo({ ...ok, versionName: "" })).toBeNull();
    expect(parseApkInfo(null)).toBeNull();
  });
  it("сравнивает по номеру сборки, а не по тексту версии", () => {
    expect(isApkNewer(parseApkInfo(ok)!, 2)).toBe(true);
    expect(isApkNewer(parseApkInfo(ok)!, 3)).toBe(false);
    expect(isApkNewer(parseApkInfo(ok)!, 10)).toBe(false);
  });
});
