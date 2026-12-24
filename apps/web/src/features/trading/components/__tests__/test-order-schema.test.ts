// 테스트 주문 폼 스키마 — Decimal 문자열 판정과 sizing 모드별 검증 메시지.

import { describe, expect, it } from "vitest";

import {
  isPositiveDecimalString,
  isSignedDecimalString,
  TEST_ORDER_FORM_SCHEMA,
} from "../test-order-schema";

const BASE_INPUT = {
  strategy_id: "11111111-1111-4111-a111-111111111111",
  exchange_account_id: "550e8400-e29b-41d4-a716-446655440000",
  symbol: "BTCUSDT",
  side: "buy",
  sizing_mode: "quantity",
};

// 통과한 입력은 빈 배열이 된다.
function issuesOf(input: Record<string, unknown>) {
  const result = TEST_ORDER_FORM_SCHEMA.safeParse(input);
  return (result.error?.issues ?? []).map(({ path, message }) => ({ path, message }));
}

describe("Decimal 문자열 판정", () => {
  it("양수 판정은 지수·천단위 쉼표·음수·0 을 거부하고 소수점 시작과 최소 단위를 받는다", () => {
    // Number("1e5") 는 유효한 수라 정규식만이 이 표기를 막는다.
    expect(isPositiveDecimalString("1e5")).toBe(false);
    expect(isPositiveDecimalString("1,000")).toBe(false);
    expect(isPositiveDecimalString("-1")).toBe(false);
    expect(isPositiveDecimalString("0.000")).toBe(false);
    expect(isPositiveDecimalString(".5")).toBe(true);
    expect(isPositiveDecimalString("0.00000001")).toBe(true);
  });

  it("부호 있는 판정은 0 과 음의 소수를 받고 + 부호·부호만·빈 문자열을 거부한다", () => {
    // 브레이크이븐(0)도 유효한 실현 손익이다.
    expect(isSignedDecimalString("0")).toBe(true);
    expect(isSignedDecimalString("-.5")).toBe(true);
    expect(isSignedDecimalString("+5")).toBe(false);
    expect(isSignedDecimalString("-")).toBe(false);
    // Number("") 는 0 이라 유한수 검사만으로는 통과해 버린다.
    expect(isSignedDecimalString("")).toBe(false);
  });
});

describe("TEST_ORDER_FORM_SCHEMA", () => {
  it("quantity 키가 없으면 Zod 기본 문구가 아니라 한국어 안내를 낸다", () => {
    // RHF 가 unmount 된 필드 값을 지우면 키 자체가 사라진다.
    expect(issuesOf(BASE_INPUT)).toEqual([{ path: ["quantity"], message: "수량을 입력하세요." }]);
  });

  it("risk% 모드에서 상한 100 은 통과하고 100.01 과 0 은 범위 오류다", () => {
    const riskInput = {
      ...BASE_INPUT,
      sizing_mode: "risk_percent",
      quantity: "0.001",
      stop_loss: "48000",
    };
    const rangeIssue = {
      path: ["risk_percent"],
      message: "리스크 %는 0 초과 100 이하 숫자여야 합니다.",
    };

    expect(TEST_ORDER_FORM_SCHEMA.safeParse({ ...riskInput, risk_percent: "100" }).success).toBe(
      true,
    );
    expect(issuesOf({ ...riskInput, risk_percent: "100.01" })).toEqual([rangeIssue]);
    expect(issuesOf({ ...riskInput, risk_percent: "0" })).toEqual([rangeIssue]);
  });

  it("risk% 모드에서 손절가 0 은 누락이 아니라 양수 위반 하나로만 보고한다", () => {
    // 필수 검사와 양수 검사가 같은 필드를 보므로 문구가 겹치면 안 된다.
    expect(
      issuesOf({
        ...BASE_INPUT,
        sizing_mode: "risk_percent",
        quantity: "0.001",
        risk_percent: "1.5",
        stop_loss: "0",
      }),
    ).toEqual([{ path: ["stop_loss"], message: "손절가는 0보다 큰 숫자여야 합니다." }]);
  });

  it("수량 모드에서는 남아 있는 risk% 값과 빈 손절가를 검증하지 않는다", () => {
    // 모드를 되돌린 뒤 숨은 필드가 제출을 막으면 사용자는 이유를 볼 수 없다.
    const result = TEST_ORDER_FORM_SCHEMA.safeParse({
      ...BASE_INPUT,
      quantity: "0.001",
      risk_percent: "abc",
      stop_loss: "",
    });

    expect(result.success).toBe(true);
    expect(result.data?.quantity).toBe("0.001");
  });
});
