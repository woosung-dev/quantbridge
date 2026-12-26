// 진행 중 카드 문구가 폴링 간격 숫자를 적지 않는지, 완료를 스크린리더에 알리는지 고정한다.
// 실제 폴링(hooks.ts POLL_INTERVAL_MS)은 2초인데 문구가 「30초 간격」을 안내했다(#874 이후 갱신 누락).

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BacktestDetail, BacktestProgressResponse } from "@/features/backtest/schemas";

let progressStatus: BacktestProgressResponse["status"] | undefined;
let detailData: BacktestDetail;

vi.mock("@/features/backtest/hooks", () => ({
  useBacktest: () => ({
    data: detailData,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    error: null,
  }),
  useBacktestProgress: () => ({
    data: progressStatus
      ? {
          backtest_id: "x",
          status: progressStatus,
          started_at: null,
          completed_at: null,
          error: null,
          stale: false,
        }
      : undefined,
    refetch: vi.fn(),
  }),
  useBacktestTrades: () => ({
    data: { items: [], total: 0, limit: 200, offset: 0 },
    isLoading: false,
    isError: false,
    error: null,
  }),
  useAllBacktestTrades: () => ({
    data: { items: [], total: 0, truncated: false },
    isLoading: false,
    isError: false,
    error: null,
  }),
  useCreateBacktest: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateBacktestShare: () => ({ mutate: vi.fn(), isPending: false }),
  useRevokeBacktestShare: () => ({ mutate: vi.fn(), isPending: false }),
  useStressTest: () => ({
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
  }),
  useStressTestHistory: () => ({ data: undefined, isLoading: false, isError: false }),
  useCreateMonteCarlo: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateWalkForward: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateCostAssumption: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateParamStability: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// [BL-859] 결과 화면 헤더가 전략명을 그리려 useStrategy 를 부른다 — 이 테스트는 QueryClient 가 없다.
vi.mock("@/features/strategy/hooks", () => ({
  useStrategy: () => ({ data: undefined, isLoading: false }),
}));

import { BacktestDetailView } from "@/features/backtest/components/backtest-detail-view";

const BASE_DETAIL = {
  id: "abc12345-1111-1111-1111-111111111111",
  strategy_id: "11111111-1111-1111-1111-111111111111",
  symbol: "BTC/USDT",
  timeframe: "1h",
  period_start: "2026-01-01T00:00:00Z",
  period_end: "2026-02-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
  completed_at: null,
  initial_capital: 10000,
  metrics: null,
  equity_curve: null,
  config: null,
  error: null,
};

beforeEach(() => {
  progressStatus = undefined;
});

describe("BacktestDetailView — 진행 중 카드 문구", () => {
  it.each(["queued", "running"] as const)(
    "status=%s 문구에 폴링 간격 숫자를 적지 않는다",
    (status) => {
      progressStatus = status;
      detailData = { ...BASE_DETAIL, status } as unknown as BacktestDetail;
      render(<BacktestDetailView id={BASE_DETAIL.id} />);
      const card = screen.getByTestId("backtest-in-progress");
      expect(card.textContent).not.toMatch(/\d+\s*초 간격/);
      expect(card).toHaveTextContent("화면이 자동으로 채워집니다");
    },
  );
});

describe("BacktestDetailView — 완료 알림", () => {
  const METRICS = {
    total_return: 0.1,
    annual_return_pct: 0.5,
    sharpe_ratio: 1.5,
    max_drawdown: 0.1,
    num_trades: 5,
  };

  it("미리 떠 있던 status 한 줄이 결과가 실제로 그려질 때만 채워진다", () => {
    progressStatus = "running";
    detailData = { ...BASE_DETAIL, status: "running" } as unknown as BacktestDetail;
    const { rerender } = render(<BacktestDetailView id={BASE_DETAIL.id} />);
    const status = screen.getByTestId("backtest-finish-status");
    expect(status).toHaveAttribute("role", "status");
    expect(status).toBeEmptyDOMElement();

    // 진행 상태만 완료 — 결과를 아직 불러오는 중이다.
    progressStatus = "completed";
    rerender(<BacktestDetailView id={BASE_DETAIL.id} />);
    expect(screen.getByTestId("backtest-finish-status")).toBe(status);
    expect(status).toBeEmptyDOMElement();

    detailData = {
      ...BASE_DETAIL,
      status: "completed",
      metrics: METRICS,
    } as unknown as BacktestDetail;
    rerender(<BacktestDetailView id={BASE_DETAIL.id} />);
    expect(screen.getByTestId("backtest-report-shell")).toBeInTheDocument();
    expect(screen.getByTestId("backtest-finish-status")).toBe(status);
    expect(status).toHaveTextContent("백테스트가 완료됐습니다. 결과를 확인할 수 있습니다.");
  });

  it.each(["failed", "cancelled"] as const)(
    "status=%s 는 비워 둔다 (상태 박스가 이미 알린다)",
    (status) => {
      progressStatus = status;
      detailData = { ...BASE_DETAIL, status } as unknown as BacktestDetail;
      render(<BacktestDetailView id={BASE_DETAIL.id} />);
      expect(screen.getByTestId("backtest-finish-status")).toBeEmptyDOMElement();
    },
  );
});
