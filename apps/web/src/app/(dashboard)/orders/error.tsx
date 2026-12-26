"use client";

// 주문 목록 라우트 에러 경계 — 목록 내부 fetch 실패와 별개인 render 예외 안전망.

import { DashboardRouteError } from "@/components/dashboard-route-error";

interface OrdersErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function OrdersError({ error, reset }: OrdersErrorProps) {
  return (
    <DashboardRouteError
      error={error}
      reset={reset}
      testId="orders-route-error"
      title="주문 원장을 표시하지 못했습니다."
    />
  );
}
