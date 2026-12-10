import type { CostAssumptionResult } from "@/features/backtest/schemas";
import { SharpeHeatmap } from "./sharpe-heatmap";

export function CostAssumptionHeatmap({ result }: { result: CostAssumptionResult }) {
  return <SharpeHeatmap label="비용 가정 민감도 히트맵" result={result} />;
}
