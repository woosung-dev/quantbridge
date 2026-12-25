// PnlReconciliationNote — 성과 요약 바로 아래 대조 한 줄의 문구와 등호 사용 조건
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { BacktestMetricsOut } from "@/features/backtest/schemas";

import { PnlReconciliationNote } from "@/features/backtest/components/report/pnl-reconciliation-note";

function renderNote(metrics: Partial<BacktestMetricsOut>, isMarkedToClose = true) {
  render(
    <PnlReconciliationNote
      metrics={metrics as BacktestMetricsOut}
      initialCapital={10_000}
      isMarkedToClose={isMarkedToClose}
    />,
  );
  return screen.queryByTestId("pnl-reconciliation");
}

describe("PnlReconciliationNote", () => {
  it("Pine 실행의 항목과 기말 손익을 한 줄로 적는다 (반올림 차이는 ≈ 와 안내로)", () => {
    const note = renderNote({
      total_return: -0.00020087,
      net_profit_abs: -41.9642,
      open_pnl: 41.5694,
      total_funding: 1.6138,
    });
    expect(note).toHaveTextContent(
      "실현 순손익 -41.96 + 미청산 평가손익 +41.57 − 펀딩 지급 1.61 ≈ 기말 손익 -2.01 USDT (초기 자본 10,000 대비 -0.02%)",
    );
    expect(note).toHaveTextContent("반올림한 값이라 끝자리가 어긋나 보일 수 있습니다.");
  });

  it("인쇄된 항이 정확히 더해지면 등호를 쓰고 반올림 안내를 붙이지 않는다", () => {
    const note = renderNote({
      total_return: 0.0032,
      net_profit_abs: -10,
      open_pnl: 40,
      total_funding: -2,
    });
    expect(note).toHaveTextContent(
      "실현 순손익 -10.00 + 미청산 평가손익 +40.00 + 펀딩 수취 2.00 = 기말 손익 +32.00 USDT",
    );
    expect(note).not.toHaveTextContent("반올림");
  });

  it("코드 전략은 확정분이 섞인 항을 「평가손익」·「실현」이라 부르지 않고 펀딩은 반영됐다고 적는다", () => {
    const note = renderNote(
      { total_return: 0.00372257, net_profit_abs: 0, open_pnl: 37.2257, total_funding: 2 },
      false,
    );
    expect(note).toHaveTextContent(
      "청산 완료 거래 순손익 0.00 + 미청산 거래 손익 +37.23 = 기말 손익 +37.23 USDT",
    );
    expect(note).toHaveTextContent("부분 청산이 있었다면 그때 확정된 손익과 비용도 들어 있습니다.");
    expect(note).toHaveTextContent("앞의 손익에는 펀딩 지급 2.00 USDT가 이미 반영돼 있습니다.");
    expect(note).not.toHaveTextContent(/평가|종가|실현/);
  });

  it("0 으로 인쇄되는 값에는 부호를 붙이지 않는다", () => {
    const note = renderNote({
      total_return: -0.0000004,
      net_profit_abs: -5,
      open_pnl: 4.996,
      total_funding: 0,
    });
    expect(note).toHaveTextContent(
      "실현 순손익 -5.00 + 미청산 평가손익 +5.00 = 기말 손익 0.00 USDT (초기 자본 10,000 대비 0.00%)",
    );
  });

  it("미청산이 없으면 평가손익 항을 빼고 펀딩만 적는다", () => {
    const note = renderNote({
      total_return: 0.0098,
      net_profit_abs: 100,
      open_pnl: 0,
      total_funding: 2,
    });
    expect(note).toHaveTextContent("실현 순손익 +100.00 − 펀딩 지급 2.00 = 기말 손익 +98.00 USDT");
    expect(note).not.toHaveTextContent("미청산");
  });

  it("맞지 않는 항목은 등식으로 인쇄하지 않는다", () => {
    const note = renderNote({
      total_return: 0.05,
      net_profit_abs: -10,
      open_pnl: 40,
      total_funding: 2,
    });
    expect(note?.textContent).not.toMatch(/[=≈]/);
    expect(note).toHaveTextContent(
      "실현 순손익 -10.00, 미청산 평가손익 +40.00, 펀딩 지급 2.00이며",
    );
    expect(note).toHaveTextContent("이 항목만으로는 기말 손익이 설명되지 않습니다.");
  });

  it("차이가 없거나 기록이 없는 구 백테스트면 아무것도 그리지 않는다", () => {
    expect(renderNote({ total_return: 0.01, net_profit_abs: 100, open_pnl: 0 })).toBeNull();
    expect(renderNote({ total_return: 0.05, net_profit_abs: 100 })).toBeNull();
  });
});
