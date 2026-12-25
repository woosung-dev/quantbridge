// 「보유 중」 거래의 손익이 두 화면(리포트·/trades)까지 실제로 이어지는지, 그리고 실행기에 따라
// 이름이 갈리는지 잰다. 표 컴포넌트 단독 테스트는 셸의 prop 이 끊겨도 초록이라 못 본다.
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BacktestConfig, BacktestDetail, TradeItem } from "@/features/backtest/schemas";

const ID = "11111111-2222-4333-8444-555555555555";

const CLOSED: TradeItem = {
  trade_index: 0,
  direction: "long",
  status: "closed",
  entry_time: "2026-01-01T00:00:00Z",
  exit_time: "2026-01-02T00:00:00Z",
  entry_price: 100,
  exit_price: 99,
  size: 10,
  pnl: -10,
  return_pct: -0.01,
  fees: 1,
};
const OPEN: TradeItem = {
  ...CLOSED,
  trade_index: 1,
  status: "open",
  exit_time: null,
  exit_price: null,
  pnl: -0.69,
  return_pct: -0.00069,
  fees: 0.69,
};

let detail: BacktestDetail;

vi.mock("@/features/backtest/hooks", () => ({
  useBacktest: () => ({ data: detail, isLoading: false, isError: false }),
  useBacktests: () => ({ data: undefined, isLoading: false, isError: false }),
  useAllBacktestTrades: () => ({
    data: { items: [CLOSED, OPEN], total: 2, truncated: false },
    isLoading: false,
    isError: false,
    error: null,
  }),
  useStressTest: () => ({ data: undefined, isLoading: false, isError: false, error: null }),
  useStressTestHistory: () => ({ data: undefined, isLoading: false, isError: false }),
  useCreateMonteCarlo: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateWalkForward: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateCostAssumption: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateParamStability: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/components/charts/trading-chart", () => ({ TradingChart: () => null }));
vi.mock("@/features/backtest/components/backtest-strategy-link", () => ({
  BacktestStrategyLink: () => null,
}));

import { BacktestReportShell } from "@/features/backtest/components/report/backtest-report-shell";
import { TradeDetailShell } from "@/features/backtest/components/trades/trade-detail-shell";

function makeDetail(config: BacktestConfig | null): BacktestDetail {
  return {
    id: ID,
    strategy_id: ID,
    symbol: "BTC/USDT",
    timeframe: "1h",
    period_start: "2026-01-01T00:00:00Z",
    period_end: "2026-02-01T00:00:00Z",
    status: "completed",
    created_at: "2026-02-01T00:00:00Z",
    completed_at: "2026-02-01T00:00:00Z",
    initial_capital: 10_000,
    config,
    metrics: {
      total_return: 0.003157,
      sharpe_ratio: 1,
      max_drawdown: -0.01,
      win_rate: 0,
      num_trades: 2,
      completed_trades: 1,
      total_open_trades: 1,
      net_profit_abs: -10,
      open_pnl: 41.57,
    },
  };
}

function ReportScreen() {
  return <BacktestReportShell backtest={detail} currentId={ID} />;
}
function TradesScreen() {
  return <TradeDetailShell id={ID} />;
}

/** 「보유 중」 행의 손익 칸. */
function openPnlCell(): HTMLElement {
  const cell = screen.getByText("보유 중").closest("tr")?.querySelector<HTMLElement>("td[title]");
  if (cell == null) throw new Error("보유 중 행에 손익 칸이 없다");
  return cell;
}

beforeEach(() => {
  detail = makeDetail({ execution_policy: null });
});

describe.each([
  ["리포트", ReportScreen],
  ["/trades", TradesScreen],
] as const)("%s 화면의 보유 중 거래", (_name, Screen) => {
  it("Pine 실행은 진입 비용이 아니라 open_pnl 을 「평가손익」으로 보여 준다", () => {
    render(<Screen />);
    const cell = openPnlCell();
    expect(cell).toHaveTextContent("41.57");
    expect(cell).toHaveTextContent("평가손익");
    expect(cell.title).toContain("마지막 봉 종가로 평가한 값");
    expect(cell).not.toHaveTextContent("0.69");
  });

  it.each([
    ["code_v1", { execution_policy: "code_v1" }],
    ["code_research_v1", { execution_policy: "code_research_v1" }],
    ["실행기를 모르는 응답", null],
  ] as const)("%s 는 같은 값을 「평가손익」이라 부르지 않는다", (_policy, config) => {
    detail = makeDetail(config);
    render(<Screen />);
    const cell = openPnlCell();
    expect(cell).toHaveTextContent("41.57");
    expect(cell).toHaveTextContent("확정분·비용 포함");
    expect(`${cell.textContent} ${cell.title}`).not.toMatch(/평가|종가/);
  });
});

describe("리포트의 손익 대조 줄", () => {
  it("Pine 실행만 「미청산 평가손익」이라 적는다", () => {
    render(<ReportScreen />);
    expect(screen.getByTestId("pnl-reconciliation")).toHaveTextContent(
      "실현 순손익 -10.00 + 미청산 평가손익 +41.57 = 기말 손익 +31.57 USDT",
    );
  });

  it.each([
    ["code_v1", { execution_policy: "code_v1" }],
    ["code_research_v1", { execution_policy: "code_research_v1" }],
    ["실행기를 모르는 응답", null],
  ] as const)("%s 는 리포트 어디에도 「평가손익」을 적지 않는다", (_policy, config) => {
    detail = makeDetail(config);
    const { container } = render(<ReportScreen />);
    expect(screen.getByTestId("pnl-reconciliation")).toHaveTextContent(
      "청산 완료 거래 순손익 -10.00 + 미청산 거래 손익 +41.57 = 기말 손익 +31.57 USDT",
    );
    expect(container).not.toHaveTextContent("평가손익");
  });
});
