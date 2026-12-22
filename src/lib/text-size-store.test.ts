import { describe, expect, it } from "vitest";
import { normalizeTextSize } from "@/lib/text-size-store";

describe("размер текста", () => {
  it("понимает три размера, остальное считает обычным", () => {
    expect(normalizeTextSize("large")).toBe("large");
    expect(normalizeTextSize("xlarge")).toBe("xlarge");
    expect(normalizeTextSize("normal")).toBe("normal");
    expect(normalizeTextSize(null)).toBe("normal");
    expect(normalizeTextSize("huge")).toBe("normal");
  });
});
