// /dashboard 서버 prefetch 가 코크핏의 queryKey 와 실제로 같은지 고정한다([BL-786] 과 같은 축).
// React Query 는 mock 하지 않는다 — 페이지가 dehydrate 한 상태를 새 QueryClient 에 hydrate 한 뒤
// 실제 캐시 키를 읽는다(list-prefetch.test.tsx 와 같은 방식).

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import type { DehydratedState } from "@tanstack/react-query";

vi.mock("@/lib/auth-server", () => ({
  getServerAuth: vi.fn(),
}));

vi.mock("@/features/backtest/api", () => ({
  listBacktests: vi.fn(),
}));

vi.mock("@/features/strategy/api", () => ({
  listStrategies: vi.fn(),
}));

vi.mock("@/features/optimizer/api", () => ({
  listOptimizationRuns: vi.fn(),
}));

vi.mock("@/features/trading/api", () => ({
  listExchangeAccounts: vi.fn(),
}));

vi.mock("@/features/live-sessions/api", () => ({
  listLiveSessions: vi.fn(),
  getLiveSessionState: vi.fn(),
}));

vi.mock("@/features/dashboard/components/dashboard-cockpit", () => ({
  DashboardCockpit: () => <div data-testid="dashboard-cockpit-marker" />,
}));

import DashboardPage, { metadata } from "../dashboard/page";
import { listBacktests } from "@/features/backtest/api";
import { backtestKeys } from "@/features/backtest/query-keys";
import type { BacktestListResponse } from "@/features/backtest/schemas";
import {
  DASHBOARD_BACKTEST_LIST_QUERY,
  DASHBOARD_OPTIMIZATION_LIST_QUERY,
  DASHBOARD_RECENT_RUNS_LIMIT,
  DASHBOARD_STRATEGY_LIST_QUERY,
} from "@/features/dashboard/queries";
import { getLiveSessionState, listLiveSessions } from "@/features/live-sessions/api";
import { liveSessionKeys } from "@/features/live-sessions/query-keys";
import type { LiveSession } from "@/features/live-sessions/schemas";
import { listOptimizationRuns } from "@/features/optimizer/api";
import { optimizerKeys } from "@/features/optimizer/query-keys";
import type { OptimizationRunListResponse } from "@/features/optimizer/schemas";
import { listStrategies } from "@/features/strategy/api";
import { strategyKeys } from "@/features/strategy/query-keys";
import type { StrategyListResponse } from "@/features/strategy/schemas";
import { listExchangeAccounts } from "@/features/trading/api";
import { tradingKeys } from "@/features/trading/query-keys";
import { getServerAuth } from "@/lib/auth-server";

const ACTIVE_ID = "session-active";
const INACTIVE_ID = "session-inactive";

const EMPTY_BACKTESTS: BacktestListResponse = { items: [], total: 0, limit: 8, offset: 0 };
const EMPTY_STRATEGIES: StrategyListResponse = {
  items: [],
  total: 0,
  page: 1,
  limit: 100,
  total_pages: 0,
};
const EMPTY_OPTIMIZATIONS = { items: [], total: 0 } as unknown as OptimizationRunListResponse;
// 페이지는 `id` 와 `is_active` 만 읽는다 — 나머지 필드는 이 테스트의 관심사가 아니다.
const SESSIONS = {
  items: [
    { id: ACTIVE_ID, is_active: true },
    { id: INACTIVE_ID, is_active: false },
  ] as unknown as LiveSession[],
  total: 2,
};

const mockedGetServerAuth = vi.mocked(getServerAuth);
const mockedListBacktests = vi.mocked(listBacktests);
const mockedListStrategies = vi.mocked(listStrategies);
const mockedListOptimizationRuns = vi.mocked(listOptimizationRuns);
const mockedListExchangeAccounts = vi.mocked(listExchangeAccounts);
const mockedListLiveSessions = vi.mocked(listLiveSessions);
const mockedGetLiveSessionState = vi.mocked(getLiveSessionState);

// ★모든 api mock 은 undefined 가 아닌 값을 돌려줘야 한다 — queryFn 이 undefined 를 내면
//   TanStack 이 그 쿼리를 실패로 처리해 dehydrate 에서 조용히 빠진다.
function prepareSuccessfulPrefetch(
  userId: string | null = "u1",
  token: string | null = "server-jwt",
) {
  mockedGetServerAuth.mockResolvedValue({ userId, token });
  mockedListBacktests.mockResolvedValue(EMPTY_BACKTESTS);
  mockedListStrategies.mockResolvedValue(EMPTY_STRATEGIES);
  mockedListOptimizationRuns.mockResolvedValue(EMPTY_OPTIMIZATIONS);
  mockedListExchangeAccounts.mockResolvedValue([]);
  mockedListLiveSessions.mockResolvedValue(SESSIONS);
  mockedGetLiveSessionState.mockResolvedValue(null);
}

function getPrefetchedKeys(element: ReactElement) {
  const state = (element.props as { state?: DehydratedState }).state;
  if (!state) throw new Error("HydrationBoundary state가 없습니다.");

  const queryClient = new QueryClient();
  hydrate(queryClient, state);
  return queryClient
    .getQueryCache()
    .getAll()
    .map((query) => query.queryKey);
}

function listKeys(uid: string) {
  return [
    strategyKeys.list(uid, DASHBOARD_STRATEGY_LIST_QUERY),
    backtestKeys.list(uid, DASHBOARD_BACKTEST_LIST_QUERY),
    optimizerKeys.list(uid, DASHBOARD_OPTIMIZATION_LIST_QUERY),
    tradingKeys.exchangeAccounts(uid),
  ];
}

function renderPage(element: ReactElement) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>,
  );
}

afterEach(() => vi.resetAllMocks());

describe("/dashboard 서버 prefetch", () => {
  it("쿼리 상수의 값은 코크핏이 쓰던 리터럴과 같다", () => {
    expect(DASHBOARD_RECENT_RUNS_LIMIT).toBe(8);
    expect(DASHBOARD_STRATEGY_LIST_QUERY).toEqual({ limit: 100, offset: 0, is_archived: false });
    expect(DASHBOARD_BACKTEST_LIST_QUERY).toEqual({ limit: 8, offset: 0 });
    expect(DASHBOARD_OPTIMIZATION_LIST_QUERY).toEqual({ limit: 8, offset: 0 });
  });

  it("목록 5종 + 활성 세션 state 만 hydrate 하고, 키는 도메인 팩토리·공용 상수와 같다", async () => {
    prepareSuccessfulPrefetch();

    const element = await DashboardPage();
    const keys = getPrefetchedKeys(element);

    // prefetch 는 병렬이라 순서에 기대지 않는다.
    expect(keys).toHaveLength(6);
    expect(keys).toEqual(
      expect.arrayContaining([
        ...listKeys("u1"),
        liveSessionKeys.list("u1"),
        liveSessionKeys.state("u1", ACTIVE_ID),
      ]),
    );
    // 비활성 세션의 state 는 코크핏이 조회하지 않는다 — 서버도 가져오지 않는다.
    expect(mockedGetLiveSessionState).toHaveBeenCalledTimes(1);
    expect(mockedGetLiveSessionState).toHaveBeenCalledWith(ACTIVE_ID, "server-jwt");
  });

  it("token 이 없으면 API 를 부르지 않고 아무것도 hydrate 하지 않는다", async () => {
    prepareSuccessfulPrefetch("u1", null);

    const element = await DashboardPage();

    expect(mockedListStrategies).not.toHaveBeenCalled();
    expect(mockedListBacktests).not.toHaveBeenCalled();
    expect(mockedListOptimizationRuns).not.toHaveBeenCalled();
    expect(mockedListExchangeAccounts).not.toHaveBeenCalled();
    expect(mockedListLiveSessions).not.toHaveBeenCalled();
    expect(mockedGetLiveSessionState).not.toHaveBeenCalled();
    expect(getPrefetchedKeys(element)).toEqual([]);
  });

  it("userId 가 null 이면 anon 키로 격리한다", async () => {
    prepareSuccessfulPrefetch(null);

    const keys = getPrefetchedKeys(await DashboardPage());

    expect(keys).toHaveLength(6);
    expect(keys).toEqual(
      expect.arrayContaining([
        ...listKeys("anon"),
        liveSessionKeys.list("anon"),
        liveSessionKeys.state("anon", ACTIVE_ID),
      ]),
    );
  });

  it("getServerAuth 가 준 토큰과 공용 쿼리 상수를 그대로 API 에 넘긴다", async () => {
    prepareSuccessfulPrefetch("u1", "dashboard-token");

    await DashboardPage();

    expect(mockedListStrategies).toHaveBeenCalledWith(
      DASHBOARD_STRATEGY_LIST_QUERY,
      "dashboard-token",
    );
    expect(mockedListBacktests).toHaveBeenCalledWith(
      DASHBOARD_BACKTEST_LIST_QUERY,
      "dashboard-token",
    );
    expect(mockedListOptimizationRuns).toHaveBeenCalledWith(
      DASHBOARD_OPTIMIZATION_LIST_QUERY,
      "dashboard-token",
    );
    expect(mockedListExchangeAccounts).toHaveBeenCalledWith("dashboard-token");
    // 코크핏의 useLiveSessions() 는 비활성 세션을 포함하지 않는 목록이다 — 둘째 인자를 주지 않는다.
    expect(mockedListLiveSessions).toHaveBeenCalledWith("dashboard-token");
    expect(mockedGetLiveSessionState).toHaveBeenCalledWith(ACTIVE_ID, "dashboard-token");
  });

  it("세션 목록이 실패하면 state 는 건너뛰고 나머지 4키는 남는다", async () => {
    prepareSuccessfulPrefetch();
    mockedListLiveSessions.mockRejectedValue(new Error("live sessions unavailable"));

    const keys = getPrefetchedKeys(await DashboardPage());

    expect(mockedGetLiveSessionState).not.toHaveBeenCalled();
    expect(keys).toHaveLength(4);
    expect(keys).toEqual(expect.arrayContaining(listKeys("u1")));
  });

  it("한 API 가 실패해도 코크핏을 렌더하고 실패한 키만 빠진다", async () => {
    prepareSuccessfulPrefetch();
    mockedListBacktests.mockRejectedValue(new Error("backtests unavailable"));

    const element = await DashboardPage();

    expect(element.type).toBe(HydrationBoundary);
    expect(renderPage(element)).toContain("dashboard-cockpit-marker");
    const keys = getPrefetchedKeys(element);
    expect(keys).toHaveLength(5);
    expect(keys).not.toContainEqual(backtestKeys.list("u1", DASHBOARD_BACKTEST_LIST_QUERY));
  });

  it("metadata.title 은 그대로 「워크스페이스」다", () => {
    expect(metadata.title).toBe("워크스페이스");
  });
});
