// 백테스트 요청 스키마 경계값 — 백엔드(backtest/schemas.py · strict_decimal_input.py)와 같은 자리에서 갈려야 한다.

import { describe, expect, it } from "vitest";

import {
  CostAssumptionParamsSchema,
  CreateBacktestRequestSchema,
  EquityPointSchema,
  ParamStabilityParamsSchema,
} from "../schemas";

const VALID_REQUEST = {
  strategy_id: "11111111-1111-4111-8111-111111111111",
  symbol: "BTC/USDT",
  timeframe: "1h" as const,
  period_start: "2024-01-01T00:00:00+00:00",
  period_end: "2024-01-31T00:00:00+00:00",
  initial_capital: 10000,
};

interface ParseOutcome {
  success: boolean;
  error?: { issues: ReadonlyArray<{ path: PropertyKey[]; message: string }> };
}

/** 실패 사유를 path·message 로만 추린다. 통과하면 빈 배열이다. */
function issuesOf(result: ParseOutcome) {
  return (result.error?.issues ?? []).map(({ path, message }) => ({ path, message }));
}

describe("CreateBacktestRequestSchema 경계값", () => {
  // 윤일 3번(2016·2020·2024)이 든 10년 = 3653일. 상한 비교가 < 로 바뀌면 10년 요청이 막힌다.
  it("기간이 정확히 3653일이면 통과하고 1초만 넘어도 period_end 에서 거부한다", () => {
    const tenYears = { ...VALID_REQUEST, period_start: "2016-01-01T00:00:00+00:00" };

    const atCap = CreateBacktestRequestSchema.safeParse({
      ...tenYears,
      period_end: "2026-01-01T00:00:00+00:00",
    });
    const overCap = CreateBacktestRequestSchema.safeParse({
      ...tenYears,
      period_end: "2026-01-01T00:00:01+00:00",
    });

    expect(atCap.success).toBe(true);
    expect(overCap.success).toBe(false);
    expect(issuesOf(overCap)).toEqual([
      { path: ["period_end"], message: "백테스트 기간은 최대 3653일입니다" },
    ]);
  });

  // 유형만 보내면 백엔드가 422 를 낸다. 폼은 값 입력칸에 오류를 붙여야 한다.
  it("default_qty_type 만 있고 default_qty_value 가 없으면 default_qty_value 에서 거부한다", () => {
    const result = CreateBacktestRequestSchema.safeParse({
      ...VALID_REQUEST,
      default_qty_type: "strategy.cash",
    });

    expect(result.success).toBe(false);
    expect(issuesOf(result)).toEqual([
      {
        path: ["default_qty_value"],
        message: "default_qty_type 와 default_qty_value 는 함께 명시 또는 함께 None",
      },
    ]);
  });

  // 백엔드 Field(gt=0, le=100) 와 같은 열린 하한·닫힌 상한이다.
  it("position_size_pct 는 0 을 거부하고 100 은 허용하고 100.01 은 거부한다", () => {
    const parseWithPct = (position_size_pct: number) =>
      CreateBacktestRequestSchema.safeParse({ ...VALID_REQUEST, position_size_pct });

    const zero = parseWithPct(0);
    const full = parseWithPct(100);
    const over = parseWithPct(100.01);

    expect(zero.success).toBe(false);
    expect(issuesOf(zero).map((issue) => issue.path)).toEqual([["position_size_pct"]]);
    expect(full.data?.position_size_pct).toBe(100);
    expect(over.success).toBe(false);
    expect(issuesOf(over).map((issue) => issue.path)).toEqual([["position_size_pct"]]);
  });

  // 문자열로 비교하면 "2023…" < "2024…" 라 정상 요청이 거부된다.
  it("오프셋이 다른 기간은 문자열이 아니라 시각으로 비교한다", () => {
    const result = CreateBacktestRequestSchema.safeParse({
      ...VALID_REQUEST,
      period_start: "2024-01-01T00:00:00+09:00", // = 2023-12-31T15:00Z
      period_end: "2023-12-31T16:00:00+00:00",
    });

    expect(issuesOf(result)).toEqual([]);
    expect(result.data?.period_end).toBe("2023-12-31T16:00:00+00:00");
  });
});

describe("decimalString (EquityPointSchema 경유)", () => {
  // Python str(Decimal) 은 작은 값을 지수로 적는다. 응답 쪽이 이를 거부하면 곡선 전체가 안 열린다.
  it("지수 표기 '1E-7' 은 숫자로 읽고 빈 문자열은 거부한다", () => {
    const timestamp = "2024-01-01T00:00:00+00:00";

    const exponent = EquityPointSchema.safeParse({ timestamp, value: "1E-7" });
    const empty = EquityPointSchema.safeParse({ timestamp, value: "" });

    expect(exponent.data?.value).toBe(0.0000001);
    expect(empty.success).toBe(false);
    expect(issuesOf(empty)).toEqual([{ path: ["value"], message: "non-finite decimal string: " }]);
  });
});

describe("param_grid 값 문법", () => {
  // Number() 로는 전부 유한한 값이다. 백엔드 StrictDecimalInput 이 거부하므로 요청 전에 막아야 한다.
  it.each(["1e-3", ".5", "+1"])(
    "비용 가정 fees 값 '%s' 는 finite Decimal 이 아니라 거부한다",
    (fee) => {
      const result = CostAssumptionParamsSchema.safeParse({
        param_grid: { fees: [fee], slippage: ["0.0005"] },
      });

      expect(result.success).toBe(false);
      expect(issuesOf(result)).toEqual([
        { path: ["param_grid", "fees", 0], message: expect.stringContaining("finite Decimal") },
      ]);
    },
  );

  // 숫자 문법은 맞지만 double 로 바꾸면 Infinity 다. 통과하면 워커 안에서 inf 로 번진다.
  it("파라미터 안정성 값이 9 를 400 번 이은 수면 finite Decimal 이 아니라 거부한다", () => {
    const result = ParamStabilityParamsSchema.safeParse({
      param_grid: { emaPeriod: ["9".repeat(400)], stopLossPct: ["1.0"] },
    });

    expect(result.success).toBe(false);
    expect(issuesOf(result)).toEqual([
      { path: ["param_grid", "emaPeriod", 0], message: expect.stringContaining("finite Decimal") },
    ]);
  });
});
