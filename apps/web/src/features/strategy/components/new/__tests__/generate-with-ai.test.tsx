// [ADR-041] 자연어 → 전략 생성 화면.
//
// 잠그는 것 다섯.
//  ⑴ 판정 칩이 **서버 값**을 그린다(LLM 이 아니라 `analyze_coverage`).
//  ⑵ 미지원이면 **무엇이 막았는지** 보이고 「이 코드 쓰기」가 막힌다.
//  ⑶ 드리프트가 있으면 「**다를 수 있습니다**」로 경고한다 — 「다릅니다」가 아니다.
//  ⑷ 생성만으로 저장되지 않는다 — 사용자가 눌러야 소스에 들어간다.
//  ⑸ 실패하면 서버가 가른 이유대로 말하고 예제라는 대안을 가리킨다.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { GenerateWithAI } from "@/features/strategy/components/new/generate-with-ai";
import { ApiError } from "@/lib/api-client";

const mockUseGenerateStrategy = vi.hoisted(() => vi.fn());
vi.mock("@/features/strategy/hooks", () => ({
  useGenerateStrategy: () => mockUseGenerateStrategy(),
}));

const RUNNABLE = {
  provider: "anthropic" as const,
  pine_source: '//@version=5\nstrategy("RSI")\nr = ta.rsi(close, 14)\n',
  llm_python: "r = ta.rsi(close, 14)\n",
  notes: ["손절이 없습니다."],
  is_runnable: true,
  unsupported: [],
  drift: { rendered_python: "r = ta.rsi(close, 14)\n", only_in_llm: [], only_in_rendered: [] },
};

function ready(data: unknown, extra: Record<string, unknown> = {}) {
  const mutate = vi.fn();
  mockUseGenerateStrategy.mockReturnValue({
    mutate,
    data,
    isPending: false,
    isError: false,
    ...extra,
  });
  return mutate;
}

function renderIt(onUsePine = vi.fn()) {
  render(
    <GenerateWithAI
      symbol="BTC/USDT"
      timeframe="1h"
      currentPine=""
      hasName={false}
      focusRequest={0}
      onUsePine={onUsePine}
    />,
  );
  return onUsePine;
}

describe("GenerateWithAI", () => {
  afterEach(() => {
    cleanup();
    mockUseGenerateStrategy.mockReset();
  });

  it("★생성만으로는 소스에 들어가지 않는다 — 눌러야 들어간다", () => {
    ready(RUNNABLE);
    const onUsePine = renderIt();

    expect(onUsePine).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "이 Pine 코드 쓰기" }));
    expect(onUsePine).toHaveBeenCalledWith(RUNNABLE.pine_source);
  });

  it("판정 칩은 서버 값을 그린다", () => {
    ready(RUNNABLE);
    renderIt();
    expect(screen.getByTestId("generate-verdict").textContent).toBe("실행 가능");
  });

  it("★미지원이면 무엇이 막았는지 보이고 「이 코드 쓰기」가 막힌다", () => {
    ready({
      ...RUNNABLE,
      is_runnable: false,
      unsupported: ["ta.supertrend"],
      drift: null,
    });
    renderIt();

    expect(screen.getByTestId("generate-verdict").textContent).toBe("실행 불가");
    expect(screen.getByTestId("generate-blocked").textContent).toContain("ta.supertrend");
    const use = screen.getByRole("button", { name: "이 Pine 코드 쓰기" }) as HTMLButtonElement;
    expect(use.disabled).toBe(true);
  });

  it("★드리프트는 「다를 수 있습니다」로 말한다 — 탐지기가 확정할 수 없기 때문이다", () => {
    ready({
      ...RUNNABLE,
      drift: {
        rendered_python: "r = ta.rsi(close, 14)\n",
        only_in_llm: ["ta.macd"],
        only_in_rendered: [],
      },
    });
    renderIt();

    const box = screen.getByTestId("generate-drift");
    expect(box.textContent).toContain("다를 수 있습니다");
    expect(box.textContent).not.toContain("다릅니다.");
  });

  it("드리프트 경고는 한계와 할 일을 함께 말하고, 이름 목록은 접어 둔다", () => {
    ready({
      ...RUNNABLE,
      drift: {
        rendered_python: "r = ta.rsi(close, 14)\n",
        only_in_llm: ["ta.macd"],
        only_in_rendered: ["ta.rsi", "close"],
      },
    });
    renderIt();

    const box = screen.getByTestId("generate-drift");
    expect(box).toHaveTextContent("이름만 비교");
    expect(box).toHaveTextContent("확정하지 못합니다");
    expect(box).toHaveTextContent("실행되는 것은 아래 Pine 코드뿐입니다");
    expect(screen.getByTestId("generate-drift-action")).toHaveTextContent("백테스트의 거래 내역");

    expect(screen.getByText("파이썬에만: ta.macd")).not.toBeVisible();
    fireEvent.click(screen.getByText("어긋난 이름 보기 (3개)"));
    expect(screen.getByText("파이썬에만: ta.macd")).toBeVisible();
    expect(screen.getByText("Pine 에만: ta.rsi, close")).toBeVisible();
  });

  it("드리프트가 없으면 경고를 그리지 않는다 (음성 대조)", () => {
    ready(RUNNABLE);
    renderIt();
    expect(screen.queryByTestId("generate-drift")).toBeNull();
  });

  // 코드는 `apps/api/src/strategy/router.py` 의 `/generate` 가 내는 것과 같아야 한다.
  it.each([
    [
      "503 AI 사용 불가",
      new ApiError(503, "generate_provider_unavailable", "API 503"),
      "지금은 AI 초안을 쓸 수 없습니다.",
    ],
    [
      "504 시간 초과",
      new ApiError(504, "generate_provider_timeout", "API 504"),
      "AI 가 제시간에 답하지 않았습니다.",
    ],
    [
      "429 요청 한도",
      new ApiError(429, "rate_limit_exceeded", "API 429"),
      "짧은 시간에 너무 많이 요청했습니다.",
    ],
    ["502 생성 실패", new ApiError(502, "generate_failed", "API 502"), "전략을 만들지 못했습니다."],
    // 배포 중 프록시가 내는 503 은 AI 사용 불가가 아니다.
    ["코드 없는 503", new ApiError(503, "unknown_error", "API 503"), "전략을 만들지 못했습니다."],
    ["네트워크 실패", new TypeError("Failed to fetch"), "전략을 만들지 못했습니다."],
  ])("★실패 이유를 갈라 말하고 예제를 가리킨다 — %s", (_label, error, title) => {
    ready(undefined, { isError: true, error });
    renderIt();

    const box = screen.getByTestId("generate-error");
    expect(box).toHaveTextContent(title);
    if (error instanceof ApiError && error.code === "generate_provider_unavailable") {
      expect(box).toHaveTextContent("「예제로 원문 바꾸기」로 먼저 시작해 보세요");
    }
    expect(screen.getByRole("link", { name: "예제 버튼으로 가기" })).toHaveAttribute(
      "href",
      "#strategy-pine-source",
    );
  });

  // `.strip-note` 는 flex 라 직계 자식이 둘 이상이면 좁은 폭에서 문장이 칸으로 쪼개진다.
  it("안내 문장은 한 덩어리로 흐른다", () => {
    ready({ ...RUNNABLE, is_runnable: false, unsupported: ["ta.supertrend"] });
    renderIt();

    const notes = [...screen.getByTestId("generate-with-ai").querySelectorAll(".strip-note")];
    expect(notes).toHaveLength(2);
    for (const note of notes) expect(note.childNodes).toHaveLength(1);
  });

  it("프롬프트가 짧으면 생성 버튼이 막힌다", () => {
    ready(null);
    renderIt();
    const btn = screen.getByRole("button", { name: "AI 로 만들기" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("어떤 전략을 원하시나요?"), {
      target: { value: "RSI 과매도에서 롱 잡는 전략" },
    });
    expect(
      (screen.getByRole("button", { name: "AI 로 만들기" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });
});
