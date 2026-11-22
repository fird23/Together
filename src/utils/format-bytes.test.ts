import { describe, expect, it } from "vitest";
import { formatBytes } from "@/utils/format-bytes";

describe("formatBytes", () => {
  it("переводит в понятные единицы", () => {
    expect(formatBytes(0)).toBe("0 КБ");
    expect(formatBytes(512)).toBe("512 Б");
    expect(formatBytes(2048)).toBe("2 КБ");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1,5 МБ");
    expect(formatBytes(250 * 1024 * 1024)).toBe("250 МБ");
    expect(formatBytes(3.2 * 1024 ** 3)).toBe("3,2 ГБ");
  });
});
