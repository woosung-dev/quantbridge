// 백테스트 상세 페이지 (/backtests/[id], Server Component) — 세션 JWT 로 상세(useBacktest)를
// 서버에서 prefetch 한 뒤 HydrationBoundary 로 BacktestDetailView 에 hydrate (레이아웃은 하위 컴포넌트가 소유).
import type { Metadata } from "next";
import { HydrationBoundary, QueryClient, dehydrate } from "@tanstack/react-query";

import { getServerAuth } from "@/lib/auth-server";
import { getBacktest } from "@/features/backtest/api";
import { backtestKeys } from "@/features/backtest/query-keys";

import { BacktestDetailView } from "@/features/backtest/components/backtest-detail-view";

export const metadata: Metadata = {
  title: "백테스트 상세",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

function makePrefetchDetailFetcher(id: string, token: string) {
  return () => getBacktest(id, token);
}

export default async function BacktestDetailPage({ params }: PageProps) {
  // params 와 세션 조회는 서로 독립이라 함께 기다린다(async-parallel).
  const [{ id }, { userId, token }] = await Promise.all([params, getServerAuth()]);
  const queryClient = new QueryClient();
  const uid = userId ?? "anon";

  // 상세만 prefetch 한다. 진행률(backtestKeys.progress)은 폴링 쿼리라 종전대로 클라이언트가
  // 직접 받아 폴링한다. id 형식 검증은 하지 않는다 — 404/422 는 종전대로 BE 가 소유하고,
  // 실패한 prefetch 는 dehydrate 되지 않아 클라이언트가 다시 받아 같은 오류 UI 를 그린다.
  if (token) {
    try {
      await queryClient.prefetchQuery({
        queryKey: backtestKeys.detail(uid, id),
        queryFn: makePrefetchDetailFetcher(id, token),
      });
    } catch {
      // silent degrade — 클라이언트 측 재시도.
    }
  }

  // BacktestDetailView 가 <main className="page"> 로 C 디자인 언어 최대폭·패딩을 소유한다.
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <BacktestDetailView id={id} />
    </HydrationBoundary>
  );
}
