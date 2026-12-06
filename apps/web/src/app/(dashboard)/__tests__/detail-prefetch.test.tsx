// 상세 라우트 서버 prefetch 가 클라이언트 훅의 queryKey 와 실제로 같은지 고정한다.
// React Query 는 mock 하지 않는다 — 페이지가 dehydrate 한 상태를 새 QueryClient 에 hydrate 한 뒤
// 실제 캐시 키를 읽는다(list-prefetch.test.tsx 와 같은 방식).

import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { hydrate, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { DehydratedState, QueryKey } from "@tanstack/react-query";

vi.mock("@/lib/auth-server", () => ({
  getServerAuth: vi.fn(),
}));

vi.mock("@/features/backtest/api", () => ({
  getBacktest: vi.fn(),
}));

vi.mock("@/features/strategy/api", () => ({
  getStrategy: vi.fn(),
}));

vi.mock("@/features/optimizer/api", () => ({
  getOptimizationRun: vi.fn(),
}));

vi.mock("@/features/backtest/components/backtest-detail-view", () => ({
  BacktestDetailView: () => <div data-testid="backtest-detail-marker" />,
}));

vi.mock("@/features/strategy/components/edit/editor-view", () => ({
  EditorView: () => <div data-testid="strategy-editor-marker" />,
}));

vi.mock("@/features/optimizer/components/optimizer-run-detail", () => ({
  OptimizerRunDetail: () => <div data-testid="optimizer-run-marker" />,
}));

import BacktestDetailPage from "../backtests/[id]/page";
import OptimizerRunPage from "../optimizer/[id]/page";
import StrategyEditPage from "../strategies/[id]/edit/page";
import { getBacktest } from "@/features/backtest/api";
import { backtestKeys } from "@/features/backtest/query-keys";
import { getOptimizationRun } from "@/features/optimizer/api";
import { optimizerKeys } from "@/features/optimizer/query-keys";
import { getStrategy } from "@/features/strategy/api";
import { strategyKeys } from "@/features/strategy/query-keys";
import { ApiError } from "@/lib/api-client";
import { getServerAuth } from "@/lib/auth-server";

const ID = "123e4567-e89b-42d3-a456-426614174000";

type DetailPage = (input: { params: Promise<{ id: string }> }) => Promise<ReactNode>;

interface DetailRouteCase {
  name: string;
  page: DetailPage;
  fetcher: Mock;
  keyFor: (uid: string, id: string) => QueryKey;
  markerTestId: string;
}

const ROUTE_CASES: readonly DetailRouteCase[] = [
  {
    name: "backtests/[id]",
    page: BacktestDetailPage,
    fetcher: vi.mocked(getBacktest),
    keyFor: backtestKeys.detail,
    markerTestId: "backtest-detail-marker",
  },
  {
    name: "strategies/[id]/edit",
    page: StrategyEditPage,
    fetcher: vi.mocked(getStrategy),
    keyFor: strategyKeys.detail,
    markerTestId: "strategy-editor-marker",
  },
  {
    name: "optimizer/[id]",
    page: OptimizerRunPage,
    fetcher: vi.mocked(getOptimizationRun),
    keyFor: optimizerKeys.detail,
    markerTestId: "optimizer-run-marker",
  },
];

const mockedGetServerAuth = vi.mocked(getServerAuth);

async function renderRoute(route: DetailRouteCase, id: string = ID) {
  return (await route.page({ params: Promise.resolve({ id }) })) as ReactElement;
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

function renderMarkup(element: ReactElement) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>,
  );
}

afterEach(() => vi.resetAllMocks());

describe("상세 라우트 서버 prefetch queryKey", () => {
  it.each(ROUTE_CASES)("$name — 서버 키는 클라이언트 상세 훅의 키와 같다", async (route) => {
    mockedGetServerAuth.mockResolvedValue({ userId: "u1", token: "server-jwt" });
    route.fetcher.mockResolvedValue({ id: ID });

    const element = await renderRoute(route);

    expect(getPrefetchedKeys(element)).toEqual([route.keyFor("u1", ID)]);
    expect(route.fetcher).toHaveBeenCalledWith(ID, "server-jwt");
    expect(renderMarkup(element)).toContain(route.markerTestId);
  });

  it.each(ROUTE_CASES)("$name — userId 가 null 이면 anon 키로 격리한다", async (route) => {
    mockedGetServerAuth.mockResolvedValue({ userId: null, token: "server-jwt" });
    route.fetcher.mockResolvedValue({ id: ID });

    const element = await renderRoute(route);

    expect(getPrefetchedKeys(element)).toEqual([route.keyFor("anon", ID)]);
  });

  it.each(ROUTE_CASES)(
    "$name — token 이 없으면 API 호출 없이 prefetch 하지 않는다",
    async (route) => {
      mockedGetServerAuth.mockResolvedValue({ userId: "u1", token: null });

      const element = await renderRoute(route);

      expect(route.fetcher).not.toHaveBeenCalled();
      expect(getPrefetchedKeys(element)).toEqual([]);
      expect(renderMarkup(element)).toContain(route.markerTestId);
    },
  );

  it.each(ROUTE_CASES)(
    "$name — prefetch 가 404 로 실패해도 던지지 않고, 실패는 dehydrate 하지 않는다",
    async (route) => {
      mockedGetServerAuth.mockResolvedValue({ userId: "u1", token: "server-jwt" });
      route.fetcher.mockRejectedValue(new ApiError(404, "not_found", "없음"));

      const element = await renderRoute(route);

      // 실패한 쿼리가 hydrate 되지 않아야 클라이언트가 다시 받아 종전과 같은 오류 UI 를 그린다.
      expect(getPrefetchedKeys(element)).toEqual([]);
      expect(renderMarkup(element)).toContain(route.markerTestId);
    },
  );
});
