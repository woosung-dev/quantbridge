"use client";

// 대시보드 라우트 에러 경계 (S7) — C 디자인 언어. render-time 예외를 catch 하고 reset 으로
// 재시도한다 (apps/web/AGENTS.md §6). 페이지 내부의 fetch 실패는 각 카드가 자체
// state-box 로 처리하므로, 여기는 그 위의 render 예외 안전망이다 (backtests/error.tsx 와 동형).

import { DashboardRouteError } from "@/components/dashboard-route-error";

interface DashboardErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function DashboardError({ error, reset }: DashboardErrorProps) {
  return (
    <DashboardRouteError
      error={error}
      reset={reset}
      testId="dashboard-route-error"
      title="대시보드를 표시하지 못했습니다."
    />
  );
}
