// 온보딩 2단계 — 코드를 모르는 사람이 읽는 설명이 먼저, 코드 표기는 뒤에 온다.

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mutate = vi.hoisted(() => vi.fn());

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/features/strategy/hooks", () => ({
  useCreateStrategy: () => ({ mutate, isPending: false }),
}));

import { Step2Strategy } from "../step-2-strategy";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Step2Strategy 샘플 전략 설명", () => {
  it("사고파는 규칙과 EMA·봉의 뜻을 우리말로 적는다", () => {
    render(<Step2Strategy onStrategyReady={vi.fn()} onBack={vi.fn()} />);

    expect(
      screen.getByText("최근 12봉 평균 가격이 26봉 평균 가격을 위로 넘으면 삽니다."),
    ).toBeInTheDocument();
    expect(screen.getByText("다시 아래로 내려가면 팝니다.")).toBeInTheDocument();
    expect(screen.getByText(/최근 가격일수록 더 크게 반영하는 평균/)).toBeInTheDocument();
    expect(screen.getByText(/이 샘플은 1시간이 한 봉입니다/)).toBeInTheDocument();
  });

  it("코드 표기는 「참고」 목록에만 있고 우리말 규칙보다 뒤에 온다", () => {
    const { container } = render(<Step2Strategy onStrategyReady={vi.fn()} onBack={vi.fn()} />);

    const rules = container.querySelector(".ob-checklist")!;
    const code = container.querySelector(".ob-spec")!;
    expect(rules.compareDocumentPosition(code)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(code).toHaveTextContent("ta.crossover(fast, slow)");

    code.remove();
    expect(container).not.toHaveTextContent("ta.");
  });

  it("전략 목록에 남는 설명도 우리말로 저장한다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => "//@version=5" }),
    );
    render(<Step2Strategy onStrategyReady={vi.fn()} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "샘플로 시작하기" }));
    // 진행 중에는 화면 글자처럼 이름도 「등록 중」이 된다.
    expect(screen.getByRole("button", { name: "등록 중" })).toBeDisabled();

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    const body = mutate.mock.calls[0]![0] as { name: string; description: string };
    expect(body.name).toBe("EMA Crossover Demo (Onboarding)");
    expect(body.description).toContain("26봉 평균을 위로 넘으면 사고");
    expect(body.description).not.toContain("ta.");
  });
});
