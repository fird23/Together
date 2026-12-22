import { describe, expect, it } from "vitest";
import { addHash, parseWishHash } from "@/lib/wishlist-tabs";

describe("якоря страницы желаний", () => {
  it("#new открывает форму вишлиста, как и раньше", () => {
    expect(parseWishHash("#new")).toEqual({ tab: "wishes", add: true });
  });
  it("понимает вкладки и форму добавления на них", () => {
    expect(parseWishHash("#watch")).toEqual({ tab: "watch", add: false });
    expect(parseWishHash("#read-new")).toEqual({ tab: "read", add: true });
    expect(parseWishHash("#savings-new")).toEqual({ tab: "savings", add: true });
  });
  it("пустой и незнакомый якорь не меняет вкладку", () => {
    expect(parseWishHash("")).toBeNull();
    expect(parseWishHash("#")).toBeNull();
    expect(parseWishHash("#something")).toBeNull();
    expect(parseWishHash("#something-new")).toBeNull();
  });
  it("якорь добавления разбирается обратно", () => {
    for (const tab of ["wishes", "watch", "read", "savings"] as const) expect(parseWishHash(addHash(tab))).toEqual({ tab, add: true });
  });
});
