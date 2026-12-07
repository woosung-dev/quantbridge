// Phase C: Monte Carlo fan chart — 시뮬레이션 결과를 median 라인 + 분위수 밴드로 시각화.
// - equity_percentiles 는 "5"/"25"/"50"/"75"/"95" 키를 가진 dict (값은 number 배열, schema 에서 decimalString transform 완료).
// - MVP: median line + p5~p95 outer band + p25~p75 inner band (stacked Area 로 fan).
// - jsdom + ResizeObserver 미정의 환경에서도 warning 없이 렌더 가능하게 EquityChart 패턴 차용.

"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { useChartWidth } from "@/hooks/use-chart-width";

import type { MonteCarloResult } from "@/features/backtest/schemas";
import { formatPercent } from "@/features/backtest/utils";
import type { FanDatum } from "@/features/backtest/components/charts/monte-carlo-fan-plot";

// recharts plot 은 무거워서 지연 로딩 — 로딩 중엔 hasWidth 대기 placeholder 와 동일 형태.
const MonteCarloFanPlot = dynamic(
  () =>
    import("@/features/backtest/components/charts/recharts-plots").then((m) => m.MonteCarloFanPlot),
  { ssr: false, loading: () => <div className="h-full w-full" aria-busy="true" /> },
);

interface Props {
  result: MonteCarloResult;
}

function safeSeries(
  percentiles: MonteCarloResult["equity_percentiles"],
  key: string,
): readonly number[] {
  const s = percentiles[key];
  return Array.isArray(s) ? s : [];
}

export function MonteCarloFanChart({ result }: Props) {
  const data = useMemo<FanDatum[]>(() => {
    const p5 = safeSeries(result.equity_percentiles, "5");
    const p25 = safeSeries(result.equity_percentiles, "25");
    const p50 = safeSeries(result.equity_percentiles, "50");
    const p75 = safeSeries(result.equity_percentiles, "75");
    const p95 = safeSeries(result.equity_percentiles, "95");
    const length = Math.min(p5.length, p25.length, p50.length, p75.length, p95.length);
    const rows: FanDatum[] = [];
    for (let i = 0; i < length; i += 1) {
      const lo5 = p5[i] ?? 0;
      const lo25 = p25[i] ?? 0;
      const mid = p50[i] ?? 0;
      const hi75 = p75[i] ?? 0;
      const hi95 = p95[i] ?? 0;
      rows.push({
        bar: i,
        p5Base: lo5,
        p5To95Range: Math.max(0, hi95 - lo5),
        p25Base: lo25,
        p25To75Range: Math.max(0, hi75 - lo25),
        median: mid,
      });
    }
    return rows;
  }, [result.equity_percentiles]);

  // jsdom 환경에서 width(-1) warning 회피 — EquityChart 와 동일 패턴.
  const { wrapperRef, hasWidth } = useChartWidth();

  if (data.length === 0) {
    return (
      <div className="flex h-80 items-center justify-center text-sm text-muted-foreground">
        몬테카를로 데이터가 없습니다
      </div>
    );
  }

  // Sprint 43 W10 — prototype 02 정합. fan chart 위 요약 통계 카드 (90% 구간 / median / MDD p95).
  // [BL-888] `ci_*_95` 는 최종 자산의 5·95 백분위다(90% 구간). 낙폭은 0~1 비율이라 % 로 보인다.
  const summaryItems: ReadonlyArray<{
    label: string;
    value: string;
    tone: "neutral" | "negative";
    helper: string;
  }> = [
    {
      label: "90% 구간 (5~95 백분위)",
      value: `${result.ci_lower_95.toLocaleString()} ~ ${result.ci_upper_95.toLocaleString()}`,
      tone: "neutral",
      helper: `${result.samples.toLocaleString()} 회 시뮬레이션`,
    },
    {
      label: "중앙값 최종 자산",
      value: result.median_final_equity.toLocaleString(),
      tone: "neutral",
      helper: "전체 시뮬레이션의 중앙값",
    },
    {
      label: "최대 낙폭 (p95)",
      value: formatPercent(result.max_drawdown_p95, 2),
      tone: "negative",
      helper: `평균 ${formatPercent(result.max_drawdown_mean, 2)}`,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="mc-summary-cards">
        {summaryItems.map((item) => (
          <div
            key={item.label}
            className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-3"
          >
            <div className="text-[11px] font-medium uppercase tracking-wide text-[color:var(--text-muted)]">
              {item.label}
            </div>
            <div
              className={
                "mt-1 font-mono text-lg font-semibold tabular-nums " +
                (item.tone === "negative"
                  ? "text-[color:var(--destructive)]"
                  : "text-[color:var(--text-primary)]")
              }
            >
              {item.value}
            </div>
            <div className="mt-0.5 text-[11px] text-[color:var(--text-muted)]">{item.helper}</div>
          </div>
        ))}
      </div>
      <div ref={wrapperRef} className="h-80 w-full" style={{ minWidth: 0 }}>
        {hasWidth ? (
          <MonteCarloFanPlot data={data} />
        ) : (
          <div className="h-full w-full" aria-busy="true" />
        )}
      </div>
    </div>
  );
}
