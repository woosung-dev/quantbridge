// 차트 위 일반 휠은 페이지로, Ctrl/⌘+휠은 차트로 가는지 잰다.
//
// 가짜 TradingChart 는 lightweight-charts 4.2.3 과 같은 모양으로 wheel 을 듣는다 — 자기 요소에
// 네이티브 리스너(passive: false)를 달고 무조건 preventDefault 한다. defaultPrevented 가 곧
// 「페이지가 스크롤되지 않는다」이다.
import { render, screen } from "@testing-library/react";
import { useEffect, useRef } from "react";
import { describe, expect, it, vi } from "vitest";

import type { TradeItem } from "@/features/backtest/schemas";

vi.mock("@/components/charts/trading-chart", () => ({
  TradingChart: function FakeTradingChart() {
    const ref = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
      const el = ref.current;
      const onWheel = (event: Event) => event.preventDefault();
      el?.addEventListener("wheel", onWheel, { passive: false });
      return () => el?.removeEventListener("wheel", onWheel);
    }, []);
    return <div data-testid="fake-chart" ref={ref} />;
  },
}));
vi.mock("@/features/backtest/hooks", () => ({
  useTradeOhlcv: () => ({
    data: {
      timeframe: "1h",
      entry_time: "2026-01-01T00:00:00Z",
      exit_time: "2026-01-01T01:00:00Z",
      pad_bars: 4,
      stride: 1,
      bars: [{ time: "2026-01-01T00:00:00Z", open: 1, high: 1, low: 1, close: 1, volume: 1 }],
    },
    isLoading: false,
    isError: false,
    error: null,
  }),
}));

import { CHART_WHEEL_HINT } from "@/features/backtest/components/charts/chart-wheel";
import { EquityChartV2 } from "@/features/backtest/components/charts/equity-chart-v2";
import { TradePnlPane } from "@/features/backtest/components/report/trade-pnl-pane";
import { TradeRangeChart } from "@/features/backtest/components/trades/trade-range-chart";

const TRADE: TradeItem = {
  trade_index: 0,
  direction: "long",
  status: "closed",
  entry_time: "2026-01-01T00:00:00Z",
  exit_time: "2026-01-01T01:00:00Z",
  entry_price: 1,
  exit_price: 1,
  size: 1,
  pnl: 1,
  return_pct: 0.01,
  fees: 0,
};

/** 차트가 휠을 가져갔으면 true (= 페이지는 스크롤되지 않는다). */
function chartTakesWheel(chart: HTMLElement, init: WheelEventInit = {}): boolean {
  const event = new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true, ...init });
  chart.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("차트 휠", () => {
  it.each([
    [
      "자산 곡선·낙폭",
      2,
      <EquityChartV2
        key="equity"
        initialCapital={10_000}
        equityCurve={[
          { timestamp: "2026-01-01T00:00:00Z", value: 10_000 },
          { timestamp: "2026-01-02T00:00:00Z", value: 9_900 },
        ]}
      />,
    ],
    ["거래별 순손익", 1, <TradePnlPane key="pnl" trades={[TRADE]} height={120} />],
    [
      "거래 구간 가격",
      1,
      <TradeRangeChart key="range" backtestId="bt" tradeIndex={0} trade={TRADE} />,
    ],
  ])("%s — 일반 휠은 페이지가, Ctrl/⌘+휠은 차트가 받는다", (_name, chartCount, ui) => {
    render(ui);
    const charts = screen.getAllByTestId("fake-chart");
    expect(charts).toHaveLength(chartCount);
    for (const chart of charts) {
      expect(chartTakesWheel(chart)).toBe(false);
      expect(chartTakesWheel(chart, { ctrlKey: true })).toBe(true);
      expect(chartTakesWheel(chart, { metaKey: true })).toBe(true);
    }
  });

  it("확대 방법을 차트 가까이에 적는다", () => {
    render(<TradeRangeChart backtestId="bt" tradeIndex={0} trade={TRADE} />);
    expect(screen.getByTestId("trade-range-chart")).toHaveTextContent(CHART_WHEEL_HINT);
  });

  it("자산 곡선 카드에도 확대 방법을 적는다", () => {
    render(
      <EquityChartV2
        initialCapital={10_000}
        equityCurve={[
          { timestamp: "2026-01-01T00:00:00Z", value: 10_000 },
          { timestamp: "2026-01-02T00:00:00Z", value: 9_900 },
        ]}
      />,
    );
    expect(screen.getByText(CHART_WHEEL_HINT)).toBeInTheDocument();
  });
});
