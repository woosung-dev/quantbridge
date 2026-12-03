// Sprint 7c: Strategy 도메인 유틸 — 409 에러 판별 타입 가드.

import type { ApiError } from "@/lib/api-client";

export { formatDateTime } from "@/lib/format";

/**
 * DELETE 시도 시 Backend가 409 conflict(`strategy_has_backtests`)로 응답한 경우를 식별.
 * 호출부에서 `true`일 때 "archive fallback" 모달로 전환하기 위한 타입 가드.
 */
export function isStrategyHasBacktestsError(err: unknown): boolean {
  const e = err as Partial<ApiError>;
  return e?.status === 409 && e?.code === "strategy_has_backtests";
}
