// 주문 상세 드로어 — 손익 **출처**가 말로 적히는지 본다 ([BL-458], 2026-08-16).
// 종전 드로어는 「손익 확정 시각」의 빈칸 여부로 사용자가 추정/확정을 추론하게 두었다.
// 같은 판정을 목록은 `ORDER_REALIZED_PNL_SOURCE_LABEL` 로 말하고 상세만 침묵한 것이라,
// `realizedPnlSource` 주석이 경고한 「화면끼리 각자 계산」의 세 번째 판이었다.
//
// ★음성 대조를 함께 둔다 — 손익을 안 보여주는 주문에는 출처도 **적지 않아야** 한다.
// 그 케이스가 없으면 「전부 「추정」이라고 적는다」는 구현이 초록으로 통과한다.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { OrderDetailDrawer } from "@/features/trading/components/orders/order-detail-drawer";
import { ORDER_CSV_EXTRA_HEADER, ORDER_REALIZED_PNL_SOURCE_LABEL } from "@/features/trading/labels";
import { EMPTY_CELL } from "@/lib/labels";
import type { Order } from "@/features/trading/schemas";

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    strategy_id: "00000000-0000-4000-8000-000000000111",
    exchange_account_id: "00000000-0000-4000-8000-000000000222",
    symbol: "BTC/USDT",
    side: "buy",
    type: "market",
    price: null,
    state: "filled",
    quantity: "0.021",
    idempotency_key: "order-0001",
    filled_price: "62880.00",
    exchange_order_id: "78409188",
    error_message: null,
    submitted_at: "2026-04-14T20:00:01Z",
    filled_at: "2026-04-14T20:00:04Z",
    created_at: "2026-04-14T20:00:04Z",
    leverage: 5,
    margin_mode: "isolated",
    reduce_only: false,
    trigger_price: null,
    trigger_by: null,
    take_profit: null,
    stop_loss: null,
    trigger_direction: null,
    oco_group_id: null,
    trailing_stop: null,
    filled_quantity: null,
    realized_pnl: null,
    realized_pnl_synced_at: null,
    ...overrides,
  };
}

/** 「손익 출처」 행의 값 셀 텍스트. 라벨 옆 값만 집는다. */
function sourceCellText(): string | null {
  const label = screen.getByText(ORDER_CSV_EXTRA_HEADER.realizedPnlSource);
  return (
    label.parentElement?.textContent?.replace(ORDER_CSV_EXTRA_HEADER.realizedPnlSource, "") ?? null
  );
}

describe("OrderDetailDrawer — 실현 손익 출처", () => {
  afterEach(cleanup);

  it("거래소 확정 손익이면 출처를 「거래소 확정」으로 적는다", () => {
    render(
      <OrderDetailDrawer
        order={makeOrder({
          realized_pnl: "12.34",
          realized_pnl_synced_at: "2026-04-14T20:00:05Z",
        })}
        open
        onOpenChange={() => {}}
      />,
    );
    expect(sourceCellText()).toContain(ORDER_REALIZED_PNL_SOURCE_LABEL.confirmed);
  });

  it("아직 스윕이 안 온 손익이면 출처를 「추정」으로 적는다", () => {
    render(
      <OrderDetailDrawer
        order={makeOrder({ realized_pnl: "12.34", realized_pnl_synced_at: null })}
        open
        onOpenChange={() => {}}
      />,
    );
    expect(sourceCellText()).toContain(ORDER_REALIZED_PNL_SOURCE_LABEL.estimated);
  });

  it("★손익을 안 보여주는 주문에는 출처도 적지 않는다 (없는 숫자에 등급을 매기지 않는다)", () => {
    // rejected 는 `displayRealizedPnl` 이 null 을 내는 경로다 — 남아 있는 pine_v2 추정치가
    // 확정 손실처럼 보이는 것을 막으려 목록이 이미 그렇게 정해 뒀다.
    render(
      <OrderDetailDrawer
        order={makeOrder({
          state: "rejected",
          realized_pnl: "-5.00",
          realized_pnl_synced_at: null,
        })}
        open
        onOpenChange={() => {}}
      />,
    );
    // ★`toContain(EMPTY_CELL)` + `not.toContain("추정")` 로는 부족하다 (codex P3, 2026-08-16) —
    //   값이 `— 거래소 확정` 인 구현이 **둘 다 통과**한다. 정확히 EMPTY_CELL 이어야 한다.
    expect(sourceCellText()?.trim()).toBe(EMPTY_CELL);
  });
});

// BL-824 — BE 는 cancelled/rejected 의 **종결 시각**을 `filled_at` 에 쓴다(실측 cancelled 431/431 ·
// rejected 88/88, 부분 체결 0). 드로어가 그 값을 「체결 시각」이라 적으면 체결되지 않은 주문이
// 체결된 것처럼 보인다. 라벨은 상태를 따라간다 — 정본 수리(BE 기록 의미론)는 [BL-826].
describe("OrderDetailDrawer — filled_at 시각 라벨 (BL-824)", () => {
  afterEach(cleanup);

  function renderState(state: Order["state"]) {
    render(<OrderDetailDrawer order={makeOrder({ state })} open onOpenChange={() => {}} />);
  }

  it("cancelled 주문은 「취소 시각」으로 적고 「체결 시각」을 쓰지 않는다", () => {
    renderState("cancelled");
    expect(screen.getByText("취소 시각")).toBeTruthy();
    expect(screen.queryByText("체결 시각")).toBeNull();
  });

  it("rejected 주문은 「실패 시각」으로 적는다 (기존 분기 회귀 방지)", () => {
    renderState("rejected");
    expect(screen.getByText("실패 시각")).toBeTruthy();
    expect(screen.queryByText("체결 시각")).toBeNull();
  });

  it("filled 주문은 「체결 시각」 그대로다 — 음성 대조", () => {
    renderState("filled");
    expect(screen.getByText("체결 시각")).toBeTruthy();
    expect(screen.queryByText("취소 시각")).toBeNull();
    expect(screen.queryByText("실패 시각")).toBeNull();
  });
});

// 모달이 열린 동안 그 밖의 토스트는 보조 기술에 닿지 않을 수 있어, 결과를 그 자리의 role=status 로 알린다.
describe("OrderDetailDrawer — ID 복사 결과", () => {
  const writeText = vi.fn();

  function stubClipboard(value: { writeText: typeof writeText } | undefined) {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    writeText.mockReset().mockResolvedValue(undefined);
    stubClipboard({ writeText });
    render(<OrderDetailDrawer order={makeOrder()} open onOpenChange={() => {}} />);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "clipboard");
  });

  const copyButton = (name: string) => screen.getByRole("button", { name });
  const statusOf = (name: string) => within(copyButton(name).parentElement!).getByRole("status");

  async function advance(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  async function copy(name: string) {
    fireEvent.click(copyButton(name));
    await advance(0);
  }

  it("누른 ID 옆에서만 「복사됨」을 알리고 2초 뒤 비운다", async () => {
    const status = statusOf("주문 ID 복사");
    expect(status).toBeEmptyDOMElement();

    await copy("주문 ID 복사");
    expect(writeText).toHaveBeenCalledWith(makeOrder().id);
    expect(status).toHaveTextContent("복사됨");
    expect(statusOf("전략 ID 복사")).toBeEmptyDOMElement();

    await advance(2000);
    expect(status).toBeEmptyDOMElement();
  });

  it("복사가 거부되면 「복사 실패」를 알린다", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    await copy("주문 ID 복사");
    expect(statusOf("주문 ID 복사")).toHaveTextContent("복사 실패");
  });

  it("clipboard 를 쓸 수 없어도 「복사 실패」를 알린다", async () => {
    stubClipboard(undefined);
    await copy("주문 ID 복사");
    expect(statusOf("주문 ID 복사")).toHaveTextContent("복사 실패");
  });

  it("1.5초 뒤 다시 누르면 앞선 타이머가 새 결과를 일찍 지우지 않는다", async () => {
    await copy("주문 ID 복사");
    await advance(1500);
    await copy("주문 ID 복사");
    await advance(1000);
    expect(statusOf("주문 ID 복사")).toHaveTextContent("복사됨");

    await advance(1000);
    expect(statusOf("주문 ID 복사")).toBeEmptyDOMElement();
  });
});
