// 방식별 평가 상한(그리드 9 · 베이지안 100 · 유전 100) characterization — 3폼이 상한을
// input 속성·라벨·zod 검증 문구·도움말·유전 예산 검사에 그대로 쓰는지 고정한다.
// BE 정본: optimizer/engine/grid_search.py `_MAX_GRID_CELLS` · bayesian.py `_MAX_BAYESIAN_EVALUATIONS`
// · genetic.py `_MAX_GENETIC_EVALUATIONS`.

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BayesianSearchForm } from "../bayesian-search-form";
import { GeneticSearchForm } from "../genetic-search-form";
import { GridSearchForm } from "../grid-search-form";

const BACKTEST_ID = "3f9c1a52-1111-4222-8333-944455556666";

vi.mock("@/features/optimizer/hooks", () => ({
  useSubmitGridSearch: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSubmitBayesianSearch: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSubmitGeneticSearch: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const forms = [
  { name: "그리드", Form: GridSearchForm, cap: 9, submitLabel: /그리드 탐색 실행/ },
  { name: "베이지안", Form: BayesianSearchForm, cap: 100, submitLabel: /베이지안 탐색 실행/ },
  {
    name: "유전 알고리즘",
    Form: GeneticSearchForm,
    cap: 100,
    submitLabel: /유전 알고리즘 탐색 실행/,
  },
] as const;

function maxEvaluationsInput(): HTMLInputElement {
  return document.getElementById("optimizer-max-evaluations") as HTMLInputElement;
}

describe.each(forms)("$name 폼 — 평가 상한 $cap", ({ Form, cap, submitLabel }) => {
  it("라벨과 input max 속성이 상한을 쓴다", () => {
    render(<Form backtestId={BACKTEST_ID} />);
    expect(screen.getByText(`최대 평가 횟수 (최대 ${cap})`)).toBeInTheDocument();
    expect(maxEvaluationsInput()).toHaveAttribute("max", String(cap));
  });

  it("상한 + 1 을 넣으면 상한 문구로 거부한다", async () => {
    render(<Form backtestId={BACKTEST_ID} />);
    fireEvent.change(maxEvaluationsInput(), { target: { value: String(cap + 1) } });
    // input max 속성의 네이티브 검증이 click 제출을 막으므로 form submit 으로 zod 검증까지 보낸다.
    fireEvent.submit(screen.getByRole("button", { name: submitLabel }).closest("form")!);
    expect(await screen.findByText(`최대 평가 횟수는 ${cap} 이하여야 합니다.`)).toBeInTheDocument();
  });
});

describe("그리드 폼 — 상한 기본값과 도움말", () => {
  it("max_evaluations 기본값은 9 이고 도움말이 9개를 말한다", () => {
    render(<GridSearchForm backtestId={BACKTEST_ID} />);
    expect(maxEvaluationsInput()).toHaveValue(9);
    expect(
      screen.getByText("전체 조합 수가 9개를 넘지 않도록 변수 범위를 조정해 주세요."),
    ).toBeInTheDocument();
  });
});

describe("유전 알고리즘 폼 — 서버 상한 예산 검사", () => {
  it("population × (gens+1) 이 100 을 넘으면 서버 상한 문구를 낸다", async () => {
    render(<GeneticSearchForm backtestId={BACKTEST_ID} />);
    fireEvent.change(maxEvaluationsInput(), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText(/개체군 크기/), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: /유전 알고리즘 탐색 실행/ }));
    // 30 × (4 + 1) = 150 > 100
    expect(await screen.findByText("평가 예산(150) > 서버 상한(100)입니다.")).toBeInTheDocument();
  });
});
