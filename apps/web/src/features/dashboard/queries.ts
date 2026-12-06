// 워크스페이스 대시보드의 목록 쿼리 인자 — 서버·클라이언트 공용 순수 모듈("use client" 없음).
//
// ★서버 page(prefetch)와 코크핏(훅)이 **같은 상수**를 쓴다. 두 곳이 각자 리터럴을 쓰면 queryKey 가
//   조용히 어긋나 hydrate 된 캐시를 못 쓰고 같은 요청이 SSR·브라우저에서 두 번 나간다
//   ([BL-786] · `features/backtest/list-query.ts` 와 같은 처방). "use client" 파일에 두면 서버가
//   값이 아니라 client reference 를 받으므로 여기로 뺐다.
import type { BacktestListQuery } from "@/features/backtest/query-keys";
import type { OptimizationRunListQuery } from "@/features/optimizer/query-keys";
import type { StrategyListQuery } from "@/features/strategy/schemas";

/** §03 최근 실행표가 원장마다 가져오는 건수. */
export const DASHBOARD_RECENT_RUNS_LIMIT = 8;

/** §04 전략 목록 + 실행표의 전략명 매핑 + KPI 카운트(.total). */
export const DASHBOARD_STRATEGY_LIST_QUERY = {
  limit: 100,
  offset: 0,
  is_archived: false,
} as const satisfies StrategyListQuery;

/** 실행표 + 백테스트 KPI 카운트(.total). */
export const DASHBOARD_BACKTEST_LIST_QUERY = {
  limit: DASHBOARD_RECENT_RUNS_LIMIT,
  offset: 0,
} as const satisfies BacktestListQuery;

export const DASHBOARD_OPTIMIZATION_LIST_QUERY = {
  limit: DASHBOARD_RECENT_RUNS_LIMIT,
  offset: 0,
} as const satisfies OptimizationRunListQuery;
