// Sprint 7c T5: /strategies/[id]/edit Server Component.
// UUID 포맷을 검증하여 잘못된 URL은 즉시 404 — 백엔드 라운드트립 전 early return.
// 통과하면 세션 JWT 로 상세(useStrategy)를 서버에서 prefetch 한 뒤 HydrationBoundary 로 EditorView 에 hydrate.

import type { Metadata } from "next";
import { HydrationBoundary, QueryClient, dehydrate } from "@tanstack/react-query";

import { notFound } from "next/navigation";

import { getServerAuth } from "@/lib/auth-server";
import { getStrategy } from "@/features/strategy/api";
import { strategyKeys } from "@/features/strategy/query-keys";
import { EditorView } from "@/features/strategy/components/edit/editor-view";
import { UUID_REGEX } from "@/lib/uuid";

// h1 은 전략 이름이라 동적이다 — <title> 은 형제 라우트("새 전략")와 같은 결의 정적 라벨을 쓴다.
export const metadata: Metadata = {
  title: "전략 편집",
};

function makePrefetchDetailFetcher(id: string, token: string) {
  return () => getStrategy(id, token);
}

export default async function StrategyEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // UUID 포맷 검증 — 잘못된 URL은 즉시 404. 세션 조회보다 먼저 해 404 경로에는 인증 조회도 없다.
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const { userId, token } = await getServerAuth();
  const queryClient = new QueryClient();
  const uid = userId ?? "anon";

  if (token) {
    try {
      await queryClient.prefetchQuery({
        queryKey: strategyKeys.detail(uid, id),
        queryFn: makePrefetchDetailFetcher(id, token),
      });
    } catch {
      // silent degrade — 클라이언트 측 재시도.
    }
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <EditorView id={id} />
    </HydrationBoundary>
  );
}
