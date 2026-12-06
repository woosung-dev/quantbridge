// Optimizer run 상세 페이지 (server) — params 해석 후 세션 JWT 로 실행 상세(useOptimizationRun)를
// 서버에서 prefetch 하고 HydrationBoundary 로 client 상세 컴포넌트에 hydrate.
import type { Metadata } from "next";
import { HydrationBoundary, QueryClient, dehydrate } from "@tanstack/react-query";

import { getServerAuth } from "@/lib/auth-server";
import { getOptimizationRun } from "@/features/optimizer/api";
import { optimizerKeys } from "@/features/optimizer/query-keys";

import { OptimizerRunDetail } from "@/features/optimizer/components/optimizer-run-detail";

// 최적화 실행 개요 화면. 브랜드 접미는 root template 이 붙인다.
export const metadata: Metadata = {
  title: "최적화 실행 상세",
};

function makePrefetchRunFetcher(id: string, token: string) {
  return () => getOptimizationRun(id, token);
}

export default async function OptimizerRunPage({ params }: { params: Promise<{ id: string }> }) {
  // params 와 세션 조회는 서로 독립이라 함께 기다린다(async-parallel).
  const [{ id }, { userId, token }] = await Promise.all([params, getServerAuth()]);
  const queryClient = new QueryClient();
  const uid = userId ?? "anon";

  // 키는 클라이언트 useOptimizationRun 의 optimizerKeys.detail(uid, id) 와 같다. hydrate 된 데이터로
  // refetchInterval 이 계산돼 비종결 상태면 폴링이 종전대로 이어진다. 종속 쿼리(전략명)는 prefetch 하지 않는다.
  if (token) {
    try {
      await queryClient.prefetchQuery({
        queryKey: optimizerKeys.detail(uid, id),
        queryFn: makePrefetchRunFetcher(id, token),
      });
    } catch {
      // silent degrade — 클라이언트 측 재시도.
    }
  }

  // OptimizerRunDetail 이 <main className="page"> 셸을 직접 렌더한다(C 이식). 여기서 감싸지 않는다.
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <OptimizerRunDetail runId={id} />
    </HydrationBoundary>
  );
}
