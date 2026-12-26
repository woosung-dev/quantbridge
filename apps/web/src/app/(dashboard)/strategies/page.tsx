// 전략 목록 페이지 (/strategies, Server Component) — 세션 JWT 로 React Query 를
// 서버에서 prefetch(buildStrategyListQuery — archived 제외, 20건) 후 HydrationBoundary 로 StrategyList 에 hydrate.
import type { Metadata } from "next";
import { HydrationBoundary, QueryClient, dehydrate } from "@tanstack/react-query";

import { getServerAuth } from "@/lib/auth-server";
import { listStrategies } from "@/features/strategy/api";
import { strategyKeys } from "@/features/strategy/query-keys";
import type { StrategyListQuery } from "@/features/strategy/schemas";
import { buildStrategyListQuery } from "@/features/strategy/sort";
import { StrategyList } from "@/features/strategy/components/strategy-list";

export const metadata: Metadata = {
  title: "전략",
};

// Sprint FE-02: queryFn을 모듈-level factory로 분리.
// token은 매 요청의 auth accessor 결과라 queryKey identity에 포함하지 않는다.
function makePrefetchListFetcher(query: StrategyListQuery, token: string) {
  return () => listStrategies(query, token);
}

export default async function StrategiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // C 이식(screen-06) — parse_status 필터는 client-side(현재 페이지 한정)라 서버 쿼리는
  // 페이지네이션 고정값만 쓴다.
  //
  // URL 정렬은 배열 파라미터의 첫 값만 사용한 뒤 buildStrategyListQuery로 query를 만든다.
  // client(StrategyList)도 같은 생성자를 부르므로 query와 queryKey가 SSR·브라우저에서 같다.
  //
  // proxy.ts가 이 라우트를 보호하므로 익명 접근은 여기까지 오지 않음.
  // queryKey factory가 userId를 요구 — client hook과 동일한 uid 사용.
  // searchParams 와 세션 조회는 서로 독립이라 함께 기다린다(async-parallel).
  const [params, { userId, token }] = await Promise.all([searchParams, getServerAuth()]);
  const orderByParam = Array.isArray(params.order_by) ? params.order_by[0] : params.order_by;
  const orderParam = Array.isArray(params.order) ? params.order[0] : params.order;
  const query = buildStrategyListQuery(orderByParam, orderParam);

  const queryClient = new QueryClient();
  const uid = userId ?? "anon";

  if (token) {
    // prefetchQuery 는 실패를 삼킨다. 실패한 쿼리는 dehydrate 에서 빠지고 클라이언트가 다시 받는다.
    await queryClient.prefetchQuery({
      queryKey: strategyKeys.list(uid, query),
      queryFn: makePrefetchListFetcher(query, token),
    });
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <StrategyList />
    </HydrationBoundary>
  );
}
