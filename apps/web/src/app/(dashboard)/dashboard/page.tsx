// 포트폴리오 개요 코크핏 — 라이브 세션/백테스트/전략 집계 플래그십 페이지
// (Server Component) 세션 JWT 로 코크핏의 목록 5종 + 활성 세션 state 를 서버에서 prefetch 한 뒤
// HydrationBoundary 로 DashboardCockpit 에 hydrate 한다.
import type { Metadata } from "next";
import { HydrationBoundary, QueryClient, dehydrate } from "@tanstack/react-query";

import { getServerAuth } from "@/lib/auth-server";
import { listBacktests } from "@/features/backtest/api";
import { backtestKeys } from "@/features/backtest/query-keys";
import {
  DASHBOARD_BACKTEST_LIST_QUERY,
  DASHBOARD_OPTIMIZATION_LIST_QUERY,
  DASHBOARD_STRATEGY_LIST_QUERY,
} from "@/features/dashboard/queries";
import { getLiveSessionState, listLiveSessions } from "@/features/live-sessions/api";
import { liveSessionKeys } from "@/features/live-sessions/query-keys";
import { listOptimizationRuns } from "@/features/optimizer/api";
import { optimizerKeys } from "@/features/optimizer/query-keys";
import { listStrategies } from "@/features/strategy/api";
import { strategyKeys } from "@/features/strategy/query-keys";
import { listExchangeAccounts } from "@/features/trading/api";
import { tradingKeys } from "@/features/trading/query-keys";

import { DashboardCockpit } from "@/features/dashboard/components/dashboard-cockpit";

// 페이지 이름 5축 일치(§4.10) — h1·<title> 모두 "워크스페이스"(dashboard-cockpit.tsx SSOT).
export const metadata: Metadata = {
  title: "워크스페이스",
};

// queryFn 은 모듈 레벨 팩토리로 둔다. token 은 요청마다 바뀌는 값이라 queryKey 에 넣지 않는다(H-2).
function makeStrategiesFetcher(token: string) {
  return () => listStrategies(DASHBOARD_STRATEGY_LIST_QUERY, token);
}

function makeBacktestsFetcher(token: string) {
  return () => listBacktests(DASHBOARD_BACKTEST_LIST_QUERY, token);
}

function makeOptimizationRunsFetcher(token: string) {
  return () => listOptimizationRuns(DASHBOARD_OPTIMIZATION_LIST_QUERY, token);
}

function makeExchangeAccountsFetcher(token: string) {
  return () => listExchangeAccounts(token);
}

function makeLiveSessionsFetcher(token: string) {
  return () => listLiveSessions(token);
}

function makeLiveSessionStateFetcher(sessionId: string, token: string) {
  return () => getLiveSessionState(sessionId, token);
}

// 세션 목록 → 활성 세션 state 는 순서가 있는 2단이다. 코크핏의 useLiveSessionsAggregate 가
// 목록이 온 뒤에야 state 를 팬아웃하던 워터폴을 서버에서 미리 끝낸다.
// ★state 키는 client 전용 `liveSessionStateQuery`(hooks.ts)와 같은 `liveSessionKeys.state` 여야
//   한다 — 갈리면 hydrate 가 빗나가 같은 요청이 두 번 나간다(dashboard-prefetch.test.tsx 가 고정).
// 목록 prefetch 가 실패하면 캐시에 데이터가 없어 state 는 건너뛴다.
async function prefetchSessionsWithStates(queryClient: QueryClient, uid: string, token: string) {
  await queryClient.prefetchQuery({
    queryKey: liveSessionKeys.list(uid),
    queryFn: makeLiveSessionsFetcher(token),
  });
  const sessions = queryClient.getQueryData<Awaited<ReturnType<typeof listLiveSessions>>>(
    liveSessionKeys.list(uid),
  );
  const activeSessions = (sessions?.items ?? []).filter((s) => s.is_active);
  await Promise.all(
    activeSessions.map((s) =>
      queryClient.prefetchQuery({
        queryKey: liveSessionKeys.state(uid, s.id),
        queryFn: makeLiveSessionStateFetcher(s.id, token),
      }),
    ),
  );
}

export default async function DashboardPage() {
  // proxy.ts 가 이 라우트를 보호하므로 익명 접근은 여기까지 오지 않는다.
  // queryKey 팩토리가 userId 를 요구한다 — client 훅과 같은 uid 를 쓴다.
  const { userId, token } = await getServerAuth();
  const uid = userId ?? "anon";
  const queryClient = new QueryClient();

  if (token) {
    // 다섯 갈래는 서로 독립이라 함께 기다린다(async-parallel). prefetchQuery 는 실패를 삼키므로
    // 실패한 쿼리는 dehydrate 에서 빠지고 클라이언트가 종전처럼 직접 가져온다(silent degrade).
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: strategyKeys.list(uid, DASHBOARD_STRATEGY_LIST_QUERY),
        queryFn: makeStrategiesFetcher(token),
      }),
      queryClient.prefetchQuery({
        queryKey: backtestKeys.list(uid, DASHBOARD_BACKTEST_LIST_QUERY),
        queryFn: makeBacktestsFetcher(token),
      }),
      queryClient.prefetchQuery({
        queryKey: optimizerKeys.list(uid, DASHBOARD_OPTIMIZATION_LIST_QUERY),
        queryFn: makeOptimizationRunsFetcher(token),
      }),
      queryClient.prefetchQuery({
        queryKey: tradingKeys.exchangeAccounts(uid),
        queryFn: makeExchangeAccountsFetcher(token),
      }),
      prefetchSessionsWithStates(queryClient, uid, token),
    ]);
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <DashboardCockpit />
    </HydrationBoundary>
  );
}
