// 워크스페이스 대시보드 §04 전략 — 전략별 최근 완료 백테스트 성과.
// 쿼리는 부모(`dashboard-cockpit.tsx`)가 쥐고 결과를 내려 준다. 부모가 client 경계라
// "use client" 를 붙이지 않는다.

import Link from "next/link";
import type { UseQueryResult } from "@tanstack/react-query";
import { RefreshCwIcon } from "lucide-react";

import { StateBox } from "@/components/state-box";
import { formatDateTime, formatPercent } from "@/lib/format";
import { describeSharpe } from "@/features/backtest/sharpe-convention";
import type { StrategyListItem, StrategyListResponse } from "@/features/strategy/schemas";
import { describeApiError } from "@/lib/api-client";
import { EMPTY_CELL } from "@/lib/labels";

import { AlertTriangleIcon, InboxIcon, RunsSkeleton } from "./dashboard-section-primitives";

const METER_CAP_PCT = 150;

export function StrategyPerformanceSection({
  strategyListQ,
  strategyItems,
  strategyCount,
}: {
  strategyListQ: UseQueryResult<StrategyListResponse, Error>;
  strategyItems: readonly StrategyListItem[];
  strategyCount: number;
}) {
  return (
    <section className="section rise d5" aria-label="전략 목록">
      <header className="section-head">
        <p className="eyebrow">
          <span className="num">04</span> 전략
        </p>
        <h2 className="section-title">등록한 전략 {strategyCount}종</h2>
        <p className="section-desc">
          각 전략의 가장 최근 완료 백테스트 결과입니다. 어떤 실행의 값인지 실행 ID와 완료 시각을
          함께 밝힙니다.
        </p>
      </header>

      <div className="card">
        <div className="card-head">
          <div>
            <h3 className="card-title">전략 목록</h3>
            <p className="card-sub">최근 {strategyItems.length}종 표시.</p>
          </div>
        </div>

        {strategyListQ.isLoading ? (
          <RunsSkeleton columns={4} />
        ) : strategyListQ.isError ? (
          <div className="card-body">
            <StateBox
              tone="failed"
              testId="strategies-error"
              icon={<AlertTriangleIcon />}
              title="전략 목록을 불러오지 못했습니다."
              body={
                strategyListQ.error
                  ? describeApiError(strategyListQ.error)
                  : "네트워크 또는 서버 상태 일시적 오류일 수 있습니다."
              }
              code="GET /api/v1/strategies"
            >
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => strategyListQ.refetch()}
              >
                <RefreshCwIcon aria-hidden="true" />
                다시 시도
              </button>
            </StateBox>
          </div>
        ) : strategyItems.length === 0 ? (
          <div className="card-body">
            <StateBox
              testId="strategies-empty"
              icon={<InboxIcon />}
              title="아직 등록한 전략이 없습니다."
              body="Pine Script 전략을 등록하면 백테스트와 라이브 세션에서 쓸 수 있습니다."
            >
              <Link className="btn btn-primary btn-xs" href="/strategies/new">
                첫 전략 등록
              </Link>
            </StateBox>
          </div>
        ) : (
          <div>
            {strategyItems.map((strategy) => (
              <StrategyPerformanceRow key={strategy.id} strategy={strategy} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function StrategyPerformanceRow({ strategy }: { strategy: StrategyListItem }) {
  const latest = strategy.latest_backtest;
  const metrics = latest?.metrics;
  const totalReturn = metrics?.total_return;
  // 컨벤션 SSOT 경유 — raw `.toFixed(2)` 는 degenerate 실행(`unavailable`)을
  // 자신만만한 `0.00` 으로 인쇄한다. 엔진은 그 경우 의도적으로 Decimal("0") 을
  // 반환하므로(`engine/metrics.py:76-103`) null 검사로는 걸러지지 않는다.
  const sharpe = describeSharpe(metrics?.sharpe_convention, metrics?.sharpe_ratio);
  const returnPct = totalReturn == null ? null : totalReturn * 100;
  const meterPct = returnPct == null ? null : Math.max(0, Math.min(returnPct, METER_CAP_PCT));
  const meterWidth = meterPct == null ? 0 : (meterPct / METER_CAP_PCT) * 100;
  const basis =
    meterPct == null
      ? null
      : `${returnPct!.toFixed(2)} / ${METER_CAP_PCT.toFixed(2)} = ${meterWidth.toFixed(1)}%`;

  return (
    <div className="perf-row" data-testid={`strategy-row-${strategy.id}`}>
      <div className="perf-id">
        <Link className="perf-name" href={`/strategies/${strategy.id}/edit`}>
          {strategy.name}
        </Link>
        <div className="perf-meta">
          <span className="chip">
            {strategy.symbol ?? EMPTY_CELL} · {strategy.timeframe ?? EMPTY_CELL}
          </span>
          {latest ? <span className="chip">{latest.backtest_id.slice(0, 8)}</span> : null}
          {latest?.completed_at ? (
            <span className="chip">{formatDateTime(latest.completed_at)}</span>
          ) : null}
        </div>
      </div>
      <div className="perf-figure" title={latest == null ? "완료 실행 없음" : undefined}>
        <span className="k">최근 수익률</span>
        <span
          className={`v ${totalReturn != null && totalReturn > 0 ? "pos" : totalReturn != null && totalReturn < 0 ? "neg" : ""}`}
        >
          {totalReturn == null ? EMPTY_CELL : formatPercent(totalReturn)}
        </span>
      </div>
      <div className="perf-figure" title={latest == null ? "완료 실행 없음" : sharpe.foot}>
        <span className="k">샤프</span>
        <span className="v">{sharpe.display}</span>
      </div>
      <div className="perf-bar" title={latest == null ? "완료 실행 없음" : undefined}>
        {meterPct == null ? (
          <p className="perf-note">완료 실행 없음</p>
        ) : (
          <>
            <div className="meter bull">
              <span style={{ width: `${meterWidth}%` }} />
            </div>
            <p className="perf-basis">{basis}</p>
          </>
        )}
      </div>
    </div>
  );
}
