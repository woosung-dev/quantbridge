// Sprint FE-04: formatter unit tests.

import { describe, expect, it } from "vitest";

import { formatCurrency, formatDate, formatDateTime, formatPercent } from "../utils";

describe("formatPercent", () => {
  it("converts fraction to percent with 2 decimals", () => {
    expect(formatPercent(0.1523)).toBe("15.23%");
  });
  it("handles negative", () => {
    expect(formatPercent(-0.05)).toBe("-5.00%");
  });
  it("returns em dash for non-finite", () => {
    expect(formatPercent(Number.NaN)).toBe("—");
  });
});

describe("formatCurrency", () => {
  it("formats with thousands separator and 2 decimals", () => {
    expect(formatCurrency(12345.678)).toBe("12,345.68");
  });
  it("returns em dash for non-finite", () => {
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe("—");
  });
  // 포매터를 자릿수별로 캐시한다 — 출력은 종전 toLocaleString 과 같아야 하고,
  // 자릿수를 바꿔 부를 때 앞 호출의 포매터가 새면 안 된다.
  it("자릿수별 캐시 포매터 출력이 toLocaleString 과 같다", () => {
    const values = [0, -0.005, 1234.5, -98765.4321, 0.12345678];
    for (const digits of [2, 4, 0, 2, 8, 4]) {
      for (const v of values) {
        expect(formatCurrency(v, digits)).toBe(
          v.toLocaleString("en-US", {
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
          }),
        );
      }
    }
  });
});

describe("formatDate", () => {
  it("formats ISO to YYYY-MM-DD (UTC)", () => {
    expect(formatDate("2024-03-15T18:30:00+00:00")).toBe("2024-03-15");
  });
});

describe("formatDateTime", () => {
  it("formats ISO to YYYY-MM-DD HH:mm (UTC)", () => {
    expect(formatDateTime("2024-03-15T18:30:00+00:00")).toBe("2024-03-15 18:30");
  });
  it("returns em dash for null", () => {
    expect(formatDateTime(null)).toBe("—");
  });
});
