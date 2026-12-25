// 총 수익률과 순손익의 차이를 푸는 식이 실행기마다 다르다 — 응답 값으로 맞는 식을 고르는지 잰다.
import { describe, expect, it } from "vitest";

import { reconcilePnl } from "../pnl-reconciliation";

// 실제 Pine 백테스트 응답 값(2026-12-25 사용성 조사에서 65명이 지적한 실행).
const PINE_RUN = {
  total_return: -0.00020087,
  net_profit_abs: -41.9642,
  open_pnl: 41.5694,
  total_funding: 1.6138,
};

describe("reconcilePnl", () => {
  it("Pine 실행 — 펀딩을 따로 빼야 기말 손익과 맞는다", () => {
    const r = reconcilePnl(PINE_RUN, 10_000);
    expect(r?.kind).toBe("funding-term");
    expect(r?.ending).toBeCloseTo(-2.0087, 4);
  });

  it("반올림해 인쇄한 항의 합이 결과와 다르면 그 사실을 알린다", () => {
    // -41.96 + 41.57 − 1.61 = -2.00 인데 기말 손익은 -2.01 로 인쇄된다.
    expect(reconcilePnl(PINE_RUN, 10_000)?.isExactAsPrinted).toBe(false);
    expect(
      reconcilePnl(
        { total_return: 0.0028, net_profit_abs: -10, open_pnl: 40, total_funding: 2 },
        10_000,
      ),
    ).toMatchObject({ kind: "funding-term", isExactAsPrinted: true });
  });

  it("인쇄 합은 화면 포맷터와 같은 반올림으로 센다 (천 단위 구분 포함)", () => {
    // 화면에는 1.01 + 10.00 = 11.01 로 찍힌다. toFixed 로 세면 1.00 + 10.00 ≠ 11.01 이 된다.
    expect(
      reconcilePnl({ total_return: 0.0011006, net_profit_abs: 1.005, open_pnl: 10.001 }, 10_000),
    ).toMatchObject({ isExactAsPrinted: true });
    expect(
      reconcilePnl({ total_return: 0.35, net_profit_abs: -1_500, open_pnl: 5_000 }, 10_000),
    ).toMatchObject({ kind: "funding-inside", isExactAsPrinted: true });
  });

  it("Python/TS 실행 — 펀딩이 이미 손익에 들어 있으면 두 번 빼지 않는다", () => {
    const r = reconcilePnl(
      { total_return: 0.003, net_profit_abs: -10, open_pnl: 40, total_funding: 2 },
      10_000,
    );
    expect(r).toMatchObject({ kind: "funding-inside", funding: 2, isExactAsPrinted: true });
  });

  it("펀딩 수취(음수)는 기말 손익을 늘리는 쪽으로 맞춘다", () => {
    const r = reconcilePnl(
      { total_return: 0.0032, net_profit_abs: -10, open_pnl: 40, total_funding: -2 },
      10_000,
    );
    expect(r).toMatchObject({ kind: "funding-term", funding: -2, isExactAsPrinted: true });
  });

  it("미청산이 없어도 펀딩만으로 두 값이 갈리면 보여 준다", () => {
    const r = reconcilePnl(
      { total_return: 0.0098, net_profit_abs: 100, open_pnl: 0, total_funding: 2 },
      10_000,
    );
    expect(r).toMatchObject({ kind: "funding-term", isExactAsPrinted: true });
  });

  it("어느 식으로도 안 맞으면 unmatched — 등식으로 인쇄하면 안 된다", () => {
    const r = reconcilePnl(
      { total_return: 0.05, net_profit_abs: -10, open_pnl: 40, total_funding: 2 },
      10_000,
    );
    expect(r?.kind).toBe("unmatched");
  });

  it("두 카드가 같은 값이거나 항목이 없는 구 백테스트면 null", () => {
    expect(
      reconcilePnl(
        { total_return: 0.01, net_profit_abs: 100, open_pnl: 0, total_funding: null },
        10_000,
      ),
    ).toBeNull();
    expect(reconcilePnl({ total_return: 0.05, net_profit_abs: 100 }, 10_000)).toBeNull();
    expect(reconcilePnl({ total_return: 0.05, open_pnl: 40 }, 10_000)).toBeNull();
  });
});
