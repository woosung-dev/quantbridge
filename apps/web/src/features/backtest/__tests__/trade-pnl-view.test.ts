// 「보유 중」 거래의 손익 칸이 무엇을 어떤 이름으로 적는지 잰다.
import { describe, expect, it } from "vitest";

import { BacktestConfigSchema, type TradeItem } from "../schemas";
import { deriveSingleOpenPnl, isOpenPnlMarkedToClose, viewTradePnl } from "../trade-pnl-view";

const CLOSED: TradeItem = {
  trade_index: 0,
  direction: "long",
  status: "closed",
  entry_time: "2026-01-01T00:00:00Z",
  exit_time: "2026-01-02T00:00:00Z",
  entry_price: 100,
  exit_price: 110,
  size: 10,
  pnl: 99,
  return_pct: 0.099,
  fees: 1,
};
const OPEN: TradeItem = {
  ...CLOSED,
  status: "open",
  exit_time: null,
  exit_price: null,
  pnl: -0.69,
  return_pct: -0.00069,
  fees: 0.69,
};

describe("deriveSingleOpenPnl", () => {
  it("미청산이 정확히 1건일 때만 실행 전체의 open_pnl 을 그 거래의 것으로 쓴다", () => {
    expect(deriveSingleOpenPnl({ total_open_trades: 1, open_pnl: 41.57 })).toBe(41.57);
    expect(deriveSingleOpenPnl({ total_open_trades: 2, open_pnl: 41.57 })).toBeNull();
    expect(deriveSingleOpenPnl({ total_open_trades: 1, open_pnl: null })).toBeNull();
    expect(deriveSingleOpenPnl({ open_pnl: 41.57 })).toBeNull();
  });
});

describe("isOpenPnlMarkedToClose", () => {
  it("Pine 으로 확인된 실행(execution_policy = null)만 종가 평가액으로 본다", () => {
    const of = (raw: object) => isOpenPnlMarkedToClose(BacktestConfigSchema.parse(raw));
    expect(of({ execution_policy: null })).toBe(true);
    expect(of({ execution_policy: "code_v1" })).toBe(false);
    expect(of({ execution_policy: "code_research_v1" })).toBe(false);
    // 확인하지 못한 실행은 Pine 으로 추측하지 않는다.
    expect(of({})).toBe(false);
    expect(isOpenPnlMarkedToClose(null)).toBe(false);
    expect(isOpenPnlMarkedToClose(undefined)).toBe(false);
  });
});

describe("viewTradePnl", () => {
  it("청산된 거래는 원래 값 그대로이고 이름을 붙이지 않는다", () => {
    expect(viewTradePnl(CLOSED, 41.57)).toEqual({ pnl: 99, returnPct: 0.099, label: null });
  });

  it("종가 평가액으로 확인되면 「평가손익」과 진입 명목가 대비 수익률을 적는다", () => {
    const view = viewTradePnl(OPEN, 41.57, true);
    expect(view).toMatchObject({ pnl: 41.57, label: "평가손익" });
    expect(view.title).toContain("마지막 봉 종가로 평가한 값");
    expect(view.returnPct).toBeCloseTo(0.04157, 10);
  });

  it("코드 전략의 open_pnl 은 확정분이 섞인 나머지라 「평가손익」이라 부르지 않는다", () => {
    // 절반 익절 뒤 잔량 보유로 끝난 실행 — 잔량 평가는 -9.98 인데 open_pnl 은 +37.23 이다.
    const view = viewTradePnl({ ...OPEN, pnl: 47.2057 }, 37.2257);
    expect(view).toMatchObject({ pnl: 37.2257, label: "확정분·비용 포함" });
    expect(`${view.label} ${view.title}`).not.toMatch(/평가|종가|실현된 손익이 아닙니다/);
  });

  it("평가손익을 모르면 비용뿐인 값에 「진입 비용」이라 적는다", () => {
    expect(viewTradePnl(OPEN, null)).toMatchObject({ pnl: -0.69, label: "진입 비용" });
  });

  it("부분 청산 실현분이 섞인 값은 「진입 비용」이라 부르지 않는다", () => {
    expect(viewTradePnl({ ...OPEN, pnl: 12.3 }, null)).toMatchObject({
      pnl: 12.3,
      label: "평가손익 제외",
    });
  });
});
