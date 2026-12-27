// Sprint 43 W11 — TradeStatsStrip 집계/표시 검증.

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TradeItem } from "@/features/backtest/schemas";

import { TradeStatsStrip } from "@/features/backtest/components/trades/trade-stats-strip";

function mkTrade(overrides: Partial<TradeItem> & Pick<TradeItem, "direction" | "pnl">): TradeItem {
  return {
    trade_index: 1,
    status: "closed",
    entry_time: "2026-01-01T00:00:00Z",
    exit_time: "2026-01-01T01:00:00Z",
    entry_price: 100,
    exit_price: 110,
    size: 1,
    return_pct: 0.05,
    fees: 0,
    ...overrides,
  };
}

describe("TradeStatsStrip", () => {
  it("빈 거래 — 4 카드 모두 fallback 표시", () => {
    render(<TradeStatsStrip trades={[]} />);
    expect(screen.getByLabelText("거래 요약 통계")).toBeInTheDocument();
    // 총 거래 0
    expect(screen.getByTestId("trade-stat-총 거래")).toHaveTextContent("0");
    // 평균 수익 / 평균 손실 — 데이터 없음 fallback
    expect(screen.getAllByText("—")).toHaveLength(3); // 수익/손실/보유
  });

  it("승/패 집계 + 평균 수익률 정상", () => {
    const trades: TradeItem[] = [
      mkTrade({
        trade_index: 1,
        direction: "long",
        pnl: 100,
        return_pct: 0.04,
      }),
      mkTrade({
        trade_index: 2,
        direction: "long",
        pnl: 200,
        return_pct: 0.08,
      }),
      mkTrade({
        trade_index: 3,
        direction: "short",
        pnl: -50,
        return_pct: -0.02,
      }),
    ];
    render(<TradeStatsStrip trades={trades} />);
    expect(screen.getByTestId("trade-stat-총 거래")).toHaveTextContent("3");
    // 승률 텍스트: "2승 1패"
    expect(screen.getByText("2승 1패")).toBeInTheDocument();
    // 평균 수익률 6% (= avg of 4% / 8%)
    expect(screen.getByTestId("trade-stat-평균 수익")).toHaveTextContent(/\+?6\.00%/);
    // 평균 손실 -2%
    expect(screen.getByTestId("trade-stat-평균 손실")).toHaveTextContent(/-2\.00%/);
  });

  // ★BL-822 — 거래 목록 탭도 같은 병을 앓고 있었다. 실측(backtest 20128227)에서
  // 「총 거래 13 · 2승 10패」라 더해서 안 맞았다. 미청산은 승도 패도 아니므로 따로 센다.
  it("미청산 거래는 승/패 어느 쪽도 아니고 총계가 닫히도록 따로 적는다", () => {
    const trades: TradeItem[] = [
      mkTrade({ trade_index: 1, direction: "long", pnl: 100, return_pct: 0.04 }),
      mkTrade({ trade_index: 2, direction: "short", pnl: -50, return_pct: -0.02 }),
      // 미청산 — exit_time null, pnl 은 진입 수수료만큼 음수(non-nullable 계약).
      mkTrade({
        trade_index: 3,
        direction: "long",
        status: "open",
        exit_time: null,
        exit_price: null,
        pnl: -0.6,
        return_pct: -0.006,
        fees: 0.6,
      }),
    ];
    render(<TradeStatsStrip trades={trades} />);

    expect(screen.getByTestId("trade-stat-총 거래")).toHaveTextContent("3");
    // 1 + 1 + 1 = 3 — 종전에는 "1승 2패"(미청산이 패로 세어짐)라 총계가 닫히지 않았다.
    expect(screen.getByText("1승 1패 · 미청산 1건")).toBeInTheDocument();
    // 미청산의 음수 pnl 이 평균 손실을 오염시키지 않는다.
    expect(screen.getByTestId("trade-stat-평균 손실")).toHaveTextContent(/-2\.00%/);
  });

  it("음성 대조 — 미청산이 없으면 부기가 붙지 않는다", () => {
    const trades: TradeItem[] = [
      mkTrade({ trade_index: 1, direction: "long", pnl: 100, return_pct: 0.04 }),
      mkTrade({ trade_index: 2, direction: "short", pnl: -50, return_pct: -0.02 }),
    ];
    render(<TradeStatsStrip trades={trades} />);
    expect(screen.getByText("1승 1패")).toBeInTheDocument();
    expect(screen.queryByText(/미청산/)).toBeNull();
  });

  // C 이식 S6 — 공용 .kpi 카드 4개(role=listitem)로 렌더한다.
  it("4개 KPI 카드가 공용 .card.kpi 로 렌더된다", () => {
    render(<TradeStatsStrip trades={[]} />);
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(4);
    const valueCard = screen.getByTestId("trade-stat-총 거래").parentElement;
    expect(valueCard?.className).toContain("kpi");
  });

  it("대량 거래에서도 인자 수 제한 없이 승패와 수익률을 집계한다", () => {
    const win = mkTrade({ direction: "long", pnl: 10, return_pct: 0.04 });
    const loss = mkTrade({ direction: "short", pnl: -5, return_pct: -0.02 });
    const trades = [
      ...Array<TradeItem>(200_000).fill(win),
      ...Array<TradeItem>(200_000).fill(loss),
    ];
    render(<TradeStatsStrip trades={trades} />);
    expect(screen.getByText("200000승 200000패")).toBeInTheDocument();
    expect(screen.getByTestId("trade-stat-평균 수익")).toHaveTextContent("4.00%");
    expect(screen.getByTestId("trade-stat-평균 손실")).toHaveTextContent("-2.00%");
    expect(screen.getByText("최대 4.00%")).toBeInTheDocument();
  });

  it("비유한 수익률은 평균에서 제외하고 손익분기는 패배로 유지한다", () => {
    render(
      <TradeStatsStrip
        trades={[
          mkTrade({ direction: "long", pnl: 10, return_pct: Number.NaN }),
          mkTrade({ direction: "long", pnl: 20, return_pct: 0.08 }),
          mkTrade({ direction: "short", pnl: 0, return_pct: 0 }),
          mkTrade({ direction: "short", pnl: -5, return_pct: -0.02 }),
        ]}
      />,
    );
    expect(screen.getByText("2승 2패")).toBeInTheDocument();
    expect(screen.getByTestId("trade-stat-평균 수익")).toHaveTextContent("8.00%");
    expect(screen.getByTestId("trade-stat-평균 손실")).toHaveTextContent("-1.00%");
  });

  it("평균 보유 시간 — 1h 단위 표시", () => {
    const trades: TradeItem[] = [
      mkTrade({
        trade_index: 1,
        direction: "long",
        pnl: 10,
        entry_time: "2026-01-01T00:00:00Z",
        exit_time: "2026-01-01T02:00:00Z", // 2h
      }),
      mkTrade({
        trade_index: 2,
        direction: "long",
        pnl: 10,
        entry_time: "2026-01-02T00:00:00Z",
        exit_time: "2026-01-02T04:00:00Z", // 4h
      }),
    ];
    render(<TradeStatsStrip trades={trades} />);
    // 평균 3h
    expect(screen.getByTestId("trade-stat-평균 보유 시간")).toHaveTextContent(/3h/);
  });

  // 분을 시·분으로 나눈 뒤 반올림하면 60분이 자리올림되지 않는다(「1h 60m」).
  it.each([
    { name: "119.6분", minutes: [119, 119, 120, 120, 120], avg: "2h 0m", median: "2h 0m" },
    { name: "59.6분", minutes: [59, 59, 60, 60, 60], avg: "1h 0m", median: "1h 0m" },
    { name: "59.4분", minutes: [59, 59, 59, 60, 60], avg: "59m", median: "59m" },
    { name: "60분", minutes: [60], avg: "1h 0m", median: "1h 0m" },
    { name: "90.5분", minutes: [90, 91], avg: "1h 31m", median: "1h 31m" },
    { name: "119.67분·중앙값 60분", minutes: [30, 60, 269], avg: "2h 0m", median: "1h 0m" },
  ])("평균 보유 시간 $name → $avg", ({ minutes, avg, median }) => {
    const entry = Date.parse("2026-01-01T00:00:00Z");
    render(
      <TradeStatsStrip
        trades={minutes.map((m, i) =>
          mkTrade({
            trade_index: i + 1,
            direction: "long",
            pnl: 10,
            entry_time: new Date(entry).toISOString(),
            exit_time: new Date(entry + m * 60_000).toISOString(),
          }),
        )}
      />,
    );
    expect(screen.getByTestId("trade-stat-평균 보유 시간").textContent).toBe(avg);
    expect(screen.getByText(`중앙값 ${median}`)).toBeInTheDocument();
  });

  it("보유 시간이 0분이면 값 대신 무데이터를 표시한다", () => {
    render(
      <TradeStatsStrip
        trades={[
          mkTrade({
            direction: "long",
            pnl: 10,
            entry_time: "2026-01-01T00:00:00Z",
            exit_time: "2026-01-01T00:00:00Z",
          }),
        ]}
      />,
    );
    const value = screen.getByTestId("trade-stat-평균 보유 시간");
    expect(value.textContent).toBe("—");
    expect(value.parentElement).toHaveTextContent("데이터 없음");
  });
});
