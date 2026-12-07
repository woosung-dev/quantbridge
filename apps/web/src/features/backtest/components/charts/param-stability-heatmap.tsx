// Sprint 51 BL-220: Param Stability heatmap — pine_v2 input override 9-cell 시각화 (Sprint 50 cost-assumption-heatmap 1:1 재사용)
"use client";

import type { ParamStabilityResult } from "@/features/backtest/schemas";
import { formatPercent } from "@/features/backtest/utils";
import { EMPTY_CELL } from "@/lib/labels";
import { cn } from "@/lib/utils";

interface Props {
  result: ParamStabilityResult;
}

// 색맹 fallback marker (Sprint 50 codex P2#8 패턴). Sharpe 부호 = 색만이 아닌 ▲/▼ 글리프로 구분.
// [BL-888] 0 에는 방향이 없으므로 마커를 붙이지 않는다. 엔진은 샤프를 못 잰 실행도 0 으로 내고
// 셀이 그 구분(convention)을 싣지 않아 「못 잼」과 「0」을 여기서는 가를 수 없다 = BL-740.
function signMarkerFor(sharpe: number | null): string {
  if (sharpe === null || sharpe === 0) return "";
  return sharpe > 0 ? "▲" : "▼";
}

export function ParamStabilityHeatmap({ result }: Props) {
  const { param1_name, param2_name, param1_values, param2_values, cells } = result;

  const sharpeNumbers = cells
    .map((c) => (c.is_degenerate || c.sharpe === null ? null : Number(c.sharpe)))
    .filter((v): v is number => v !== null);
  // codex G.4 P3 fix: 모든 non-degenerate cell sharpe=0 시 maxAbs=0 → bgFor() 의
  // (Math.abs(sharpe) / maxAbs) * 100 가 0/0 NaN% CSS. || 1 fallback 으로 차단.
  const maxAbsRaw = sharpeNumbers.length > 0 ? Math.max(...sharpeNumbers.map(Math.abs)) : 1;
  const maxAbs = maxAbsRaw || 1;

  function bgFor(cell: (typeof cells)[number]): string | undefined {
    if (cell.is_degenerate || cell.sharpe === null) return undefined;
    const sharpe = Number(cell.sharpe);
    const intensity = Math.min(100, (Math.abs(sharpe) / maxAbs) * 100);
    const color = sharpe >= 0 ? "var(--success)" : "var(--destructive)";
    return `color-mix(in srgb, ${color} ${intensity}%, transparent)`;
  }

  return (
    <div className="space-y-3 overflow-x-auto">
      {/* Legend — 색만으로 부호를 전달하지 않도록 sign marker 명시 */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="text-success">▲</span> 양수 샤프
        </span>
        <span className="flex items-center gap-1">
          <span className="text-destructive">▼</span> 음수 샤프
        </span>
        <span>— 거래 0건 (샤프 계산 불가)</span>
      </div>
      <table className="border-collapse" aria-label="파라미터 안정성 히트맵">
        <thead>
          <tr>
            <th
              className="p-1 text-xs text-muted-foreground"
              scope="col"
            >{`${param1_name} \\ ${param2_name}`}</th>
            {param2_values.map((v) => (
              <th key={v} className="p-1 text-xs font-medium" scope="col">
                {v}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {param1_values.map((v1, i) => (
            <tr key={v1}>
              <th className="p-1 text-xs font-medium text-right" scope="row">
                {v1}
              </th>
              {param2_values.map((v2, j) => {
                const cell = cells[i * param2_values.length + j];
                if (cell == null) return null;
                const sharpeNum =
                  cell.is_degenerate || cell.sharpe === null ? null : Number(cell.sharpe);
                const tooltip = cell.is_degenerate
                  ? `${param1_name}=${v1}, ${param2_name}=${v2}\n거래 0건 (샤프 계산 불가)`
                  : `${param1_name}=${v1}, ${param2_name}=${v2}\n샤프 ${cell.sharpe ?? EMPTY_CELL}\n총 수익률 ${formatPercent(Number(cell.total_return), 2)}\nMDD ${formatPercent(Number(cell.max_drawdown), 2)}\n거래 ${cell.num_trades}건`;
                return (
                  <td
                    key={`${v1}-${v2}`}
                    className={cn(
                      "p-2 text-xs text-center min-w-[72px] border border-border",
                      cell.is_degenerate && "text-muted-foreground",
                    )}
                    style={cell.is_degenerate ? undefined : { background: bgFor(cell) }}
                    aria-label={tooltip.replace(/\n/g, ", ")}
                    title={tooltip}
                  >
                    <span className="block leading-tight">
                      {cell.is_degenerate || sharpeNum === null ? (
                        "—"
                      ) : (
                        <>
                          {signMarkerFor(sharpeNum) ? (
                            <>
                              <span aria-hidden="true">{signMarkerFor(sharpeNum)}</span>{" "}
                            </>
                          ) : null}
                          {sharpeNum.toFixed(2)}
                        </>
                      )}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">
        칸의 숫자는 샤프 지수입니다. 절댓값이 클수록 색이 진하고, 부호는 ▲/▼로도 표시합니다.
      </p>
    </div>
  );
}
