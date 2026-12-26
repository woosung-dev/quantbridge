"use client";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";

import { StateBox } from "@/components/state-box";

/** 대시보드 라우트 error boundary 의 공용 카드 화면. `error.message` 가 비면 `fallbackBody` 를 보인다. */
export function DashboardRouteError({
  error,
  reset,
  testId,
  title,
  fallbackBody = "예상치 못한 오류가 발생했습니다. 다시 시도하거나 잠시 후 새로고침해 주세요.",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  testId: string;
  title: string;
  fallbackBody?: string;
}) {
  return (
    <main className="page">
      <div className="card">
        <div className="card-body">
          <StateBox
            tone="failed"
            testId={testId}
            icon={<AlertTriangleIcon />}
            title={title}
            body={error.message || fallbackBody}
            code={error.digest ? `ref: ${error.digest}` : undefined}
          >
            <button className="btn btn-primary" type="button" onClick={reset}>
              <RefreshCwIcon aria-hidden="true" />
              다시 시도
            </button>
          </StateBox>
        </div>
      </div>
    </main>
  );
}
