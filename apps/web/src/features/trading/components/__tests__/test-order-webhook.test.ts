// 테스트 주문 webhook 발송 — payload 조립 · HMAC 서명 · 실패 응답 정규화.

import { createHmac } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import type { TestOrderFormValues } from "../test-order-schema";
import { buildTestOrderPayload, computeHmacSha256Hex, sendTestOrder } from "../test-order-webhook";

const SECRET = "test_secret_abc";

function makeValues(overrides: Partial<TestOrderFormValues> = {}): TestOrderFormValues {
  return {
    strategy_id: "11111111-1111-4111-a111-111111111111",
    exchange_account_id: "550e8400-e29b-41d4-a716-446655440000",
    symbol: "BTCUSDT",
    side: "buy",
    sizing_mode: "quantity",
    quantity: "0.001",
    risk_percent: "",
    take_profit: "",
    stop_loss: "",
    reduce_only: false,
    realized_pnl: "",
    ...overrides,
  };
}

const ALL_OPTIONS: Partial<TestOrderFormValues> = {
  sizing_mode: "risk_percent",
  risk_percent: "1.5",
  take_profit: "55000",
  stop_loss: "48000",
  reduce_only: true,
  realized_pnl: "-12.5",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("buildTestOrderPayload", () => {
  it("수량 모드면 남아 있는 risk% 값을 싣지 않는다", () => {
    // 실으면 사용자가 끈 상한 검증이 서버에서 다시 걸린다.
    const payload = buildTestOrderPayload(
      makeValues({ sizing_mode: "quantity", risk_percent: "1.5" }),
    );

    expect(payload).not.toHaveProperty("risk_percent");
    expect(payload.quantity).toBe("0.001");
  });

  it("모든 옵션을 채우면 기본 5필드 뒤에 옵션이 정해진 순서로 붙는다", () => {
    // 키 순서가 곧 서명 대상 바이트 순서다.
    expect(Object.keys(buildTestOrderPayload(makeValues(ALL_OPTIONS)))).toEqual([
      "symbol",
      "side",
      "type",
      "quantity",
      "exchange_account_id",
      "risk_percent",
      "take_profit",
      "stop_loss",
      "reduce_only",
      "realized_pnl",
    ]);
  });
});

describe("computeHmacSha256Hex", () => {
  it("백엔드 Python hmac 과 같은 골든 벡터를 낸다", async () => {
    // 다이얼로그 테스트의 골든 벡터는 WebCrypto 를 직접 불러 이 함수를 지나지 않는다.
    const body =
      '{"symbol":"BTCUSDT","side":"buy","type":"market","quantity":"0.001","exchange_account_id":"550e8400-e29b-41d4-a716-446655440000"}';

    await expect(computeHmacSha256Hex(SECRET, body)).resolves.toBe(
      "e4afb16c0e07eaf8ed219a072b59a47ae7619231c03cace98b376795901031e5",
    );
  });
});

describe("sendTestOrder", () => {
  it("URL 의 token 은 실제로 보낸 body 문자열의 HMAC 이다", async () => {
    // 서명 입력과 전송 body 가 한 바이트라도 다르면 서버가 401 로 거부한다.
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendTestOrder(makeValues(ALL_OPTIONS), SECRET);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sentBody = init.body as string;
    expect(JSON.parse(sentBody)).toMatchObject({ symbol: "BTCUSDT", realized_pnl: "-12.5" });
    expect(new URL(url).searchParams.get("token")).toBe(
      createHmac("sha256", SECRET).update(sentBody).digest("hex"),
    );
  });

  it("422 응답의 detail 문자열을 상태 코드와 함께 메시지로 옮긴다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response('{"detail":"settings_unset"}', { status: 422 })),
    );

    await expect(sendTestOrder(makeValues(), SECRET)).resolves.toEqual({
      ok: false,
      message: "요청 실패 (422): settings_unset",
    });
  });

  it("fetch 가 거부되면 throw 하지 않고 네트워크 오류로 돌려준다", async () => {
    // 던지면 폼에 오류가 표시되지 않고 unhandled rejection 이 된다.
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(sendTestOrder(makeValues(), SECRET)).resolves.toEqual({
      ok: false,
      message: "네트워크 오류: Failed to fetch",
    });
  });
});
