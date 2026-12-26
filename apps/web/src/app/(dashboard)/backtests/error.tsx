"use client";

// 백테스트 목록 라우트 에러 경계 (S5) — C 디자인 언어. render-time 예외를 catch 하고
// reset 으로 재시도한다 (apps/web/AGENTS.md §6). 목록 내부의 fetch 실패는
// BacktestList 가 자체 state-box 로 처리하므로, 여기는 그 위의 render 예외 안전망이다.

import { DashboardRouteError } from "@/components/dashboard-route-error";

interface BacktestsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function BacktestsError({ error, reset }: BacktestsErrorProps) {
  return (
    <DashboardRouteError
      error={error}
      reset={reset}
      testId="backtests-route-error"
      title="백테스트 목록을 표시하지 못했습니다."
    />
  );
}
