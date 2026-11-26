import { describe, expect, it } from "vitest";
import { normalizeDecor } from "@/lib/decor-store";

describe("режим украшений", () => {
  it("по умолчанию украшения только в верхней панели", () => {
    expect(normalizeDecor(null)).toBe("top");
    expect(normalizeDecor("что-то странное")).toBe("top");
  });
  it("прежние значения сохраняются как выбор человека", () => {
    expect(normalizeDecor("off")).toBe("off");
    expect(normalizeDecor("on")).toBe("full");
    expect(normalizeDecor("full")).toBe("full");
  });
});
