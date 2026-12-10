import type { ParamStabilityResult } from "@/features/backtest/schemas";
import { SharpeHeatmap } from "./sharpe-heatmap";

export function ParamStabilityHeatmap({ result }: { result: ParamStabilityResult }) {
  return <SharpeHeatmap label="파라미터 안정성 히트맵" result={result} />;
}
