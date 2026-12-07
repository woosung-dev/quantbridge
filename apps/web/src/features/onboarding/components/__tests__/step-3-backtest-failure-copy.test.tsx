// 온보딩 백테스트 실패 문구 — 서버 내부 경로를 사용자에게 보이지 않는다 ([BL-889] ⑶).
/**
 * 실패 사유는 `describeApiError` 를 지나지 않는다. BE 가 `Backtest.error` 에 저장한 문자열
 * (`backtest/service.py` 의 `OHLCV fetch failed: {exc}`)을 진행률 응답이 그대로 실어 온다.
 * fixture provider 에서는 `{exc}` 가 서버 파일 경로라 화면에 `apps/api/data/fixtures/...` 가 보였다.
 */

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const progress = vi.hoisted(() => ({ error: null as string | null }));

vi.mock("@/features/backtest/hooks", () => ({
  useCreateBacktest: () => ({ mutate: vi.fn(), isPending: false }),
  useBacktestProgress: () => ({
    data: { status: "failed", error: progress.error },
    isLoading: false,
  }),
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { Step3Backtest } from "../step-3-backtest";

function renderStep() {
  render(
    <Step3Backtest
      strategyId="11111111-1111-4111-8111-111111111111"
      onBacktestReady={() => {}}
      onBack={() => {}}
    />,
  );
  return screen.getByRole("alert");
}

describe("BL-889 ⑶ — 시세 수집 실패 문구", () => {
  beforeEach(() => {
    progress.error = null;
  });

  it("OHLCV 수집 실패는 내부 경로 대신 사용자 문구로 보인다", () => {
    progress.error =
      "OHLCV fetch failed: No fixture for BTCUSDT 1h at /app/apps/api/data/fixtures/ohlcv/BTCUSDT_1h.csv";

    const alert = renderStep();

    expect(alert).toHaveTextContent("시세 데이터를 불러오지 못했습니다");
    expect(alert).not.toHaveTextContent("OHLCV");
    expect(alert).not.toHaveTextContent("fixtures");
  });

  it("다른 실패 사유는 그대로 보인다 (매핑은 이 한 경우만)", () => {
    progress.error = "Strategy not found at execute time";

    expect(renderStep()).toHaveTextContent("Strategy not found at execute time");
  });

  it("사유가 없으면 기존 대체 문구를 보인다", () => {
    expect(renderStep()).toHaveTextContent("알 수 없는 오류");
  });
});
