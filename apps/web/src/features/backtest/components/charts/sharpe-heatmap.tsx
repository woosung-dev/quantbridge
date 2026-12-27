import { TableScrollRegion } from "@/components/table-scroll-region";
import type {
  CostAssumptionCell,
  CostAssumptionResult,
  ParamStabilityResult,
} from "@/features/backtest/schemas";
import { formatPercent } from "@/features/backtest/utils";
import { EMPTY_CELL } from "@/lib/labels";
import { cn } from "@/lib/utils";

function sharpeCell(cell: CostAssumptionCell) {
  if (cell.num_trades === 0) return { value: null, note: "거래 0건", description: "계산 불가" };
  if (cell.is_degenerate || cell.sharpe === null) {
    return { value: null, note: "계산 불가", description: "계산 불가" };
  }
  const value = Number(cell.sharpe);
  if (cell.sharpe_convention == null && value === 0) {
    return { value: null, note: "미확인", description: "미확인 (계산 기준 미기록, 저장값 0)" };
  }
  return { value, note: "", description: cell.sharpe };
}

function backgroundFor(value: number | null, maxAbs: number) {
  if (value === null || value === 0) return undefined;
  const color = value > 0 ? "var(--success)" : "var(--destructive)";
  return `color-mix(in srgb, ${color} ${(Math.abs(value) / maxAbs) * 100}%, transparent)`;
}

export function SharpeHeatmap({
  label,
  result,
}: {
  label: string;
  result: CostAssumptionResult | ParamStabilityResult;
}) {
  const { param1_name, param2_name, param1_values, param2_values, cells } = result;
  const values = cells.map((cell) => ({ cell, ...sharpeCell(cell) }));
  const maxAbs = Math.max(0, ...values.map(({ value }) => Math.abs(value ?? 0)));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="text-success">▲</span> 양수 샤프
        </span>
        <span className="flex items-center gap-1">
          <span className="text-destructive">▼</span> 음수 샤프
        </span>
        <span>{EMPTY_CELL} 거래 0건 · 계산 불가 · 미확인</span>
      </div>
      <TableScrollRegion label={`${label} 표`}>
        <table className="border-collapse" aria-label={label}>
          <thead>
            <tr>
              <th className="p-1 text-xs text-muted-foreground" scope="col">
                {`${param1_name} \\ ${param2_name}`}
              </th>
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
                  const entry = values[i * param2_values.length + j];
                  if (entry == null) return null;
                  const { cell, value, note, description } = entry;
                  const tooltip = [
                    `${param1_name}=${v1}, ${param2_name}=${v2}`,
                    `샤프 ${description}`,
                    `총 수익률 ${formatPercent(Number(cell.total_return), 2)}`,
                    `MDD ${formatPercent(Number(cell.max_drawdown), 2)}`,
                    `거래 ${cell.num_trades}건`,
                  ].join("\n");
                  return (
                    <td
                      key={v2}
                      className={cn(
                        "p-2 text-xs text-center min-w-[72px] border border-border",
                        value === null && "text-muted-foreground",
                      )}
                      style={{ background: backgroundFor(value, maxAbs) }}
                      aria-label={tooltip.replace(/\n/g, ", ")}
                      title={tooltip}
                    >
                      {value !== null && value !== 0 ? (
                        <span aria-hidden="true">{value > 0 ? "▲ " : "▼ "}</span>
                      ) : null}
                      <span>{value === null ? EMPTY_CELL : value.toFixed(2)}</span>
                      {note && <span className="block">{note}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScrollRegion>
      <p className="text-xs text-muted-foreground">
        칸의 숫자는 샤프 지수입니다. 절댓값이 클수록 색이 진하고, 부호는 ▲/▼로도 표시합니다.
      </p>
    </div>
  );
}
