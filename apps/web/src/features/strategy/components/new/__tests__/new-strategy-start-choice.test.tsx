// 새 전략 — 시작 방법 선택. 코드가 없는 사람의 입구(AI 초안)가 편집기보다 먼저 보여야 한다.
//
// 잠그는 것 다섯.
//  ⑴ 두 갈래가 편집기보다 **앞에** 있고, 고르지 않아도 붙여넣기 흐름은 그대로 떠 있다.
//  ⑵ 「말로」를 고르면 지연 로드가 끝난 뒤 입력칸에 포커스가 간다.
//  ⑶ 「Pine」으로 돌아가면 AI 영역은 접히되 적던 요청은 남는다.
//  ⑷ `?start=ai` 는 클릭 없이 펼친 채 연다.
//  ⑸ 「이 Pine 코드 쓰기」를 누른 자리에 다음 할 일이 뜨고, 원문을 고치면 사라진다.
//     그동안 이 섹션의 주 버튼은 언제나 하나다.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const hoisted = vi.hoisted(() => ({
  query: "",
  generated: undefined as unknown,
  revealLine1: vi.fn((_line: number) => true),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(hoisted.query),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/monaco/pine-editor", async () => {
  const React = await import("react");
  type Props = {
    value: string;
    onChange: (value: string) => void;
    ref?: React.Ref<{ revealLine1: (line: number) => boolean }>;
  };
  return {
    PineEditor: ({ value, onChange, ref }: Props) => {
      React.useImperativeHandle(ref, () => ({ revealLine1: hoisted.revealLine1 }), []);
      return (
        <textarea
          data-testid="pine-editor"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    },
  };
});
vi.mock("@/features/strategy/components/new/parse-result-panel", () => ({
  ParseResultPanel: () => <div data-testid="parse-result-panel" />,
}));
vi.mock("@/features/strategy/hooks", () => ({
  useGenerateStrategy: () => ({
    mutate: vi.fn(),
    data: hoisted.generated,
    isPending: false,
    isError: false,
  }),
  useCreateStrategy: () => ({ mutate: vi.fn(), isPending: false }),
  useCurrentSourceParse: () => ({ parse: vi.fn(), result: null, loading: false, error: null }),
}));

import { NewStrategyWizard } from "@/features/strategy/components/new/new-strategy-wizard";

const PROMPT_LABEL = "어떤 전략을 원하시나요?";
const GENERATED_PINE = '//@version=5\nstrategy("RSI")';
const scrollIntoView = vi.fn();
let originalScrollIntoView: PropertyDescriptor | undefined;

const pineChoice = () => screen.getByRole("button", { name: /Pine 코드가 있어요/ });
const aiChoice = () => screen.getByRole("button", { name: /말로 설명할게요/ });

beforeEach(() => {
  hoisted.query = "";
  hoisted.generated = undefined;
  hoisted.revealLine1.mockClear();
  scrollIntoView.mockClear();
  localStorage.clear();
  originalScrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: scrollIntoView,
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  if (originalScrollIntoView) {
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", originalScrollIntoView);
  } else {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  }
});

describe("NewStrategyWizard — 시작 방법 선택", () => {
  it("두 갈래가 편집기보다 앞에 있고, 고르지 않아도 붙여넣기 흐름이 떠 있다", () => {
    render(<NewStrategyWizard />);
    const editor = screen.getByTestId("pine-editor");

    for (const choice of [pineChoice(), aiChoice()]) {
      expect(choice).toHaveAttribute("aria-pressed", "false");
      expect(
        choice.compareDocumentPosition(editor) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(screen.queryByLabelText(PROMPT_LABEL)).toBeNull();
    expect(screen.getByRole("button", { name: "파일 열기" })).toBeVisible();
    expect(screen.getByTestId("parse-result-panel")).toBeVisible();
  });

  it("「말로 설명할게요」를 고르면 AI 초안이 펼쳐지고 입력칸에 포커스가 간다", async () => {
    render(<NewStrategyWizard />);
    fireEvent.click(aiChoice());

    const prompt = await screen.findByLabelText(PROMPT_LABEL);
    await waitFor(() => expect(prompt).toHaveFocus());
    expect(aiChoice()).toHaveAttribute("aria-pressed", "true");
    // 이미 열려 있어도 다시 누르면 입력칸으로 데려간다.
    prompt.blur();
    fireEvent.click(aiChoice());
    expect(prompt).toHaveFocus();
  });

  it("「Pine 코드가 있어요」는 편집기로 보내고, 접힌 AI 초안은 적던 요청을 보존한다", async () => {
    render(<NewStrategyWizard />);
    fireEvent.click(aiChoice());
    const prompt = await screen.findByLabelText(PROMPT_LABEL);
    fireEvent.change(prompt, { target: { value: "이동평균 상향 돌파 시 진입" } });

    // 접히기 전에 스크롤하면 접힌 높이만큼 엉뚱한 곳에 멈춘다.
    let isFoldedAtScroll = false;
    scrollIntoView.mockImplementationOnce(() => {
      isFoldedAtScroll = prompt.closest("[hidden]") !== null;
    });
    fireEvent.click(pineChoice());
    expect(isFoldedAtScroll).toBe(true);
    expect(prompt).not.toBeVisible();
    expect(pineChoice()).toHaveAttribute("aria-pressed", "true");
    expect(hoisted.revealLine1).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByLabelText("Pine 소스"));

    fireEvent.click(aiChoice());
    expect(prompt).toBeVisible();
    expect(prompt).toHaveValue("이동평균 상향 돌파 시 진입");
  });

  it("?start=ai 로 들어오면 클릭 없이 펼쳐져 있고 포커스는 빼앗지 않는다", async () => {
    hoisted.query = "start=ai";
    render(<NewStrategyWizard />);

    const prompt = await screen.findByLabelText(PROMPT_LABEL);
    expect(prompt).toBeVisible();
    expect(prompt).not.toHaveFocus();
    expect(aiChoice()).toHaveAttribute("aria-pressed", "true");
  });

  it("모르는 start 값은 무시한다 (음성 대조)", () => {
    hoisted.query = "start=pine";
    render(<NewStrategyWizard />);
    expect(screen.queryByLabelText(PROMPT_LABEL)).toBeNull();
    expect(aiChoice()).toHaveAttribute("aria-pressed", "false");
  });

  it("「이 Pine 코드 쓰기」 뒤 그 자리에 다음 할 일이 뜨고, 원문을 고치면 사라진다", async () => {
    hoisted.query = "start=ai";
    hoisted.generated = {
      provider: "anthropic",
      pine_source: GENERATED_PINE,
      llm_python: "",
      notes: [],
      is_runnable: true,
      unsupported: [],
      drift: null,
    };
    render(<NewStrategyWizard />);
    const usePine = await screen.findByRole("button", { name: "이 Pine 코드 쓰기" });
    const primaryActions = () =>
      [...screen.getByLabelText("시작 방법").querySelectorAll(".btn-primary")].map(
        (el) => el.textContent,
      );
    expect(primaryActions()).toEqual(["이 Pine 코드 쓰기"]);
    fireEvent.click(usePine);
    expect(primaryActions()).toEqual(["전략 이름 적기"]);

    expect(screen.getByTestId("pine-editor")).toHaveValue(GENERATED_PINE);
    const nextStep = screen.getByTestId("generate-next-step");
    expect(nextStep).toHaveFocus();
    expect(nextStep).toHaveTextContent("편집기에 넣었습니다. 아직 저장되지 않았습니다.");

    // 링크 목적지가 실제로 화면에 있어야 한다 — id 가 바뀌면 링크가 조용히 죽는다.
    const toName = within(nextStep).getByRole("link", { name: "전략 이름 적기" });
    expect(toName).toHaveAttribute("href", `#${screen.getByLabelText("전략 이름").id}`);
    expect(
      within(nextStep).getByRole("link", { name: "「전략으로 저장」으로 가기" }),
    ).toHaveAttribute("href", `#${screen.getByLabelText("파싱 결과").id}`);

    fireEvent.change(screen.getByLabelText("전략 이름"), { target: { value: "내 전략" } });
    expect(within(nextStep).queryByRole("link", { name: "전략 이름 적기" })).toBeNull();
    expect(primaryActions()).toEqual(["「전략으로 저장」으로 가기"]);

    fireEvent.change(screen.getByTestId("pine-editor"), { target: { value: "직접 고침" } });
    expect(screen.queryByTestId("generate-next-step")).toBeNull();
  });
});
