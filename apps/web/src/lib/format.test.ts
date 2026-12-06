import { describe, expect, it } from "vitest";

import { EMPTY_CELL } from "@/lib/labels";

import { formatDate, formatDateTime, formatPercent, formatTimeSeconds } from "./format";

describe("formatDateTime", () => {
  it("UTC 로 YYYY-MM-DD HH:mm 을 찍는다", () => {
    expect(formatDateTime("2026-11-16T09:05:07Z")).toBe("2026-11-16 09:05");
    expect(formatDateTime("2026-11-16T09:05:07+09:00")).toBe("2026-11-16 00:05");
  });

  it("epoch ms 숫자를 받는다", () => {
    expect(formatDateTime(1_700_000_000_000)).toBe("2023-11-14 22:13");
  });

  it.each([null, undefined, "", "garbage", 0])("빈값·파싱 불가 %s → EMPTY_CELL", (v) => {
    expect(formatDateTime(v)).toBe(EMPTY_CELL);
  });
});

describe("formatTimeSeconds", () => {
  it("UTC 로 HH:mm:ss 를 찍는다", () => {
    expect(formatTimeSeconds("2026-11-16T09:05:07Z")).toBe("09:05:07");
    expect(formatTimeSeconds("2026-11-16T09:05:07+09:00")).toBe("00:05:07");
  });

  it("파싱 불가면 원값을 돌려준다", () => {
    expect(formatTimeSeconds("garbage")).toBe("garbage");
  });
});

describe("formatPercent", () => {
  it("비율을 소수점 2자리 % 로 찍는다", () => {
    expect(formatPercent(0.1523)).toBe("15.23%");
  });

  it("유한수가 아니면 대시", () => {
    expect(formatPercent(Number.NaN)).toBe("—");
  });
});

describe("formatDate", () => {
  it("UTC 로 YYYY-MM-DD 를 찍는다", () => {
    expect(formatDate("2026-11-16T23:59:00Z")).toBe("2026-11-16");
    expect(formatDate(1_700_000_000_000)).toBe("2023-11-14");
  });

  it("파싱 불가면 원값을 돌려준다", () => {
    expect(formatDate("bad")).toBe("bad");
  });
});
