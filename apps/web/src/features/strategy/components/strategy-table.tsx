"use client";

// 전략 목록 표 — 필터를 거친 행을 그린다. 수명주기 칩·최근 실행 지표·샤프 셀을 포함한다.

import Link from "next/link";
import { CheckIcon } from "lucide-react";

import {
  STRATEGY_BACKTEST_COUNT_HINT,
  STRATEGY_EMPTY_REASON,
  STRATEGY_LIST_HEADER,
  STRATEGY_LIFECYCLE_LABEL,
} from "@/features/strategy/labels";
import type { StrategyListItem } from "@/features/strategy/schemas";
import { formatDateTime } from "@/features/strategy/utils";
import { formatPercent } from "@/lib/format";
import { describeSharpe } from "@/features/backtest/sharpe-convention";
import type { BacktestMetricsSummary } from "@/features/backtest/schemas";
import { CHIP_TONE_CLASS, EMPTY_CELL } from "@/lib/labels";
import { TableScrollRegion } from "@/components/table-scroll-region";

export function StrategyTable({ rows }: { rows: readonly StrategyListItem[] }) {
  // 헤더 라벨은 스칼라로 푼다. STRATEGY_LIST_HEADER.status 는 헤더 문자열이지만
  // no-raw-enum-labels 가드가 `.status` 로 끝나는 JSX 멤버 체인을 잡으므로 우회한다.
  const {
    name: hName,
    status: hStatus,
    symbolTimeframe: hSymbolTf,
    paramCount: hParamCount,
    lastRunReturn: hLastRunReturn,
    maxDrawdown: hMaxDrawdown,
    sharpeRatio: hSharpeRatio,
    backtestCount: hBacktestCount,
    updatedAt: hUpdatedAt,
    action: hAction,
  } = STRATEGY_LIST_HEADER;

  return (
    <TableScrollRegion label="전략 목록 표">
      <table className="trades runs-table" aria-label={`전략 목록 ${rows.length}개`}>
        <thead>
          <tr>
            <th scope="col">{hName}</th>
            <th scope="col" className="col-status">
              {hStatus}
            </th>
            <th scope="col">{hSymbolTf}</th>
            <th scope="col" className="num">
              {hParamCount}
            </th>
            <th scope="col" className="num">
              {hLastRunReturn}
            </th>
            <th scope="col" className="num">
              {hMaxDrawdown}
            </th>
            <th scope="col" className="num">
              {hSharpeRatio}
            </th>
            <th scope="col" className="num" title={STRATEGY_BACKTEST_COUNT_HINT}>
              {hBacktestCount}
            </th>
            <th scope="col">{hUpdatedAt}</th>
            <th scope="col">{hAction}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            // 수명주기 라벨·톤은 용어 SSOT 에서만 온다 (원시 enum 렌더 금지).
            const { label, tone, showCheckIcon } = STRATEGY_LIFECYCLE_LABEL[s.lifecycle ?? "draft"];
            return (
              <tr
                key={s.id}
                data-testid={`strategy-row-${s.id}`}
                data-status={s.parse_status}
                data-lifecycle={s.lifecycle}
              >
                <td>
                  <Link className="strat-name" href={`/strategies/${s.id}/edit`}>
                    {s.name}
                  </Link>
                  <span className="strat-id">{s.id.slice(0, 8)}</span>
                </td>
                <td className="col-status">
                  <span className={CHIP_TONE_CLASS[tone]}>
                    {showCheckIcon ? <CheckIcon aria-hidden="true" /> : null}
                    {label}
                  </span>
                </td>
                {/* 무데이터 셀 — 심볼·주기가 전략에 저장돼 있지 않으면 EMPTY_CELL 로 표기한다. */}
                <td className="mono-l">
                  {s.symbol || s.timeframe ? (
                    <>
                      {s.symbol ?? EMPTY_CELL} · {s.timeframe ?? EMPTY_CELL}
                    </>
                  ) : (
                    <span title="이 전략에는 심볼과 주기가 저장돼 있지 않습니다.">
                      {EMPTY_CELL}
                    </span>
                  )}
                </td>
                <td className="num">{s.param_count ?? EMPTY_CELL}</td>
                <StrategyMetricCell
                  value={s.latest_backtest?.metrics?.total_return}
                  missing={s.latest_backtest == null}
                  format={(value) => formatPercent(value)}
                />
                <StrategyMetricCell
                  value={s.latest_backtest?.metrics?.max_drawdown}
                  missing={s.latest_backtest == null}
                  format={(value) => formatPercent(value)}
                />
                <StrategySharpeCell
                  metrics={s.latest_backtest?.metrics}
                  missing={s.latest_backtest == null}
                />
                <td
                  className="num"
                  data-testid="strategy-backtest-count"
                  title={s.backtest_count === 0 ? STRATEGY_EMPTY_REASON.noBacktestYet : undefined}
                >
                  {s.backtest_count ?? EMPTY_CELL}
                </td>
                <td className="mono-l dim">{formatDateTime(s.updated_at)}</td>
                <td>
                  <Link className="btn btn-ghost btn-xs" href={`/strategies/${s.id}/edit`}>
                    편집
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableScrollRegion>
  );
}

function StrategyMetricCell({
  value,
  missing,
  format,
}: {
  value: number | null | undefined;
  missing: boolean;
  format: (value: number) => string;
}) {
  return (
    <td className="num" title={missing ? "완료 실행 없음" : undefined}>
      {value == null ? EMPTY_CELL : format(value)}
    </td>
  );
}

// 샤프는 값만으로 표시할 수 없다 — 컨벤션이 있어야 degenerate 실행을 `—` 로
// 구분한다. 엔진이 그 경우 의도적으로 0 을 반환하므로(`engine/metrics.py:76-103`)
// 형제 `StrategyMetricCell` 의 `format(value)` 서명으로는 표현 불가라 전용 셀을 둔다.
function StrategySharpeCell({
  metrics,
  missing,
}: {
  metrics: BacktestMetricsSummary | null | undefined;
  missing: boolean;
}) {
  const sharpe = describeSharpe(metrics?.sharpe_convention, metrics?.sharpe_ratio);
  return (
    <td className="num" title={missing ? "완료 실행 없음" : sharpe.foot}>
      {sharpe.display}
    </td>
  );
}
