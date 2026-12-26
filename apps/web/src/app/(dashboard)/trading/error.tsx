"use client";

// 트레이딩 코크핏 라우트 에러 경계 (S8) — C 디자인 언어. render-time 예외를 catch 하고
// reset 으로 재시도한다 (apps/web/AGENTS.md §6). 패널 내부의 fetch 실패는 각
// 패널이 자체 state-box 로 처리하므로, 여기는 그 위의 render 예외 안전망이다.

import { DashboardRouteError } from "@/components/dashboard-route-error";

interface TradingErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function TradingError({ error, reset }: TradingErrorProps) {
  return (
    <DashboardRouteError
      error={error}
      reset={reset}
      testId="trading-route-error"
      title="트레이딩 코크핏을 표시하지 못했습니다."
      fallbackBody="예상치 못한 오류가 발생했습니다. 주문을 내기 전에 다시 시도하거나 잠시 후 새로고침해 주세요."
    />
  );
}
