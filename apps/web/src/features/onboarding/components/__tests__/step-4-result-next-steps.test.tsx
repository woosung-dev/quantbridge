// 온보딩 4단계 — 결과 풀이 문장과 「내 전략으로 해 보기」 동선.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUseBacktest = vi.fn();

vi.mock("@/features/backtest/hooks", () => ({
  useBacktest: (...args: unknown[]) => mockUseBacktest(...args),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// className 을 넘겨야 코퍼 버튼 수를 셀 수 있다.
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { Step4Result } from "../step-4-result";

const BACKTEST_ID = "11111111-1111-4111-8111-111111111111";
const METRICS = { total_return: "-0.0002", win_rate: "0.25", num_trades: 8, completed_trades: 8 };
const DETAIL = {
  metrics: METRICS,
  period_start: "2026-11-01T10:23:45Z",
  period_end: "2026-12-01T10:23:45Z",
  data_coverage: {
    actual_start: "2026-11-01T11:00:00Z",
    actual_end: "2026-12-01T10:00:00Z",
    bar_count: 720,
    expected_bars: 720,
    missing_bars: 0,
  },
};

function mockDetail(data: Record<string, unknown> | undefined, isLoading = false) {
  mockUseBacktest.mockReturnValue({ data, isLoading, isError: false, refetch: vi.fn() });
}

beforeEach(() => {
  mockDetail({ metrics: METRICS });
});

describe("Step4Result 결과 풀이", () => {
  it("요청 구간을 빠짐없이 계산했으면 기간과 지표로 풀이 문장을 만든다", () => {
    mockDetail(DETAIL);
    render(<Step4Result backtestId={BACKTEST_ID} onFinish={vi.fn()} />);

    const summary = screen.getByTestId("onboarding-result-summary");
    expect(summary).toHaveTextContent(
      "30일 동안 거래를 8번 마쳐 2번 이겼고, 초기 자본 대비 거의 본전(-0.02%)입니다.",
    );
  });

  it.each([
    ["누락 봉이 있으면", { ...DETAIL.data_coverage, bar_count: 700, missing_bars: 20 }],
    ["커버리지를 모르면", null],
  ])("%s 기간을 말하지 않는다", (_label, data_coverage) => {
    mockDetail({ ...DETAIL, data_coverage });
    render(<Step4Result backtestId={BACKTEST_ID} onFinish={vi.fn()} />);

    const summary = screen.getByTestId("onboarding-result-summary");
    expect(summary).toHaveTextContent("거래를 8번 마쳐 2번 이겼고");
    expect(summary).not.toHaveTextContent("일 동안");
  });

  it("completed_trades 가 없으면 승수도 완료 건수도 문장으로 말하지 않는다", () => {
    // 전체 6건 중 완료 4건·승 2건이면 승률 0.5 × 6 = 3 이 우연히 정수라 「3번 이겼고」가 나왔다.
    mockDetail({ metrics: { total_return: "0.01", win_rate: "0.5", num_trades: 6 } });
    const { container } = render(<Step4Result backtestId={BACKTEST_ID} onFinish={vi.fn()} />);

    expect(screen.queryByTestId("onboarding-result-summary")).toBeNull();
    expect(container).not.toHaveTextContent(/번 마쳐|이겼/);
  });

  it("미청산 거래가 있으면 총 수익률에 평가손익이 들어 있다고 밝힌다", () => {
    mockDetail({ metrics: { ...METRICS, num_trades: 9 } });
    render(<Step4Result backtestId={BACKTEST_ID} onFinish={vi.fn()} />);

    expect(screen.getByTestId("onboarding-result-summary")).toHaveTextContent(
      "총 수익률에는 아직 끝나지 않은(미청산) 거래 1건의 평가손익도 들어 있습니다.",
    );
  });

  it.each([
    ["조회 중", undefined, true],
    ["지표 없음", { metrics: null }, false],
  ])("%s이면 풀이를 그리지 않는다", (_label, data, isLoading) => {
    mockDetail(data, isLoading);
    render(<Step4Result backtestId={BACKTEST_ID} onFinish={vi.fn()} />);

    expect(screen.queryByTestId("onboarding-result-summary")).toBeNull();
  });
});

describe("Step4Result 다음 단계", () => {
  it("머리말이 권장 카드와 같은 다음 행동(내 전략)을 말한다", () => {
    render(<Step4Result backtestId={BACKTEST_ID} onFinish={vi.fn()} />);

    const lede = screen.getByRole("heading", { name: "첫 백테스트 완주" }).parentElement;
    expect(lede).toHaveTextContent("결과 요약을 확인하고 내 전략으로 이어 가세요.");
    expect(lede).not.toHaveTextContent("대시보드");
  });

  it("첫 카드가 권장 「내 전략으로 해 보기」이고 두 길을 준다", () => {
    const { container } = render(<Step4Result backtestId={BACKTEST_ID} onFinish={vi.fn()} />);

    const cards = container.querySelectorAll<HTMLElement>(".cta-row > .cta");
    expect(cards.length).toBe(4);
    const first = within(cards[0]!);
    expect(first.getByRole("heading", { name: "내 전략으로 해 보기" })).toBeInTheDocument();
    expect(first.getByText("권장")).toBeInTheDocument();
    expect(first.getByRole("link", { name: "Pine 코드가 있어요" })).toHaveAttribute(
      "href",
      "/strategies/new",
    );
    expect(first.getByRole("link", { name: "말로 설명할게요 (AI 초안)" })).toHaveAttribute(
      "href",
      "/strategies/new?start=ai",
    );
  });

  it("권장 카드와 코퍼 주 액션은 하나뿐이고 같은 카드에 있다", () => {
    const { container } = render(<Step4Result backtestId={BACKTEST_ID} onFinish={vi.fn()} />);

    expect(container.querySelectorAll(".cta.recommended").length).toBe(1);
    expect(container.querySelectorAll(".btn-primary").length).toBe(1);
    expect(container.querySelector(".cta.recommended .btn-primary")).toHaveTextContent(
      "Pine 코드가 있어요",
    );
  });

  it("전략 링크는 온보딩 진행도를 비우지 않는다 — 뒤로 가면 결과가 남아 있어야 한다", () => {
    const onFinish = vi.fn();
    render(<Step4Result backtestId={BACKTEST_ID} onFinish={onFinish} />);

    for (const name of ["Pine 코드가 있어요", "말로 설명할게요 (AI 초안)"]) {
      const link = screen.getByRole("link", { name });
      link.addEventListener("click", (event) => event.preventDefault());
      fireEvent.click(link);
    }
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "대시보드로 이동" }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});
