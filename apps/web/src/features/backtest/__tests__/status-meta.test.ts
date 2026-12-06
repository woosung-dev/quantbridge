// Sprint FE-04: status → badge meta mapping 검증 (UI regression 방지).
// C 이식 S4: 라벨은 용어 SSOT(BACKTEST_STATUS_LABEL)로 이관.

import { describe, expect, it } from "vitest";

import { BACKTEST_STATUS_LABEL } from "../labels";
import { BacktestStatusSchema } from "../schemas";

describe("BACKTEST_STATUS_LABEL coverage", () => {
  it("BACKTEST_STATUS_LABEL(용어 SSOT) covers every enum with a string label", () => {
    const enumValues = BacktestStatusSchema.options;
    for (const v of enumValues) {
      expect(typeof BACKTEST_STATUS_LABEL[v].label).toBe("string");
    }
  });
});
