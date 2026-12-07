// Sprint 37 BL-183: Monte Carlo 요약 통계 테이블.
// fan chart 와 책임 분리 — 4 통계 (90% 구간 하한/상한 = 최종 자산 5·95 백분위, 중앙값, MDD p95)
// [BL-888] 엔진은 5·95 백분위를 낸다(`stress_test/engine/monte_carlo.py`). API 필드명
// `ci_lower_95`/`ci_upper_95` 는 계약이라 그대로 두고 화면 라벨만 90% 구간으로 적는다.
// 를 숫자 테이블로 노출. 사용자가 fan chart 만 보고 시각 추정하던 한계를 해소.
//
// LESSON-004: presentational component, render body 에서 ref/state 변경 없음.
// props (mcResult) → 파생 row 만 useMemo 없이 직접 계산 (4 row 라 비용 무시).

import type { MonteCarloResult } from "@/features/backtest/schemas";
import { formatCurrency, formatPercent } from "@/features/backtest/utils";

export interface MonteCarloSummaryTableProps {
  /** Monte Carlo 실행 결과. null/undefined 시 미실행 안내 표시. */
  readonly mcResult: MonteCarloResult | null | undefined;
}

interface SummaryRow {
  readonly label: string;
  readonly value: string;
  readonly title: string;
}

export function MonteCarloSummaryTable({ mcResult }: MonteCarloSummaryTableProps) {
  if (mcResult == null) {
    return (
      <section
        aria-label="몬테카를로 요약 통계"
        className="rounded-lg border bg-muted/30 px-4 py-3"
      >
        <p className="text-xs text-muted-foreground">몬테카를로 미실행</p>
      </section>
    );
  }

  const runs = `${mcResult.samples.toLocaleString("en-US")}회`;
  const rows: readonly SummaryRow[] = [
    {
      label: "90% 구간 하한 (최종 자산)",
      value: `${formatCurrency(mcResult.ci_lower_95)} USDT`,
      title: `시뮬레이션 ${runs}의 최종 자산 5 백분위. 하위 5% 시나리오의 경계입니다.`,
    },
    {
      label: "90% 구간 상한 (최종 자산)",
      value: `${formatCurrency(mcResult.ci_upper_95)} USDT`,
      title: `시뮬레이션 ${runs}의 최종 자산 95 백분위. 상위 5% 시나리오의 경계입니다.`,
    },
    {
      label: "최종 자산 중앙값",
      value: `${formatCurrency(mcResult.median_final_equity)} USDT`,
      title: `시뮬레이션 ${runs}의 최종 자산 중앙값(50 백분위)입니다.`,
    },
    {
      label: "MDD p95 (최대 낙폭 95 백분위)",
      value: formatPercent(mcResult.max_drawdown_p95, 2),
      title: "시뮬레이션의 95%가 이보다 작은 최대 낙폭을 겪었습니다.",
    },
  ];

  return (
    <section
      aria-label="몬테카를로 요약 통계"
      data-testid="monte-carlo-summary-table"
      className="rounded-lg border bg-muted/30 px-4 py-3"
    >
      <header className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">몬테카를로 요약 통계</h3>
        <span className="text-xs text-muted-foreground">시뮬레이션 {runs}</span>
      </header>
      <table className="w-full text-xs">
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-border/40 last:border-b-0">
              <th
                scope="row"
                className="py-1.5 pr-2 text-left font-normal text-muted-foreground"
                title={row.title}
              >
                {row.label}
              </th>
              <td className="py-1.5 text-right font-mono font-medium tabular-nums">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
