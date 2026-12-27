// Sprint 50 — Cost Assumption Sensitivity heatmap 검증 (9 cell 렌더 + degenerate "—" + ▲/▼ marker + a11y)

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  type CostAssumptionResult,
  CostAssumptionResultSchema,
  ParamStabilityResultSchema,
} from "@/features/backtest/schemas";
import { ParamStabilityHeatmap } from "@/features/backtest/components/charts/param-stability-heatmap";
import { CostAssumptionHeatmap } from "@/features/backtest/components/charts/cost-assumption-heatmap";

function makeResult(overrides: Partial<CostAssumptionResult> = {}): CostAssumptionResult {
  return {
    param1_name: "fees",
    param2_name: "slippage",
    param1_values: ["0.0005", "0.001", "0.002"],
    param2_values: ["0.0001", "0.0005", "0.001"],
    cells: [
      // row-major flatten — 9 cell, 정상값
      ...Array.from({ length: 9 }, (_, i) => ({
        param1_value: String(i),
        param2_value: String(i),
        sharpe: i % 2 === 0 ? "1.5" : "-1.2",
        total_return: "0.05",
        max_drawdown: "0.02",
        num_trades: 10,
        is_degenerate: false,
      })),
    ],
    ...overrides,
  };
}

describe("CostAssumptionHeatmap (Sprint 50)", () => {
  it("9 cell grid 렌더 + 양수/음수 sharpe 모두 표시", () => {
    render(<CostAssumptionHeatmap result={makeResult()} />);
    // 정상 cell 9개 (각 cell 안 sharpe 값 toFixed(2) 표시)
    const positiveCells = screen.getAllByText(/1\.50/);
    const negativeCells = screen.getAllByText(/1\.20/);
    expect(positiveCells.length).toBeGreaterThan(0);
    expect(negativeCells.length).toBeGreaterThan(0);
  });

  it("legend 에 ▲/▼ marker + degenerate 설명 표시 (codex P2#8 색맹 fallback)", () => {
    render(<CostAssumptionHeatmap result={makeResult()} />);
    expect(screen.getByText(/양수 샤프/)).toBeInTheDocument();
    expect(screen.getByText(/음수 샤프/)).toBeInTheDocument();
    expect(screen.getByText(/거래 0건/)).toBeInTheDocument();
  });

  it("degenerate cell 은 — 표시 + sharpe 숫자 미렌더", () => {
    const result = makeResult({
      cells: [
        {
          param1_value: "0.5",
          param2_value: "0.0005",
          sharpe: null,
          total_return: "0",
          max_drawdown: "0",
          num_trades: 0,
          is_degenerate: true,
        },
      ],
      param1_values: ["0.5"],
      param2_values: ["0.0005"],
    });
    render(<CostAssumptionHeatmap result={result} />);
    const dashes = screen.getAllByText("—");
    expect(dashes.length).toBeGreaterThan(0);
  });

  it("BL-888: 샤프 0 칸은 ▲/▼ 없이 숫자만 표시", () => {
    const base = makeResult();
    const cells = base.cells.map((c, i) =>
      i === 0 ? { ...c, sharpe: "0", sharpe_convention: "tv_daily_rfr2" } : c,
    );
    const { container } = render(<CostAssumptionHeatmap result={{ ...base, cells }} />);
    const first = container.querySelectorAll("td[aria-label]")[0];
    expect(first?.textContent).toContain("0.00");
    expect(first?.textContent).not.toMatch(/[▲▼]/);
  });

  it("table aria-label + 셀 aria-label (codex P2#8)", () => {
    render(<CostAssumptionHeatmap result={makeResult()} />);
    const table = screen.getByLabelText("비용 가정 민감도 히트맵");
    expect(table).toBeInTheDocument();
    expect(table.tagName).toBe("TABLE");
    const labelledCells = table.querySelectorAll("td[aria-label]");
    expect(labelledCells.length).toBe(9);
  });
});

describe.each([
  {
    name: "비용 가정",
    label: "비용 가정 민감도 히트맵",
    Heatmap: CostAssumptionHeatmap,
    schema: CostAssumptionResultSchema,
  },
  {
    name: "파라미터 안정성",
    label: "파라미터 안정성 히트맵",
    Heatmap: ParamStabilityHeatmap,
    schema: ParamStabilityResultSchema,
  },
])("$name 샤프 표시", ({ label, Heatmap, schema }) => {
  it("표만 키보드로 스크롤되는 영역에 담고 범례·설명은 밖에 둔다", () => {
    render(<Heatmap result={schema.parse(makeResult())} />);
    // region 이름은 표 이름과 달라야 표를 이름으로 찾는 조회가 하나로 남는다.
    const region = screen.getByRole("region", { name: `${label} 표` });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("table", { name: label })).toBeInTheDocument();
    expect(within(region).queryByText(/양수 샤프/)).not.toBeInTheDocument();
    expect(within(region).queryByText(/칸의 숫자는 샤프 지수입니다/)).not.toBeInTheDocument();
  });

  it("정상 0, 거래 없는 셀, 계산 불가, 판정 기준이 없는 과거 0을 구분한다", () => {
    const base = makeResult();
    const cell = { ...base.cells[0], sharpe: "0", num_trades: 5, is_degenerate: false };
    const result = schema.parse({
      ...base,
      param1_values: ["1"],
      param2_values: ["1", "2", "3", "4", "5"],
      cells: [
        { ...cell, sharpe_convention: "tv_daily_rfr2" },
        { ...cell, sharpe: null, num_trades: 0, is_degenerate: true },
        { ...cell, sharpe: null, is_degenerate: true, sharpe_convention: "unavailable" },
        cell,
        { ...cell, sharpe_convention: null },
      ],
    });
    render(<Heatmap result={result} />);
    const [zero, noTrades, unavailable, ...legacy] = screen.getAllByRole("cell");
    expect(zero).toHaveTextContent(/^0\.00$/);
    expect(zero).toHaveAccessibleName(/거래 5건/);
    expect(zero).not.toHaveAttribute("style");
    expect(noTrades).toHaveTextContent("거래 0건");
    expect(unavailable).toHaveTextContent("계산 불가");
    expect(unavailable).toHaveAccessibleName(/샤프 계산 불가.*거래 5건/);
    for (const past of legacy) {
      expect(past).toHaveTextContent("미확인");
      expect(past).toHaveAccessibleName(/저장값 0/);
    }
  });
});
