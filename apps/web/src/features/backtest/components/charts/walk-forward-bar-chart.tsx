// Phase C: Walk-Forward 막대 차트 — fold 별 IS vs OOS 수익률 + degradation ratio.
// - degradation_ratio 는 문자열 (BE 가 Decimal or "Infinity" 로 직렬화).
// - valid_positive_regime === false 이면 "N/A" 표기 (손실 구간).
// - was_truncated 이면 folds/total_possible_folds 비율 노출.

"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { useChartWidth } from "@/hooks/use-chart-width";

import { formatHeadlineMetric } from "@/features/backtest/components/stress-test-history-table";
import type { WalkForwardResult } from "@/features/backtest/schemas";
import type { WalkForwardBarDatum as BarDatum } from "@/features/backtest/components/charts/walk-forward-bar-plot";

// recharts plot 은 무거워서 지연 로딩 — 로딩 중엔 hasWidth 대기 placeholder 와 동일 형태.
const WalkForwardBarPlot = dynamic(
  () =>
    import("@/features/backtest/components/charts/recharts-plots").then(
      (m) => m.WalkForwardBarPlot,
    ),
  { ssr: false, loading: () => <div className="h-full w-full" aria-busy="true" /> },
);

interface Props {
  result: WalkForwardResult;
}

export function WalkForwardBarChart({ result }: Props) {
  const data = useMemo<BarDatum[]>(() => {
    return result.folds.map((f) => ({
      fold: `폴드 ${f.fold_index + 1}`,
      IS: f.in_sample_return * 100,
      OOS: f.out_of_sample_return * 100,
    }));
  }, [result.folds]);

  // [BL-888] 표기는 이력 표와 같은 포매터(소수 2자리 · Infinity → ∞)를 쓴다.
  // 계산 = 학습 평균 수익률 / 검증 평균 수익률(`stress_test/engine/walk_forward.py` `_compute_aggregates`).
  const degradationText = result.valid_positive_regime
    ? formatHeadlineMetric({ key: "degradation_ratio", value: result.degradation_ratio })
    : "열화 비율: 해석 불가 (학습·검증 평균 수익률 중 0 이하가 있음)";

  const truncationText =
    result.was_truncated && result.total_possible_folds > 0
      ? ` · 전체 ${result.total_possible_folds}개 폴드 중 ${result.folds.length}개 표시`
      : "";

  // jsdom width(-1) warning 회피.
  const { wrapperRef, hasWidth } = useChartWidth();

  if (data.length === 0) {
    return (
      <div>
        <p className="text-sm text-muted-foreground">워크포워드 폴드 데이터가 없습니다.</p>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-2 text-sm text-muted-foreground">
        {degradationText}
        {truncationText}
      </p>
      <p className="mb-2 text-xs text-muted-foreground">
        열화 비율 = 학습 구간 평균 수익률 ÷ 검증 구간 평균 수익률. 1보다 크면 검증 구간 성과가 학습
        구간보다 낮습니다. 두 평균이 모두 양수일 때만 읽을 수 있습니다.
      </p>
      <div ref={wrapperRef} className="h-80 w-full overflow-x-auto" style={{ minWidth: 0 }}>
        {hasWidth ? (
          <div className="h-full min-w-[600px]">
            <WalkForwardBarPlot data={data} />
          </div>
        ) : (
          <div className="h-full w-full" aria-busy="true" />
        )}
      </div>
    </div>
  );
}
