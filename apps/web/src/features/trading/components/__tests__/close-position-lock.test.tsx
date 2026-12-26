import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";
import type * as ApiClient from "@/lib/api-client";
import { useClosePositionDialog } from "@/features/live-sessions/components/close-position-dialog";
import type * as LiveSessionHooks from "@/features/live-sessions/hooks";
import type { AccountPositions, LiveSession } from "@/features/live-sessions/schemas";

const apiFetchMock = vi.hoisted(() => vi.fn());
const mockUseAccountPositions = vi.hoisted(() => vi.fn());
const mockUseLiveSessionsPositions = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClient>();
  return { ...actual, apiFetch: apiFetchMock };
});

vi.mock("@/features/live-sessions/hooks", async (importOriginal) => {
  const actual = await importOriginal<typeof LiveSessionHooks>();
  return {
    ...actual,
    useAccountPositions: (...args: unknown[]) => mockUseAccountPositions(...args),
    useLiveSessionsPositions: (...args: unknown[]) => mockUseLiveSessionsPositions(...args),
  };
});

import { AccountPositionsTable } from "../account-positions-table";
import { OpenPositionsTable } from "../open-positions-table";

const ACCOUNT = { id: "b0000000-0000-4000-8000-000000000001", label: "Bybit 데모" };
const SESSION_ID = "a0000000-0000-4000-8000-000000000001";
const SYMBOL = "BTC/USDT";

const session = {
  id: SESSION_ID,
  strategy_id: "a0000000-0000-4000-8000-000000000011",
  is_active: true,
} as unknown as LiveSession;

function position() {
  return {
    side: "long",
    size: "1",
    entry_price: "100",
    mark_price: "100",
    unrealized_pnl: "0",
    take_profit_prices: [],
    stop_loss_prices: [],
    has_trailing_stop: false,
    liquidation_price: null,
    leverage: null,
  };
}

function renderTables(accountSessionId: string, accountSymbol: string) {
  mockUseLiveSessionsPositions.mockReturnValue({
    rows: [
      {
        sessionId: SESSION_ID,
        sessionLabel: "전략 A",
        symbol: SYMBOL,
        verdict: "match",
        position: position(),
      },
    ],
    unsupported: [],
    divergences: [],
    latestFetchedAt: null,
    isLoading: false,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as never);
  mockUseAccountPositions.mockReturnValue([
    {
      data: {
        account_id: ACCOUNT.id,
        supported: true,
        reason: null,
        fetched_at: null,
        settle_coin: "USDT",
        truncated: false,
        rows: [
          {
            symbol: accountSymbol,
            position: position(),
            closable_session_id: accountSessionId,
            close_blocked_reason: null,
          },
        ],
      } as AccountPositions,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    },
  ] as never);

  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <OpenPositionsTable sessions={[session]} demoSessionIds={new Set([SESSION_ID])} />
      <AccountPositionsTable accounts={[ACCOUNT]} />
    </QueryClientProvider>,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function submitSessionClose() {
  const table = screen.getByRole("table", { name: "세션별 열린 포지션 대조" });
  fireEvent.click(within(table).getByRole("button", { name: "청산" }));
  fireEvent.click(screen.getByRole("button", { name: "청산 실행" }));
}

beforeEach(() => {
  apiFetchMock.mockReset();
  mockUseAccountPositions.mockReset();
  mockUseLiveSessionsPositions.mockReset();
});

describe("close position shared lock", () => {
  it("D1: 세션 표 청산 중 같은 포지션의 계정 표 버튼도 비활성화한다", async () => {
    const request = deferred<{ order_id: string; state: string; detail: null }>();
    apiFetchMock.mockReturnValueOnce(request.promise);
    renderTables(SESSION_ID, SYMBOL);
    const sessionTable = screen.getByRole("table", { name: "세션별 열린 포지션 대조" });
    const accountTable = screen.getByRole("table", { name: "계정별 잔여 포지션" });

    submitSessionClose();

    await waitFor(() =>
      expect(
        within(sessionTable).getByRole("button", { name: "청산 중...", hidden: true }),
      ).toBeDisabled(),
    );
    expect(
      within(accountTable).getByRole("button", { name: "청산 중...", hidden: true }),
    ).toBeDisabled();

    request.resolve({ order_id: "order-1", state: "submitted", detail: null });
    await waitFor(() =>
      expect(within(accountTable).getByRole("button", { name: "청산" })).toBeEnabled(),
    );
  });

  it("D2: 다른 포지션의 계정 표 버튼은 비활성화하지 않는다", async () => {
    const request = deferred<{ order_id: string; state: string; detail: null }>();
    apiFetchMock.mockReturnValueOnce(request.promise);
    renderTables("a0000000-0000-4000-8000-000000000009", "ETH/USDT");
    const sessionTable = screen.getByRole("table", { name: "세션별 열린 포지션 대조" });
    const accountTable = screen.getByRole("table", { name: "계정별 잔여 포지션" });

    submitSessionClose();

    await waitFor(() =>
      expect(
        within(sessionTable).getByRole("button", { name: "청산 중...", hidden: true }),
      ).toBeDisabled(),
    );
    expect(within(accountTable).getByRole("button", { name: "청산", hidden: true })).toBeEnabled();

    request.resolve({ order_id: "order-1", state: "submitted", detail: null });
  });
});

// ★`disabled={isPending}` 는 다음 렌더에야 켜진다. 그 사이의 클릭을 재려면 두 클릭이 **같은
//   렌더의 핸들러**를 눌러야 하므로 한 `act` 안에 넣는다. 단언은 버튼이 아니라 청산 API 호출 수다.
describe("close position double submit", () => {
  const ACCEPTED = { order_id: "order-1", state: "submitted", detail: null };
  const TABLES = ["세션별 열린 포지션 대조", "계정별 잔여 포지션"] as const;

  function openDialog(tableName: string) {
    const table = screen.getByRole("table", { name: tableName });
    fireEvent.click(within(table).getByRole("button", { name: "청산" }));
    return screen.getByRole("button", { name: "청산 실행" });
  }

  /** 토큰 조회 뒤에야 나가는 POST 까지 전부 흘려보낸다. */
  async function flush() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it.each(TABLES.flatMap((tableName) => [2, 3].map((clicks) => ({ tableName, clicks }))))(
    "D3: $tableName 에서 「청산 실행」을 같은 틱에 $clicks번 눌러도 요청은 1건이다",
    async ({ tableName, clicks }) => {
      const request = deferred<typeof ACCEPTED>();
      apiFetchMock.mockReturnValue(request.promise);
      renderTables(SESSION_ID, SYMBOL);
      const submit = openDialog(tableName);

      act(() => {
        for (let i = 0; i < clicks; i += 1) submit.click();
      });
      await flush();

      expect(apiFetchMock).toHaveBeenCalledTimes(1);

      request.resolve(ACCEPTED);
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: "청산 실행" })).not.toBeInTheDocument(),
      );
      expect(apiFetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("D4: 막힌 제출이 진행 중인 요청의 잠금을 풀지 않는다", async () => {
    const request = deferred<typeof ACCEPTED>();
    apiFetchMock.mockReturnValue(request.promise);
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const { result } = renderHook(() => useClosePositionDialog(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });
    act(() => result.current.request({ sessionId: SESSION_ID, symbol: SYMBOL }));
    // 버튼의 `disabled` 를 거치지 않고 핸들러를 직접 부른다.
    act(() => {
      result.current.dialogProps.onSubmit();
      result.current.dialogProps.onSubmit();
    });
    await flush();
    act(() => result.current.dialogProps.onSubmit());
    await flush();

    expect(apiFetchMock).toHaveBeenCalledTimes(1);

    request.resolve(ACCEPTED);
    await waitFor(() => expect(result.current.target).toBeNull());
  });

  it("D5: 409 잔량으로 실패한 뒤 다시 실행하면 요청이 나간다", async () => {
    apiFetchMock.mockRejectedValueOnce(
      new ApiError(409, "resting_conditional_entries", "API 409 /x", {
        detail: {
          code: "resting_conditional_entries",
          count: 1,
          detail: "포지션은 없지만 미체결 진입 주문 1건이 남아 있습니다.",
          orders: [
            {
              order_id: "1a2b3c4d",
              side: "buy",
              qty: "0.029",
              trigger_price: "64000",
              order_link_id: "link-1",
            },
          ],
        },
      }),
    );
    apiFetchMock.mockResolvedValueOnce(ACCEPTED);
    renderTables(SESSION_ID, SYMBOL);
    fireEvent.click(openDialog("계정별 잔여 포지션"));
    await screen.findByTestId("close-outcome-blocked");
    await waitFor(() => expect(screen.getByRole("button", { name: "청산 실행" })).toBeEnabled());
    expect(apiFetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "청산 실행" }));

    await waitFor(() => expect(apiFetchMock).toHaveBeenCalledTimes(2));
  });

  it("D6: 조용히 닫힌 뒤 다시 열어 제출하면 요청이 나간다", async () => {
    apiFetchMock.mockResolvedValue(ACCEPTED);
    renderTables(SESSION_ID, SYMBOL);
    fireEvent.click(openDialog("계정별 잔여 포지션"));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "청산 실행" })).not.toBeInTheDocument(),
    );
    expect(apiFetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(openDialog("계정별 잔여 포지션"));

    await waitFor(() => expect(apiFetchMock).toHaveBeenCalledTimes(2));
  });
});
