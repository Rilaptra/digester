import { describe, expect, test } from "bun:test";
import {
  estimateTokens,
  formatSize,
  padEndVisual,
  truncateVisual,
  visibleWidth,
} from "../src/utils/formatting.js";

describe("formatSize", () => {
  test("0 bytes → 0 B", () => {
    expect(formatSize(0)).toBe("0 B");
  });
  test("KB & MB", () => {
    expect(formatSize(1024)).toBe("1.00 KB");
    expect(formatSize(1572864)).toBe("1.50 MB");
  });
});

describe("estimateTokens", () => {
  test("monotonic & formatted", () => {
    const small = estimateTokens(100);
    const large = estimateTokens(500_000);
    expect(small).toBeTypeOf("string");
    expect(large.endsWith("k")).toBe(true);
    // Lebih besar input → nilai token lebih besar
    expect(Number.parseFloat(large)).toBeGreaterThan(Number.parseFloat(small));
  });
});

describe("ANSI-aware helpers", () => {
  const red = "\x1b[31mabc\x1b[0m";

  test("visibleWidth ignores ANSI codes", () => {
    expect(visibleWidth(red)).toBe(3);
    expect(visibleWidth("")).toBe(0);
  });

  test("padEndVisual pads by visual width", () => {
    expect(visibleWidth(padEndVisual(red, 5))).toBe(5);
    expect(visibleWidth(padEndVisual("abcdef", 3))).toBe(6); // no-op
  });

  test("truncateVisual adds ellipsis", () => {
    expect(truncateVisual("abcdef", 4)).toBe("abc…");
    expect(truncateVisual("abc", 10)).toBe("abc");
  });
});
