import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import { BacktestForm } from "@/features/backtest/components/forms/backtest-form";

const STRATEGY_ITEMS = [
  { id: "abc", name: "Test strategy", parse_status: "ok" },
  { id: "xyz", name: "Other", parse_status: "ok" },
];
let strategies = { data: { items: STRATEGY_ITEMS } };

let mockSearchParams = new URLSearchParams();
let strategyDetail: {
  id: string;
  settings: { leverage: number; position_size_pct: number };
  trading_sessions: string[];
  pine_source?: string;
} | null = null;
const routerPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => mockSearchParams,
}));

const mockUseStrategyBrief = vi.hoisted(() => vi.fn());

vi.mock("@/features/strategy/hooks", () => ({
  // [ADR-040] 백테스트 폼이 브리핑 카드를 품는다. 이 파일은 **폼**을 재는 곳이라
  // 브리핑 본문은 대상이 아니다 — 로딩으로 고정한다.
  // ★spy 인 이유는 아래 「접혀 있으면 안 부른다」 테스트가 호출 여부를 재기 때문이다.
  useStrategyBrief: (...args: unknown[]) => {
    mockUseStrategyBrief(...args);
    return { isPending: true, isError: false, data: undefined };
  },
  useStrategies: () => strategies,
  // 기본은 null로 manual을 유지하고 늦은 설정 응답 회귀에서만 프리필 데이터를 전달한다.
  useStrategy: () => ({ data: strategyDetail, isLoading: false, isError: false }),
}));

// `useCreateBacktest` 는 호출 직전에 전달된 onSuccess/onError 콜백을 캡처해
// 테스트가 mutation 결과(성공/실패) 시점을 임의로 트리거할 수 있도록 한다.
// 표준 RHF + React Query 패턴 + Sprint 13 Phase C 422 처리 검증을 위해 필요.
type CapturedOpts = {
  onSuccess?: (data: { backtest_id: string }) => void;
  onError?: (err: Error) => void;
};
const capturedOpts: { current: CapturedOpts } = { current: {} };
const mutate = vi.fn();

vi.mock("@/features/backtest/hooks", () => ({
  useCreateBacktest: (opts: CapturedOpts = {}) => {
    capturedOpts.current = opts;
    return { mutate, isPending: false };
  },
}));

// AI 변환은 네트워크를 타므로 결과만 돌려주는 버튼으로 바꾼다. `pine_source` 가 있는 전략에서만 렌더된다.
vi.mock("@/features/backtest/components/convert-with-ai-button", () => ({
  ConvertWithAIButton: (props: { onConverted: (result: unknown) => void }) => (
    <button
      type="button"
      onClick={() => props.onConverted({ converted_code: 'strategy("Converted")', warnings: [] })}
    >
      AI로 변환하기
    </button>
  ),
}));

// toast 는 module-level singleton 이라 모듈 자체를 mock 해 호출 여부만 검증한다.
const toastError = vi.fn();
const toastSuccess = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    error: (...args: unknown[]) => toastError(...args),
    success: (...args: unknown[]) => toastSuccess(...args),
  },
}));

beforeEach(() => {
  strategies = { data: { items: STRATEGY_ITEMS } };
  strategyDetail = null;
  mockSearchParams = new URLSearchParams();
  routerPush.mockReset();
  mutate.mockReset();
  toastError.mockReset();
  toastSuccess.mockReset();
  capturedOpts.current = {};
});

afterEach(() => {
  cleanup();
});

describe("BacktestForm — searchParams strategy_id 프리필", () => {
  it("늦게 도착한 전략 설정은 편집 중인 날짜 필드를 초기값으로 되돌리지 않는다", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    const view = render(<BacktestForm />);
    const start = screen.getByLabelText("시작일 (UTC)") as HTMLInputElement;
    // 브라우저의 날짜 편집이 DOM에 반영되고 change가 커밋되기 전 설정 응답이 도착한다.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
      start,
      "2026-04-01",
    );
    strategyDetail = {
      id: "abc",
      settings: { leverage: 1, position_size_pct: 17 },
      trading_sessions: ["asia"],
    };
    await act(async () => view.rerender(<BacktestForm />));
    expect(start).toHaveValue("2026-04-01");
    await act(async () => {
      fireEvent.change(start, { target: { value: "2026-04-01" } });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), { target: { value: "2026-06-30" } });
      fireEvent.click(screen.getByTestId("backtest-submit"));
    });
    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        period_start: "2026-04-01T00:00:00.000Z",
        period_end: "2026-06-30T00:00:00.000Z",
        position_size_pct: 17,
        trading_sessions: ["asia"],
      }),
    );
  });

  it("searchParams strategy_id=abc 일 때 숨김 input value 가 'abc'", () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    const { container } = render(<BacktestForm />);

    const hidden = container.querySelector<HTMLInputElement>(
      'input[type="hidden"][name="strategy_id"]',
    );
    expect(hidden).not.toBeNull();
    expect(hidden?.value).toBe("abc");
  });

  it("searchParams 없을 때 초기값은 빈 문자열 (placeholder 노출)", () => {
    mockSearchParams = new URLSearchParams();
    const { container } = render(<BacktestForm />);

    const hidden = container.querySelector<HTMLInputElement>(
      'input[type="hidden"][name="strategy_id"]',
    );
    expect(hidden?.value).toBe("");
    expect(screen.getByText(/전략을 선택하세요/)).toBeInTheDocument();
  });
});

describe("BacktestForm — Sprint 13 Phase C inline error UX", () => {
  it("mode:onChange — period_start 입력 후 변경되면 period_end 누락 인라인 에러가 첫 제출 전에도 노출된다", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    // period_end 를 먼저 건드려 dirty/touched 상태로 만든 뒤 비워서 required 트리거.
    const endInput = screen.getByLabelText("종료일 (UTC)") as HTMLInputElement;
    await act(async () => {
      fireEvent.change(endInput, { target: { value: "2026-01-10" } });
      fireEvent.change(endInput, { target: { value: "" } });
    });

    // mode:"onChange" → 첫 submit 없이도 inline 메시지가 떠야 한다.
    expect(await screen.findByText("종료일을 입력하세요")).toBeInTheDocument();
  });

  it("422 백엔드 응답 → setError root.serverError → form-level inline 에러 메시지 노출", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    // 필수 입력값을 채워 RHF resolver 통과 후 mutate 가 호출되도록 한다.
    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), {
        target: { value: "BTC/USDT" },
      });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), {
        target: { value: "2026-01-31" },
      });
      fireEvent.change(screen.getByLabelText("초기 자본"), {
        target: { value: "10000" },
      });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    // RHF validate → handleSubmit → onSubmit → mutate.
    // 비동기 validate 가 끝난 뒤 capturedOpts.current.onError 가 세팅된다.
    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    // 백엔드가 ApiError(status=422, message="date out of range") 로 reject 했다고 가정.
    const err = Object.assign(new Error("date out of range"), { status: 422 });

    expect(capturedOpts.current.onError).toBeDefined();
    act(() => {
      capturedOpts.current.onError?.(err);
    });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("date out of range");
    // 422 는 toast 가 아닌 inline 에러로만 처리되어야 한다.
    expect(toastError).not.toHaveBeenCalled();
  });

  // Sprint 21 BL-095 — backend 422 의 unsupported_builtins (구조화 list) 가 있을 때
  // form-level error 가 아닌 친절 inline 카드 + edit link 노출.
  // codex G.0 P1 #5: FE 가 string split 하지 않고 list 직접 접근.
  it("422 + unsupported_builtins list → unsupported card + friendly hints + edit link", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), {
        target: { value: "BTC/USDT" },
      });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), {
        target: { value: "2026-01-31" },
      });
      fireEvent.change(screen.getByLabelText("초기 자본"), {
        target: { value: "10000" },
      });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    // backend Phase A.0: ApiError.detail = readErrorBody 결과 =
    // { detail: { code, detail, unsupported_builtins: [...] } }
    const err = Object.assign(new Error("Strategy contains unsupported Pine built-ins"), {
      status: 422,
      detail: {
        detail: {
          code: "strategy_not_runnable",
          detail: "Strategy contains unsupported Pine built-ins: heikinashi, security, max",
          unsupported_builtins: ["heikinashi", "security", "max"],
        },
      },
    });

    expect(capturedOpts.current.onError).toBeDefined();
    act(() => {
      capturedOpts.current.onError?.(err);
    });

    const card = await screen.findByTestId("backtest-form-unsupported-card");
    expect(card).toBeInTheDocument();
    // 친절 hint 메시지 — heikinashi 는 corruption category 의 명확한 메시지
    expect(card).toHaveTextContent(/heikinashi/);
    expect(card).toHaveTextContent(/헤이켄아시 변환/);
    expect(card).toHaveTextContent(/security/);
    expect(card).toHaveTextContent(/max/);
    // Sprint 21 G.2 P2 — max/min/abs 권장 hint 제거 (alias ordering fix 후 부정확).
    // generic fallback 메시지에서 builtin 이름 자체만 노출.
    expect(card).toHaveTextContent(/미지원 빌트인/);
    // strategy 편집 링크 — 선택된 strategy_id 'abc' 의 edit?tab=parse
    const editLink = screen.getByTestId("backtest-form-edit-strategy-link");
    expect(editLink.getAttribute("href")).toBe("/strategies/abc/edit?tab=parse");
    // 422 는 toast 가 아닌 inline 카드로만 처리.
    expect(toastError).not.toHaveBeenCalled();
    // Sprint 13 의 root.serverError fallback 미사용 (구조화 list 우선).
    expect(screen.queryByTestId("backtest-form-server-error")).not.toBeInTheDocument();
  });

  it("422 + empty unsupported_builtins → fallback root.serverError (no card)", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), {
        target: { value: "BTC/USDT" },
      });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), {
        target: { value: "2026-01-31" },
      });
      fireEvent.change(screen.getByLabelText("초기 자본"), {
        target: { value: "10000" },
      });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    const err = Object.assign(new Error("date out of range"), {
      status: 422,
      detail: {
        detail: {
          code: "validation_error",
          detail: "date out of range",
          unsupported_builtins: [],
        },
      },
    });

    act(() => {
      capturedOpts.current.onError?.(err);
    });

    // 빈 list — fallback root.serverError 카드 미노출
    expect(screen.queryByTestId("backtest-form-unsupported-card")).not.toBeInTheDocument();
    const serverErr = await screen.findByTestId("backtest-form-server-error");
    expect(serverErr).toHaveTextContent("date out of range");
  });

  it("422 + unsupported_builtins missing → fallback root.serverError", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), {
        target: { value: "BTC/USDT" },
      });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), {
        target: { value: "2026-01-31" },
      });
      fireEvent.change(screen.getByLabelText("초기 자본"), {
        target: { value: "10000" },
      });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    // detail 자체가 없는 경우 (legacy backend 또는 다른 422 source)
    const err = Object.assign(new Error("legacy 422"), { status: 422 });

    act(() => {
      capturedOpts.current.onError?.(err);
    });

    expect(screen.queryByTestId("backtest-form-unsupported-card")).not.toBeInTheDocument();
    const serverErr = await screen.findByTestId("backtest-form-server-error");
    expect(serverErr).toHaveTextContent("legacy 422");
  });

  it("non-422 (500) → toast.error (no card, no inline)", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), {
        target: { value: "BTC/USDT" },
      });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), {
        target: { value: "2026-01-31" },
      });
      fireEvent.change(screen.getByLabelText("초기 자본"), {
        target: { value: "10000" },
      });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    const err = Object.assign(new Error("API 500 /backtests"), {
      status: 500,
      detail: { detail: "Internal server error. 잠시 후 다시 시도해 주세요." },
    });

    act(() => {
      capturedOpts.current.onError?.(err);
    });

    // Sprint 32 E (BL-163): 500+ 표준 toast — backend `{detail: <msg>}` 포맷에서
    // 사용자 친화 메시지 + ADR-003 supported list 안내 포함.
    expect(toastError).toHaveBeenCalledTimes(1);
    const firstCall = toastError.mock.calls[0];
    const callArg = (firstCall ? firstCall[0] : "") as string;
    expect(callArg).toContain("백테스트 실행 중 오류 발생");
    expect(callArg).toContain("Internal server error");
    expect(callArg).toContain("지원 함수 목록 참조");
    expect(screen.queryByTestId("backtest-form-unsupported-card")).not.toBeInTheDocument();
    expect(screen.queryByTestId("backtest-form-server-error")).not.toBeInTheDocument();
  });

  // Sprint 32 E (BL-163) — 422 응답에 friendly_message 가 함께 오면 카드 헤더 노출.
  it("422 + friendly_message → 카드 헤더에 friendly_message + supported list 링크", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), {
        target: { value: "BTC/USDT" },
      });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), {
        target: { value: "2026-01-31" },
      });
      fireEvent.change(screen.getByLabelText("초기 자본"), {
        target: { value: "10000" },
      });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    const err = Object.assign(new Error("Strategy contains unsupported Pine built-ins"), {
      status: 422,
      detail: {
        detail: {
          code: "strategy_not_runnable",
          detail: "Strategy contains unsupported Pine built-ins: array.new_float",
          unsupported_builtins: ["array.new_float"],
          friendly_message:
            "이 strategy 는 미지원 Pine 빌트인을 포함합니다. array.new_float — Pine v6 collection types 미지원 (paradigm mismatch). ADR-003 supported list 참조.",
        },
      },
    });

    act(() => {
      capturedOpts.current.onError?.(err);
    });

    const card = await screen.findByTestId("backtest-form-unsupported-card");
    expect(card).toBeInTheDocument();
    const fmEl = await screen.findByTestId("backtest-form-friendly-message");
    expect(fmEl).toHaveTextContent("array.new_float");
    expect(fmEl).toHaveTextContent("Pine v6");
    // edit link — ADR-003 안내 텍스트 포함
    const editLink = screen.getByTestId("backtest-form-edit-strategy-link");
    expect(editLink).toHaveTextContent(/지원 함수 목록 참조/);
  });

  it("422 + degraded_calls → 동의 체크 후 allow_degraded_pine=true로 재제출", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), {
        target: { value: "BTC/USDT" },
      });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), {
        target: { value: "2026-01-31" },
      });
      fireEvent.change(screen.getByLabelText("초기 자본"), {
        target: { value: "10000" },
      });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });
    expect(mutate.mock.calls[0]?.[0]).not.toHaveProperty("allow_degraded_pine");

    const err = Object.assign(new Error("Strategy uses degraded functions"), {
      status: 422,
      detail: {
        detail: {
          code: "strategy_degraded",
          detail: "Strategy uses degraded Pine functions: heikinashi",
          degraded_calls: ["heikinashi"],
          friendly_message:
            "이 strategy 는 미지원 Pine 빌트인을 포함합니다. heikinashi — Trust Layer 위반 (결과 부정확 risk). ADR-003 supported list 참조.",
        },
      },
    });

    act(() => {
      capturedOpts.current.onError?.(err);
    });

    const card = await screen.findByTestId("backtest-form-degraded-card");
    expect(card).toHaveTextContent(/heikinashi/);
    expect(card).toHaveTextContent(/TradingView와 다를 수 있습니다/);
    const fmEl = await screen.findByTestId("backtest-form-friendly-message");
    expect(fmEl).toHaveTextContent("Trust Layer");

    const consent = screen.getByTestId("backtest-form-degraded-consent") as HTMLInputElement;
    expect(consent.checked).toBe(false);
    await act(async () => {
      fireEvent.click(consent);
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(2);
    });
    expect(mutate.mock.calls[1]?.[0]).toMatchObject({ allow_degraded_pine: true });
  });

  // ★동의는 **그 전략에만** 유효하다 (2026-08-15 적대 리뷰 P2). 종전에는 전략과 무관한
  //   boolean 이라 전략 A 에서 동의한 뒤 B 로 바꿔 제출하면 B 요청에도 `true` 가 실렸다 —
  //   동의 문구는 「이 전략을 실행합니다」라고 말하는데.
  it("전략을 바꾸면 degraded 동의가 따라가지 않는다", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), { target: { value: "BTC/USDT" } });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), { target: { value: "2026-01-01" } });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), { target: { value: "2026-01-31" } });
      fireEvent.change(screen.getByLabelText("초기 자본"), { target: { value: "10000" } });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });
    await vi.waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));

    const err = Object.assign(new Error("degraded"), {
      status: 422,
      detail: {
        detail: {
          code: "strategy_degraded",
          detail: "Strategy uses degraded Pine functions: heikinashi",
          degraded_calls: ["heikinashi"],
        },
      },
    });
    act(() => {
      capturedOpts.current.onError?.(err);
    });

    const consent = await screen.findByTestId("backtest-form-degraded-consent");
    await act(async () => {
      fireEvent.click(consent);
    });

    // 다른 전략으로 바꾼다 — 동의는 A 에 대한 것이었다.
    await act(async () => {
      fireEvent.change(screen.getByLabelText("전략"), { target: { value: "xyz" } });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });
    await vi.waitFor(() => expect(mutate).toHaveBeenCalledTimes(2));

    expect(mutate.mock.calls[1]?.[0]).not.toHaveProperty("allow_degraded_pine");
  });

  it("happy path — onSuccess → router.push(/backtests/{id})", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(screen.getByLabelText("심볼"), {
        target: { value: "BTC/USDT" },
      });
      fireEvent.change(screen.getByLabelText("시작일 (UTC)"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("종료일 (UTC)"), {
        target: { value: "2026-01-31" },
      });
      fireEvent.change(screen.getByLabelText("초기 자본"), {
        target: { value: "10000" },
      });
      fireEvent.submit(screen.getByLabelText("backtest-form"));
    });

    await vi.waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });

    expect(capturedOpts.current.onSuccess).toBeDefined();
    act(() => {
      capturedOpts.current.onSuccess?.({ backtest_id: "bt-42" });
    });

    expect(routerPush).toHaveBeenCalledWith("/backtests/bt-42");
    expect(toastSuccess).toHaveBeenCalledWith("백테스트 요청됨");
  });
});

// ---------------------------------------------------------------------------
// BL-698 — 제출이 실제로 mutate 에 도달하는가.
//
// ★위 묶음이 전부 `fireEvent.submit(form)` 인 것이 이 결함을 8일간 가렸다. submit 이벤트를
//   직접 디스패치하면 브라우저의 native constraint validation 을 **통째로 우회**한다.
//   실제 사용자는 요약 패널의 실행 버튼을 누르고, 그 경로에서는 폼이 constraint-invalid 이면
//   submit 이벤트가 **발화조차 하지 않는다** — handleSubmit 도, onSubmit 도, mutate 도 안 돈다.
//   그래서 증상이 「422 가 아니라 요청이 아예 안 나감」이었다.
//   회귀 커밋 753f4bf6(BL-603): fees 0.0005→0.00055 로 좁히면서 step="0.0001" 격자를 벗어났다.
// ---------------------------------------------------------------------------
describe("BacktestForm — 제출이 mutate 에 도달한다 (BL-698)", () => {
  it("요약 패널 실행 버튼 클릭이 create.mutate 를 호출한다", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    await act(async () => {
      fireEvent.click(screen.getByTestId("backtest-submit"));
    });

    // ★`vi.waitFor` 를 쓰지 않는다. RHF handleSubmit 은 `await act` 안에서 마이크로태스크까지
    //   전부 flush 되므로 mutate 호출은 이 시점에 이미 확정이다. waitFor 를 끼우면 폴링 타임아웃이
    //   유일한 실패 표면이 되어 **결함이 아니라 지연으로도 red** 가 된다 — 상시 red 게이트를
    //   없애려는 회차가 새 flake 를 심으면 안 된다.
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it("기본값이 자기 step 격자를 위반하지 않는다 — 위반하면 제출이 조용히 삼켜진다", () => {
    const { container } = render(<BacktestForm />);

    for (const id of ["fees_pct", "slippage_pct", "initial_capital", "leverage"]) {
      const el = container.querySelector<HTMLInputElement>(`#${id}`);
      expect(el, `#${id} 가 렌더돼야 한다`).not.toBeNull();
      expect(el?.validity.stepMismatch, `#${id} stepMismatch`).toBe(false);
    }
  });

  it("step 격자 밖 레버리지(1.005)를 입력해도 제출이 막히지 않는다", async () => {
    // RHF validate 는 1~125 라 1.005 를 통과시킨다. native validation 이 살아 있으면
    // step="0.01" 격자를 벗어났다는 이유로 submit 이벤트가 삼켜져 사용자는 아무 반응도 못 본다.
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    const { container } = render(<BacktestForm />);

    await act(async () => {
      fireEvent.change(container.querySelector<HTMLInputElement>("#leverage")!, {
        target: { value: "1.005" },
      });
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("backtest-submit"));
    });

    expect(mutate).toHaveBeenCalledTimes(1);
  });
});

describe("BacktestForm — [ADR-040] 브리핑 카드는 열어야 마운트된다", () => {
  beforeEach(() => {
    mockUseStrategyBrief.mockClear();
  });

  it("★접혀 있으면 브리핑 쿼리를 부르지 않는다", () => {
    // `<details>` 는 닫혀 있어도 React 가 children 을 **마운트한다**. 그냥 넣어 두면
    // 폼에 들어오는 순간 서버 파스가 돈다(`i3_drfx` 콜드 53초). 지연 마운트가 그것을 막는다.
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    expect(screen.getByTestId("backtest-brief")).toBeTruthy();
    expect(mockUseStrategyBrief).not.toHaveBeenCalled();
  });

  it("열면 부른다 (양성 대조)", () => {
    // 위 단언은 이 대조가 없으면 판별력이 0이다 — 카드를 통째로 지워도 초록이 된다.
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);

    const details = screen.getByTestId("backtest-brief") as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event("toggle", { bubbles: false }));

    expect(mockUseStrategyBrief).toHaveBeenCalled();
  });
});

describe("BacktestForm — 필드 오류가 입력의 설명으로 연결된다", () => {
  // 실제로 오류가 날 수 있는 필드만 적는다. 옵션이 고정된 select 와 규칙이 없는 필드는 대상이 아니다.
  it.each([
    ["시작일 (UTC)", "", "시작일을 입력하세요"],
    ["종료일 (UTC)", "2000-01-01", "종료일은 시작일 이후여야 합니다"],
    ["초기 자본", "", "초기 자본을 입력하세요"],
    ["테이커 수수료", "0.5", "0 ~ 0.01 (1%) 범위여야 합니다"],
    ["슬리피지", "0.5", "0 ~ 0.01 (1%) 범위여야 합니다"],
    ["레버리지 (배)", "200", "1 ~ 125 범위여야 합니다"],
    ["값", "", "주문 크기 값을 입력하세요"],
  ])("%s", async (label, invalidValue, message) => {
    render(<BacktestForm />);
    const input = screen.getByLabelText<HTMLInputElement>(label);
    const validValue = input.value;
    expect(input).not.toHaveAttribute("aria-invalid", "true");
    expect(input).not.toHaveAttribute("aria-describedby");

    await act(async () => {
      fireEvent.change(input, { target: { value: invalidValue } });
    });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(message);

    await act(async () => {
      fireEvent.change(input, { target: { value: validValue } });
    });
    expect(input).not.toHaveAttribute("aria-invalid", "true");
    expect(input).not.toHaveAttribute("aria-describedby");
  });

  it("전략", async () => {
    render(<BacktestForm />);
    const select = screen.getByLabelText("전략");
    expect(select).not.toHaveAttribute("aria-describedby");

    await act(async () => {
      fireEvent.click(screen.getByTestId("backtest-submit"));
    });
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAccessibleDescription("전략을 선택하세요");

    await act(async () => {
      fireEvent.change(select, { target: { value: "abc" } });
    });
    expect(select).not.toHaveAttribute("aria-invalid", "true");
    expect(select).not.toHaveAttribute("aria-describedby");
  });
});

describe("BacktestForm — 제출이 막히면 첫 오류 필드로 포커스가 간다", () => {
  const submit = async () => {
    const button = screen.getByTestId("backtest-submit");
    button.focus();
    await act(async () => {
      fireEvent.click(button);
    });
    // RHF 는 자기 포커스 이동을 setTimeout 으로 한 번 더 부른다. 그 뒤에도 유지되는지 본다.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    return button;
  };

  it("전략 미선택 — 숨은 input 이 아니라 전략 select 로 간다", async () => {
    render(<BacktestForm />);
    fireEvent.change(screen.getByLabelText("초기 자본"), { target: { value: "" } });

    await submit();

    expect(screen.getByLabelText("전략")).toHaveFocus();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("전략은 골랐고 다른 필드가 틀리면 그 필드로 간다", async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    render(<BacktestForm />);
    fireEvent.change(screen.getByLabelText("초기 자본"), { target: { value: "" } });
    // RHF 가 뒤이어 그 필드로 옮기므로, 마지막 포커스만 보면 전략 select 를 거쳐 가도 통과한다.
    const onStrategyFocus = vi.fn();
    screen.getByLabelText("전략").addEventListener("focus", onStrategyFocus);

    await submit();

    expect(screen.getByLabelText("초기 자본")).toHaveFocus();
    expect(onStrategyFocus).not.toHaveBeenCalled();
  });

  it("포커스가 간 전략 select 가 라벨까지 고정 상단바에 가리지 않게 scroll-margin 을 준다", () => {
    // 대리 지표다. jsdom 은 레이아웃을 계산하지 않아 실제로 가리는지는 브라우저에서만 잴 수 있다.
    render(<BacktestForm />);
    expect(screen.getByLabelText("전략")).toHaveClass("scroll-mt-[calc(var(--topbar-h)+48px)]");
  });

  it("전략 목록이 비어 select 가 없으면 포커스를 옮기지 않는다", async () => {
    strategies = { data: { items: [] } };
    render(<BacktestForm />);
    expect(screen.queryByLabelText("전략")).not.toBeInTheDocument();

    const button = await submit();

    expect(button).toHaveFocus();
    expect(mutate).not.toHaveBeenCalled();
  });
});

describe("BacktestForm — AI 변환 코드 복사", () => {
  const writeText = vi.fn();

  beforeEach(() => {
    writeText.mockReset();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "clipboard");
  });

  const copyConvertedCode = async () => {
    mockSearchParams = new URLSearchParams("strategy_id=abc");
    strategyDetail = {
      id: "abc",
      settings: { leverage: 1, position_size_pct: 10 },
      trading_sessions: [],
      pine_source: 'indicator("Example")',
    };
    render(<BacktestForm />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("backtest-submit"));
    });
    act(() => {
      capturedOpts.current.onError?.(
        Object.assign(new Error("unsupported"), {
          status: 422,
          detail: {
            detail: { code: "strategy_not_runnable", unsupported_builtins: ["request.security"] },
          },
        }),
      );
    });
    fireEvent.click(screen.getByRole("button", { name: "AI로 변환하기" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "클립보드에 복사" }));
    });
    expect(writeText).toHaveBeenCalledWith('strategy("Converted")');
  };

  it("복사되면 성공을 알린다", async () => {
    writeText.mockResolvedValue(undefined);
    await copyConvertedCode();
    expect(toastSuccess).toHaveBeenCalledWith("클립보드에 복사됨");
    expect(toastError).not.toHaveBeenCalled();
  });

  it("복사가 거부되면 성공 대신 실패를 알린다", async () => {
    writeText.mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    await copyConvertedCode();
    expect(toastError).toHaveBeenCalledWith("클립보드 복사 실패");
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
