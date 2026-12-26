import { describe, expect, it } from "vitest";
import { PINE_FUNCTION_LEXICON } from "@/features/strategy/pine-lexicon";

describe("PINE_FUNCTION_LEXICON", () => {
  it("covers 14 stdlib functions", () => {
    const stdlib = [
      "ta.sma",
      "ta.ema",
      "ta.rma",
      "ta.rsi",
      "ta.atr",
      "ta.stdev",
      "ta.crossover",
      "ta.crossunder",
      "ta.cross",
      "ta.highest",
      "ta.lowest",
      "ta.change",
      "nz",
      "na",
    ];
    for (const name of stdlib) {
      expect(PINE_FUNCTION_LEXICON[name], `missing: ${name}`).toBeDefined();
    }
  });

  // T-G: schema guard — 새 엔트리 추가 시 빈 summary/purpose 회귀 방지
  it("every lexicon entry has non-empty summary and meaningful purpose", () => {
    const entries = Object.entries(PINE_FUNCTION_LEXICON);
    expect(entries.length).toBeGreaterThan(20);
    for (const [name, desc] of entries) {
      expect(desc.summary.length, `${name}: summary empty`).toBeGreaterThan(0);
      expect(desc.purpose.length, `${name}: purpose too short`).toBeGreaterThan(9);
    }
  });
});
