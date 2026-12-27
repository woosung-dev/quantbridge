// main 랜드마크 단일성 — 대시보드 셸이 `<main>` 을 소유하므로, 셸 아래 화면은 자기 `<main>` 을 열지 않는다.
// 화면만 따로 렌더하면 중첩이 보이지 않는다. 그래서 「셸 + 화면」을 함께 그려 잰다.

import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/features/realtime/realtime-bridge", () => ({ RealtimeBridge: () => null }));

import { DashboardRouteError } from "@/components/dashboard-route-error";
import { BacktestDetailView } from "@/features/backtest/components/backtest-detail-view";
import { BacktestList } from "@/features/backtest/components/backtest-list";
import { BacktestForm } from "@/features/backtest/components/forms/backtest-form";
import { TradeDetailShell } from "@/features/backtest/components/trades/trade-detail-shell";
import { DashboardCockpit } from "@/features/dashboard/components/dashboard-cockpit";
import { DashboardShell } from "@/features/dashboard/components/dashboard-shell";
import { OnboardingView } from "@/features/onboarding/components/onboarding-view";
import { OptimizerPageView } from "@/features/optimizer/components/optimizer-page-view";
import { OptimizerRunDetail } from "@/features/optimizer/components/optimizer-run-detail";
import { CodeWorkspace } from "@/features/strategy/components/code-workspace";
import { EditorView } from "@/features/strategy/components/edit/editor-view";
import { StrategyList } from "@/features/strategy/components/strategy-list";
import { OrdersBlotter } from "@/features/trading/components/orders/orders-blotter";
import { TradingCockpit } from "@/features/trading/components/trading-cockpit";

import BacktestsLoading from "../backtests/loading";
import DashboardLoading from "../dashboard/loading";
import OptimizerRunLoading from "../optimizer/[id]/loading";
import OptimizerLoading from "../optimizer/loading";
import StrategiesError from "../strategies/error";
import StrategiesLoading from "../strategies/loading";

const ID = "00000000-0000-4000-8000-000000000001";
const ERROR = new Error("boom");

const SCREENS: ReadonlyArray<[name: string, screen: ReactElement]> = [
  ["/dashboard", <DashboardCockpit key="s" />],
  ["/strategies", <StrategyList key="s" />],
  ["/strategies/code", <CodeWorkspace key="s" />],
  ["/strategies/[id]/edit", <EditorView key="s" id={ID} />],
  ["/backtests", <BacktestList key="s" />],
  ["/backtests/new", <BacktestForm key="s" />],
  ["/backtests/[id]", <BacktestDetailView key="s" id={ID} />],
  ["/backtests/[id]/trades", <TradeDetailShell key="s" id={ID} />],
  ["/optimizer", <OptimizerPageView key="s" />],
  ["/optimizer/[id]", <OptimizerRunDetail key="s" runId={ID} />],
  ["/trading", <TradingCockpit key="s" />],
  ["/orders", <OrdersBlotter key="s" />],
  ["/onboarding", <OnboardingView key="s" />],
  ["/dashboard loading", <DashboardLoading key="s" />],
  ["/strategies loading", <StrategiesLoading key="s" />],
  ["/backtests loading", <BacktestsLoading key="s" />],
  ["/optimizer loading", <OptimizerLoading key="s" />],
  ["/optimizer/[id] loading", <OptimizerRunLoading key="s" />],
  ["/strategies error", <StrategiesError key="s" error={ERROR} reset={vi.fn()} />],
  [
    "공용 route error",
    <DashboardRouteError key="s" error={ERROR} reset={vi.fn()} testId="t" title="실패" />,
  ],
];

beforeEach(() => {
  // 응답이 오지 않는 백엔드 — 각 화면은 첫 렌더(로딩) 상태에 머문다.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("대시보드 셸 아래 화면의 main 랜드마크", () => {
  it.each(SCREENS)("%s — main 은 셸의 것 하나뿐이다", (_name, element) => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <DashboardShell>{element}</DashboardShell>
      </QueryClientProvider>,
    );

    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute("id", "main-content");
    // role 로 덮인 `<main role="status">` 는 위에서 세지지 않는다 — 태그로도 센다.
    expect(container.querySelectorAll("main")).toHaveLength(1);
    // 화면이 실제로 셸 안에 그려졌는지 — 빈 화면이면 위 단언은 항상 참이다.
    expect(container.querySelector("#main-content > .page")).not.toBeNull();
  });

  it.each([
    ["/dashboard", <DashboardLoading key="s" />, "대시보드 불러오는 중"],
    ["/strategies", <StrategiesLoading key="s" />, "전략 목록 불러오는 중"],
    ["/backtests", <BacktestsLoading key="s" />, "백테스트 목록 불러오는 중"],
  ])("%s loading — 이름을 sr-only 문장으로 남긴다", (_name, element, text) => {
    render(element);
    expect(screen.getByText(text)).toHaveClass("sr-only");
  });
});
