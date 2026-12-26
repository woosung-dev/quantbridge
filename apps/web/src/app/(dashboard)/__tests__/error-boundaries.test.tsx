// 대시보드와 초대 route error boundary의 공통 Next.js 계약을 검증한다.

import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import DashboardError from "../error";
import BacktestsError from "../backtests/error";
import DashboardRouteError from "../dashboard/error";
import OrdersError from "../orders/error";
import StrategiesError from "../strategies/error";
import TradingError from "../trading/error";
import InviteError from "../../invite/[token]/error";

type ErrorBoundaryProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

type ErrorBoundaryCase = {
  name: string;
  ErrorBoundary: ComponentType<ErrorBoundaryProps>;
  hasHeading: boolean;
  rendersDigest: boolean;
};

const DIGEST = "ref-xyz-123";
const ERROR_BOUNDARIES: ErrorBoundaryCase[] = [
  {
    name: "dashboard group",
    ErrorBoundary: DashboardError,
    hasHeading: true,
    rendersDigest: true,
  },
  {
    name: "backtests",
    ErrorBoundary: BacktestsError,
    hasHeading: false,
    rendersDigest: true,
  },
  {
    name: "dashboard",
    ErrorBoundary: DashboardRouteError,
    hasHeading: false,
    rendersDigest: true,
  },
  {
    name: "orders",
    ErrorBoundary: OrdersError,
    hasHeading: false,
    rendersDigest: true,
  },
  {
    name: "strategies",
    ErrorBoundary: StrategiesError,
    hasHeading: false,
    rendersDigest: true,
  },
  {
    name: "trading",
    ErrorBoundary: TradingError,
    hasHeading: false,
    rendersDigest: true,
  },
  {
    name: "invite token",
    ErrorBoundary: InviteError,
    hasHeading: true,
    rendersDigest: false,
  },
];

const DEFAULT_FALLBACK =
  "예상치 못한 오류가 발생했습니다. 다시 시도하거나 잠시 후 새로고침해 주세요.";

/** 마크업이 같은 라우트 4개 — 서로 다른 것은 testId · title · 빈 message 일 때의 대체 문구뿐이다. */
const CARD_ERROR_BOUNDARIES = [
  {
    name: "backtests",
    ErrorBoundary: BacktestsError,
    testId: "backtests-route-error",
    title: "백테스트 목록을 표시하지 못했습니다.",
    fallback: DEFAULT_FALLBACK,
  },
  {
    name: "dashboard",
    ErrorBoundary: DashboardRouteError,
    testId: "dashboard-route-error",
    title: "대시보드를 표시하지 못했습니다.",
    fallback: DEFAULT_FALLBACK,
  },
  {
    name: "orders",
    ErrorBoundary: OrdersError,
    testId: "orders-route-error",
    title: "주문 원장을 표시하지 못했습니다.",
    fallback: DEFAULT_FALLBACK,
  },
  {
    name: "trading",
    ErrorBoundary: TradingError,
    testId: "trading-route-error",
    title: "트레이딩 코크핏을 표시하지 못했습니다.",
    fallback:
      "예상치 못한 오류가 발생했습니다. 주문을 내기 전에 다시 시도하거나 잠시 후 새로고침해 주세요.",
  },
];

let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  consoleErrorSpy.mockRestore();
});

describe("dashboard route error boundaries", () => {
  it.each(ERROR_BOUNDARIES)("%s renders without throwing", ({ ErrorBoundary }) => {
    const { container } = render(
      <ErrorBoundary error={new Error("Network failed")} reset={vi.fn()} />,
    );

    expect(container.textContent).not.toBe("");
  });

  it.each(ERROR_BOUNDARIES)("%s wires retry to reset", ({ ErrorBoundary }) => {
    const reset = vi.fn();
    render(<ErrorBoundary error={new Error("Transient")} reset={reset} />);

    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it.each(ERROR_BOUNDARIES)(
    "%s records whether it has a readable heading",
    ({ ErrorBoundary, hasHeading }) => {
      render(<ErrorBoundary error={new Error("Network failed")} reset={vi.fn()} />);

      const headings = screen.queryAllByRole("heading");
      if (hasHeading) {
        expect(headings.length).toBeGreaterThanOrEqual(1);
        expect(headings.some((heading) => heading.textContent?.trim())).toBe(true);
        return;
      }

      expect(headings).toHaveLength(0);
    },
  );

  it.each(ERROR_BOUNDARIES)(
    "%s records whether it exposes the error digest",
    ({ ErrorBoundary, rendersDigest }) => {
      const { container } = render(
        <ErrorBoundary
          error={Object.assign(new Error("Network failed"), { digest: DIGEST })}
          reset={vi.fn()}
        />,
      );

      if (rendersDigest) {
        expect(container.textContent).toContain(DIGEST);
        return;
      }

      expect(container.textContent).not.toContain(DIGEST);
    },
  );

  it.each(ERROR_BOUNDARIES)("%s handles an absent digest", ({ ErrorBoundary }) => {
    const { container } = render(
      <ErrorBoundary error={new Error("Network failed")} reset={vi.fn()} />,
    );

    expect(container.textContent).not.toContain("undefined");
  });

  it.each(CARD_ERROR_BOUNDARIES)(
    "$name shows its own title and falls back only when the message is empty",
    ({ ErrorBoundary, testId, title, fallback }) => {
      const { rerender } = render(<ErrorBoundary error={new Error("")} reset={vi.fn()} />);
      const box = screen.getByTestId(testId);

      expect(box.querySelector(".state-title")?.textContent).toBe(title);
      expect(box.querySelector(".state-body")?.textContent).toBe(fallback);

      rerender(<ErrorBoundary error={new Error("Network failed")} reset={vi.fn()} />);

      expect(box.querySelector(".state-body")?.textContent).toBe("Network failed");
    },
  );

  it("keeps at least five distinct route error screens", () => {
    const contents = ERROR_BOUNDARIES.map(({ ErrorBoundary }) => {
      const { container, unmount } = render(
        <ErrorBoundary error={new Error("Network failed")} reset={vi.fn()} />,
      );
      const content = container.textContent;
      unmount();
      return content;
    });

    expect(new Set(contents).size).toBeGreaterThanOrEqual(5);
  });
});
