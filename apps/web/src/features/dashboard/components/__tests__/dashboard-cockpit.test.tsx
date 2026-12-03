// 워크스페이스 대시보드 코크핏 테스트 (S7) — 실행 표 4상태 + 정직성 규율.
// 훅은 데이터 페치를 격리하려 mock 한다 (dashboard-shell.test.tsx 관례). TradingChart 는
// lightweight-charts 의존을 피해 스텁으로 갈아끼운다.

import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const useLiveSessionsMock = vi.fn();
const useLiveSessionsAggregateMock = vi.fn();
const useUnrealizedPnlEstimateMock = vi.fn();
const useExchangeAccountsMock = vi.fn();
const useStrategiesMock = vi.fn();
const useBacktestsMock = vi.fn();
const useOptimizationRunsMock = vi.fn();

// BL-662 — 코크핏이 배럴 대신 직접 경로로 받으므로 mock 도 같은 경로여야 한다.
vi.mock("@/features/live-sessions/hooks", () => ({
  useLiveSessions: () => useLiveSessionsMock(),
  useLiveSessionsAggregate: () => useLiveSessionsAggregateMock(),
}));
vi.mock("@/features/live-sessions/unrealized", () => ({
  useUnrealizedPnlEstimate: () => useUnrealizedPnlEstimateMock(),
}));
vi.mock("@/features/strategy/hooks", () => ({
  useStrategies: () => useStrategiesMock(),
}));
vi.mock("@/features/backtest/hooks", () => ({
  useBacktests: () => useBacktestsMock(),
}));
vi.mock("@/features/optimizer/hooks", () => ({
  useOptimizationRuns: () => useOptimizationRunsMock(),
}));
vi.mock("@/features/trading/hooks", () => ({
  useExchangeAccounts: () => useExchangeAccountsMock(),
}));
vi.mock("@/components/charts/trading-chart", () => ({
  TradingChart: (props: { ariaLabel: string }) => (
    <div data-testid="mock-trading-chart" role="img" aria-label={props.ariaLabel} />
  ),
}));

import { DashboardCockpit } from "../dashboard-cockpit";

// --- fixtures -------------------------------------------------------------

const SESSIONS = {
  data: {
    items: [
      { id: "s1", is_active: true },
      { id: "s2", is_active: false },
    ],
  },
};

const AGG_POPULATED = {
  totalRealizedPnl: 142.18,
  incompleteSessions: 0,
  totalClosedTrades: 7,
  mergedEquityCurve: [
    { time: 1700000000, value: 0 },
    { time: 1700003600, value: 80 },
    { time: 1700007200, value: 142.18 },
  ],
  populatedSessions: 1,
  isLoading: false,
  isError: false,
  isPending: false,
};

const AGG_EMPTY = {
  totalRealizedPnl: 0,
  incompleteSessions: 0,
  totalClosedTrades: 0,
  mergedEquityCurve: [],
  populatedSessions: 0,
  isLoading: false,
  isError: false,
  isPending: false,
};

const STRATEGIES = {
  data: {
    total: 12,
    items: [
      {
        id: "strat-1",
        name: "MA Crossover Strategy",
        symbol: "BTC/USDT",
        timeframe: "1h",
        tags: ["trend"],
        updated_at: "2026-04-14T21:07:00Z",
        latest_backtest: {
          backtest_id: "run-2f9c41aa",
          completed_at: "2026-04-14T21:20:00Z",
          metrics: { total_return: 0.1234, sharpe_ratio: 1.5 },
        },
      },
      {
        id: "strat-2",
        name: "Donchian Breakout",
        symbol: null,
        timeframe: null,
        tags: [],
        updated_at: "2026-04-13T11:05:00Z",
        latest_backtest: null,
      },
    ],
  },
  isLoading: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
};

// BL-429 — best 조합의 성과가 붙은 완료 실행. 값은 backtest 행과 같은 ratio 단위다.
const OPTIMIZATION_WITH_BEST = {
  id: "opt-c268af00",
  backtest_id: "run-2f9c41aa",
  strategy_id: "strat-1",
  backtest_symbol: "BTC/USDT",
  backtest_timeframe: "1h",
  kind: "grid_search",
  status: "completed",
  param_space: {},
  created_at: "2026-04-14T21:06:00Z",
  best_total_return: 0.1842,
  best_max_drawdown: -0.0731,
};

// BL-429 — best 미확정(전건 degenerate) 실행. 두 칸은 빈칸이어야 하고 0 이면 안 된다.
const OPTIMIZATION_WITHOUT_BEST = {
  id: "opt-9de40011",
  backtest_id: "run-2f9c41aa",
  strategy_id: "strat-1",
  backtest_symbol: "ETH/USDT",
  backtest_timeframe: "4h",
  kind: "bayesian",
  status: "completed",
  param_space: {},
  created_at: "2026-04-14T21:05:30Z",
  best_total_return: null,
  best_max_drawdown: null,
};

const OPTIMIZATIONS = {
  data: {
    items: [OPTIMIZATION_WITH_BEST],
  },
  isLoading: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
};

const BACKTESTS = {
  data: {
    total: 48,
    items: [
      {
        id: "run-2f9c41aa",
        strategy_id: "strat-1",
        symbol: "BTC/USDT",
        timeframe: "1h",
        period_start: "2024-01-01T00:00:00Z",
        period_end: "2026-04-14T00:00:00Z",
        status: "completed",
        created_at: "2026-04-14T21:07:00Z",
        completed_at: "2026-04-14T21:20:00Z",
      },
      {
        id: "run-c268af00",
        strategy_id: "strat-1",
        symbol: "ETH/USDT",
        timeframe: "4h",
        period_start: "2024-06-01T00:00:00Z",
        period_end: "2026-04-14T00:00:00Z",
        status: "running",
        created_at: "2026-04-14T21:04:00Z",
        completed_at: null,
      },
      {
        id: "run-5b770000",
        strategy_id: "strat-2",
        symbol: "BTC/USDT",
        timeframe: "4h",
        period_start: "2025-01-01T00:00:00Z",
        period_end: "2026-04-14T00:00:00Z",
        status: "failed",
        created_at: "2026-04-13T11:05:00Z",
        completed_at: "2026-04-13T11:06:00Z",
      },
    ],
  },
  isLoading: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
};

function setDefaults() {
  useLiveSessionsMock.mockReturnValue(SESSIONS);
  useLiveSessionsAggregateMock.mockReturnValue(AGG_POPULATED);
  useUnrealizedPnlEstimateMock.mockReturnValue({
    total: -3.2,
    isEstimating: false,
    latestTs: 1_720_000_000_000,
  });
  useExchangeAccountsMock.mockReturnValue({ data: [{ id: "acc-1" }] });
  useStrategiesMock.mockReturnValue(STRATEGIES);
  useBacktestsMock.mockReturnValue(BACKTESTS);
  useOptimizationRunsMock.mockReturnValue(OPTIMIZATIONS);
}

beforeEach(() => {
  vi.clearAllMocks();
  setDefaults();
});

describe("DashboardCockpit — 헤더·KPI 정직성", () => {
  it("워크스페이스 리포트 헤더와 4개 KPI 를 스키마 값으로 그린다", () => {
    render(<DashboardCockpit />);
    expect(screen.getByRole("heading", { level: 1, name: "워크스페이스" })).toBeInTheDocument();
    // KPI 값: 전략 total 12, 백테스트 total 48 (목록 쿼리 .total 파생).
    expect(screen.getByTestId("kpi-strategies")).toHaveTextContent("12");
    expect(screen.getByTestId("kpi-backtests")).toHaveTextContent("48");
    expect(screen.getByTestId("kpi-sessions")).toHaveTextContent("1");
    // 손익 KPI 는 "실현" 이라고 못박는다. 프로토타입의 "데모 미실현 손익" 라벨은
    // 스키마에 미실현 필드가 없어 쓰지 않는다 (KPI 라벨로 노출 금지).
    expect(screen.getByText("데모 실현 손익 · 합산")).toBeInTheDocument();
    expect(screen.queryByText("데모 미실현 손익")).not.toBeInTheDocument();
    // 실현 손익 값은 부호 + 배율 없는 값.
    expect(screen.getByTestId("kpi-pnl")).toHaveTextContent("+142.18");
    expect(screen.getByTestId("kpi-pnl").parentElement).toHaveTextContent("미실현(추정) -3.20");
  });

  // BL-424 — `.kpi-foot` 은 `globals.css` 에서 `display:flex` 다(KITPORT 정본이라 못 고친다).
  // 그 안에 여러 줄 산문을 **직접** 넣으면 텍스트 노드마다 익명 flex item 이 생겨 좌우로
  // 흩어지고 `<br />` 이 줄바꿈으로 작동하지 않는다 — 2026-08-09 375px 실측에서
  // 「건의 실현 손익 합입니다.」와 「미실현(추정)」이 오른쪽에 뭉쳐 있었다.
  // 그래서 자식을 **하나**로 유지한다. jsdom 은 레이아웃을 못 재지만 이 구조 불변식은 잰다.
  it("손익 foot 은 flex 자식이 하나다 — 여러 줄 산문이 flex item 으로 흩어지지 않는다", () => {
    render(<DashboardCockpit />);

    const foot = screen.getByTestId("kpi-pnl").closest("article")!.querySelector(".kpi-foot")!;
    expect(foot).not.toBeNull();
    // 자식 노드 전체(텍스트 노드 포함)가 단 하나여야 한다. 텍스트 노드가 직접 붙으면
    // 그것이 곧 익명 flex item 이다.
    expect(foot.childNodes).toHaveLength(1);
    expect((foot.firstChild as HTMLElement).tagName).toBe("SPAN");
    // 줄바꿈은 그 하나의 자식 **안**에 살아 있어야 한다.
    expect(foot.querySelectorAll("br").length).toBeGreaterThanOrEqual(1);
    // 내용은 그대로다.
    expect(foot).toHaveTextContent("미실현(추정) -3.20");
  });

  it("거래소 연결 수를 리포트 칩에 정직하게 표기한다", () => {
    render(<DashboardCockpit />);
    expect(screen.getByText("거래소 1개 연결")).toBeInTheDocument();
    expect(screen.getByText("활성 세션 1")).toBeInTheDocument();
  });
});

describe("DashboardCockpit — 손익 KPI 정직성 (StatValue 규율)", () => {
  it("미정산 합계는 소계로 표시하고 수익 색상과 전체 자산 곡선을 보류한다", () => {
    useLiveSessionsAggregateMock.mockReturnValue({ ...AGG_POPULATED, incompleteSessions: 1 });
    render(<DashboardCockpit />);
    expect(screen.getByText("데모 손익 · 알려진 소계")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-pnl")).toHaveTextContent("+142.18");
    expect(screen.getByTestId("kpi-pnl")).not.toHaveClass("pos");
    expect(screen.getByText(/미정산 1개 세션/)).toHaveTextContent("전체 실현 손익이 아닙니다");
    expect(screen.getByText(/미정산 청산이 있어 자산 곡선을 보류/)).toBeInTheDocument();
  });

  it("세션별 state 집계가 실패하면 kpi-pnl 을 성공-0 이 아니라 '확인 불가'로 그린다", () => {
    // 합산 손익은 세션별 state 조회 합이라, 하나라도 실패하면 +0.00 처럼 그리면 거짓 정상.
    useLiveSessionsAggregateMock.mockReturnValue({ ...AGG_POPULATED, isError: true });
    render(<DashboardCockpit />);
    const pnl = screen.getByTestId("kpi-pnl");
    expect(pnl).toHaveTextContent("확인 불가");
    expect(pnl).not.toHaveTextContent("+142.18");
  });

  it("세션 목록 조회가 실패하면(활성 세션 미상) kpi-pnl 도 '확인 불가'로 전파한다", () => {
    // 어떤 세션을 합산할지 모르는 상태 → 손익을 0 으로 단정하지 않는다.
    useLiveSessionsMock.mockReturnValue({ ...SESSIONS, isError: true });
    useLiveSessionsAggregateMock.mockReturnValue(AGG_EMPTY);
    render(<DashboardCockpit />);
    expect(screen.getByTestId("kpi-pnl")).toHaveTextContent("확인 불가");
  });

  it("집계가 아직 미수신이면 kpi-pnl 을 '불러오는 중'으로 그린다", () => {
    useLiveSessionsAggregateMock.mockReturnValue({
      ...AGG_EMPTY,
      isPending: true,
    });
    render(<DashboardCockpit />);
    expect(screen.getByTestId("kpi-pnl")).toHaveTextContent("불러오는 중");
  });
});

describe("DashboardCockpit — 최근 실행 원장", () => {
  it("백테스트와 최적화를 시간순으로 합치고 유형 라벨과 성과를 정직하게 그린다", () => {
    render(<DashboardCockpit />);
    expect(screen.getByTestId("run-row-run-2f9c41aa")).toBeInTheDocument();
    expect(screen.getByTestId("run-row-opt-c268af00")).toBeInTheDocument();
    expect(
      within(screen.getByTestId("run-row-run-2f9c41aa")).getByText("백테스트"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId("run-row-opt-c268af00")).getByText("최적화"),
    ).toBeInTheDocument();
    // 상태 칩은 S4 라벨(완료/실행 중/실패)로만 나온다.
    expect(screen.getAllByText("완료").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("실행 중")).toBeInTheDocument();
    expect(screen.getByText("실패")).toBeInTheDocument();
    // 원시 enum 문자열은 텍스트로 노출되지 않는다.
    expect(screen.queryByText("completed")).not.toBeInTheDocument();
    expect(screen.queryByText("running")).not.toBeInTheDocument();
    // 전략명은 id → name 매핑으로 나온다.
    expect(screen.getAllByText("MA Crossover Strategy").length).toBeGreaterThan(0);
  });

  it("loading — 스켈레톤을 그린다", () => {
    useBacktestsMock.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    useOptimizationRunsMock.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    render(<DashboardCockpit />);
    expect(screen.getByTestId("runs-skeleton")).toBeInTheDocument();
  });

  it("한 원장 실패는 자체 확인 불가 칩만 표시하고 다른 원장을 유지한다", () => {
    useBacktestsMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("boom"),
      refetch: vi.fn(),
    });
    render(<DashboardCockpit />);
    expect(screen.getByText("백테스트 확인 불가")).toBeInTheDocument();
    expect(screen.getByTestId("run-row-opt-c268af00")).toBeInTheDocument();
    expect(screen.queryByTestId("runs-error")).not.toBeInTheDocument();
  });

  it("두 원장이 모두 비면 빈 상태 박스를 그린다", () => {
    useBacktestsMock.mockReturnValue({
      data: { total: 0, items: [] },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    useOptimizationRunsMock.mockReturnValue({
      data: { items: [] },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    render(<DashboardCockpit />);
    expect(screen.getByTestId("runs-empty")).toBeInTheDocument();
    expect(screen.getByText("아직 실행한 작업이 없습니다.")).toBeInTheDocument();
  });

  // 「모른다」를 「없다」로 그리지 않는다 — 한 원장이 비고 다른 원장이 로딩·실패인 경우.
  const OPTIMIZATIONS_EMPTY = {
    data: { items: [] },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };

  it("백테스트 로딩 중 + 최적화 0건이면 빈 상태 대신 스켈레톤을 그린다", () => {
    useBacktestsMock.mockReturnValue({
      data: undefined,
      isLoading: true,
      isPending: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    useOptimizationRunsMock.mockReturnValue(OPTIMIZATIONS_EMPTY);
    const { container } = render(<DashboardCockpit />);
    expect(screen.queryByTestId("runs-empty")).not.toBeInTheDocument();
    expect(screen.getByTestId("runs-skeleton")).toBeInTheDocument();
    expect(container.querySelector(".pager")?.textContent).toContain("불러오는 중");
  });

  it("백테스트 실패 + 최적화 0건이면 빈 상태 대신 실패한 원장만 오류로 그린다", () => {
    useBacktestsMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("boom"),
      refetch: vi.fn(),
    });
    useOptimizationRunsMock.mockReturnValue(OPTIMIZATIONS_EMPTY);
    const { container } = render(<DashboardCockpit />);
    expect(screen.queryByTestId("runs-empty")).not.toBeInTheDocument();
    const box = screen.getByTestId("runs-error");
    expect(box.textContent).toContain("백테스트 원장");
    expect(box.textContent).not.toContain("최적화 원장");
    // card-sub·pager 의 백테스트 전체 수도 0 이 아니라 확인 불가로 보인다.
    const runsSub = Array.from(container.querySelectorAll(".card-sub")).find((el) =>
      el.textContent?.includes("백테스트 전체"),
    );
    expect(runsSub?.textContent).toContain("확인 불가");
    expect(container.querySelector(".pager")?.textContent).toContain("확인 불가");
  });
});

describe("DashboardCockpit — [BL-429] 최적화 행 성과: 없음과 0 을 구분한다", () => {
  /** 실행 행의 수익률·MDD 칸. 한 행에 `td.num` 은 이 둘뿐이다. */
  function metricCells(runId: string): string[] {
    const row = screen.getByTestId(`run-row-${runId}`);
    return Array.from(row.querySelectorAll("td.num")).map((td) => td.textContent ?? "");
  }

  it("best 가 있는 완료 실행 — 숫자가 보인다 (백테스트 행과 같은 열·같은 단위)", () => {
    render(<DashboardCockpit />);
    // ratio → formatPercent. 종전에는 이 자리가 EMPTY_CELL 고정이었다.
    expect(metricCells("opt-c268af00")).toEqual(["18.42%", "-7.31%"]);
  });

  it("best 가 없는 실행 — 빈칸이고 0 이 아니다", () => {
    useOptimizationRunsMock.mockReturnValue({
      ...OPTIMIZATIONS,
      data: { items: [OPTIMIZATION_WITHOUT_BEST] },
    });
    render(<DashboardCockpit />);
    const cells = metricCells("opt-9de40011");
    expect(cells).toEqual(["—", "—"]);
    // ★0 으로 렌더하면 파산한 실행이 「손익 없음」으로 보인다([BL-465] 재발).
    expect(cells).not.toContain("0.00%");
  });

  it("RUNNING 실행 — best 필드 자체가 없어도 빈칸이다", () => {
    useOptimizationRunsMock.mockReturnValue({
      ...OPTIMIZATIONS,
      data: {
        items: [
          {
            ...OPTIMIZATION_WITH_BEST,
            id: "opt-run0001",
            status: "running",
            best_total_return: undefined,
            best_max_drawdown: undefined,
          },
        ],
      },
    });
    render(<DashboardCockpit />);
    expect(metricCells("opt-run0001")).toEqual(["—", "—"]);
  });
});

describe("DashboardCockpit — 전략 §04 수명주기 칩 미렌더", () => {
  it("전략별 최근 성과를 그리되 배포됨/검증됨/초안 칩은 그리지 않는다", () => {
    render(<DashboardCockpit />);
    expect(screen.getByTestId("strategy-row-strat-1")).toBeInTheDocument();
    // 스키마에 없는 수명주기 라벨은 어디에도 없다 (캐논 §4.9).
    expect(screen.queryByText("배포됨")).not.toBeInTheDocument();
    expect(screen.queryByText("검증됨")).not.toBeInTheDocument();
    expect(screen.queryByText("초안")).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId("strategy-row-strat-1")).getByText("12.34%"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId("strategy-row-strat-1")).getByText("1.50"),
    ).toBeInTheDocument();
    // 심볼이 null 인 전략은 무데이터 표기(EMPTY_CELL)로 떨어진다.
    expect(screen.getByTestId("strategy-row-strat-2")).toBeInTheDocument();
    expect(
      within(screen.getByTestId("strategy-row-strat-1")).getByRole("link", {
        name: "MA Crossover Strategy",
      }),
    ).toHaveAttribute("href", "/strategies/strat-1/edit");
  });
});

describe("DashboardCockpit — 자산 곡선 4상태 연동", () => {
  it("곡선이 있으면 차트 스텁을 렌더한다", () => {
    render(<DashboardCockpit />);
    expect(screen.getByTestId("mock-trading-chart")).toBeInTheDocument();
  });

  it("곡선이 없고 로딩도 아니면 빈 상태 박스를 그린다", () => {
    useLiveSessionsAggregateMock.mockReturnValue(AGG_EMPTY);
    render(<DashboardCockpit />);
    expect(screen.getByTestId("equity-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("mock-trading-chart")).not.toBeInTheDocument();
  });

  it("집계가 로딩 중이고 곡선이 없으면 스켈레톤을 그린다", () => {
    useLiveSessionsAggregateMock.mockReturnValue({ ...AGG_EMPTY, isLoading: true });
    render(<DashboardCockpit />);
    expect(screen.getByTestId("equity-loading")).toBeInTheDocument();
  });

  it("BL-458 — 출처 소계가 오면 KPI foot 에 확정/추정 분할을 고지한다", () => {
    useLiveSessionsAggregateMock.mockReturnValue({
      ...AGG_POPULATED,
      confirmedRealizedPnl: 100,
      estimatedRealizedPnl: 42.18,
    });

    render(<DashboardCockpit />);

    const pnl = screen.getByTestId("kpi-pnl").closest("article");
    expect(pnl).not.toBeNull();
    expect(pnl!.textContent).toContain("거래소 확정");
    expect(pnl!.textContent).toContain("추정");
  });

  it("BL-458 — 소계가 null 이면 분할을 그리지 않는다 (반쪽 분할 금지)", () => {
    // 채워진 세션 중 하나라도 소계를 안 보고하면 집계가 null 이다. 그때 절반만
    // 그리면 "확정 100" 이 전체 확정인 것처럼 읽힌다.
    useLiveSessionsAggregateMock.mockReturnValue({
      ...AGG_POPULATED,
      confirmedRealizedPnl: null,
      estimatedRealizedPnl: null,
    });

    render(<DashboardCockpit />);

    const pnl = screen.getByTestId("kpi-pnl").closest("article");
    expect(pnl!.textContent).not.toContain("거래소 확정");
  });
});
