// 워크스페이스 대시보드 §03 최근 실행 — 백테스트·최적화 원장을 합친 실행표.
// 쿼리는 부모(`dashboard-cockpit.tsx`)가 쥐고 결과를 내려 준다. 부모가 client 경계라
// "use client" 를 붙이지 않는다.

import { useMemo } from "react";
import Link from "next/link";
import type { UseQueryResult } from "@tanstack/react-query";
import { RefreshCwIcon } from "lucide-react";

import { StateBox } from "@/components/state-box";
import { StatValue } from "@/components/stat-value";
import { TableScrollRegion } from "@/components/table-scroll-region";
import { BACKTEST_STATUS_LABEL } from "@/features/backtest/labels";
import type { BacktestListResponse, BacktestSummary } from "@/features/backtest/schemas";
import { formatDateTime, formatPercent } from "@/lib/format";
import { OPTIMIZATION_STATUS_LABEL } from "@/features/optimizer/labels";
import type {
  OptimizationRunListResponse,
  OptimizationRunResponse,
} from "@/features/optimizer/schemas";
import { CHIP_TONE_CLASS, EMPTY_CELL } from "@/lib/labels";

import { DASHBOARD_RECENT_RUNS_LIMIT } from "../queries";
import { AlertTriangleIcon, InboxIcon, RunsSkeleton } from "./dashboard-section-primitives";

const RUNS_ENDPOINT = "GET /api/v1/backtests";
// ★실제 경로다 — `main.py:428` 이 optimizer 라우터를 `/api/v1` 프리픽스로 마운트하고
//   `optimizer/router.py:97` 이 `/runs` 를 낸다. 2026-08-30 까지 여기 적힌 값은
//   `/api/v1/optimizations` 였는데 **그런 경로는 없다** — 장애 때 사람을 엉뚱한 곳으로 보냈다.
const OPTIMIZATION_RUNS_ENDPOINT = "GET /api/v1/optimizer/runs";
const RECENT_RUN_TYPE_LABEL = {
  backtest: "백테스트",
  optimization: "최적화",
} as const;

type RecentRun =
  | { type: "backtest"; createdAt: string; run: BacktestSummary }
  | { type: "optimization"; createdAt: string; run: OptimizationRunResponse };

export function RecentRunsSection({
  backtestsQ,
  optimizationsQ,
  strategyNameById,
}: {
  backtestsQ: UseQueryResult<BacktestListResponse, Error>;
  optimizationsQ: UseQueryResult<OptimizationRunListResponse>;
  strategyNameById: ReadonlyMap<string, string>;
}) {
  const backtestTotal = backtestsQ.data?.total ?? 0;
  const failedLedgers = [
    ...(backtestsQ.isError ? [{ label: "백테스트", endpoint: RUNS_ENDPOINT }] : []),
    ...(optimizationsQ.isError ? [{ label: "최적화", endpoint: OPTIMIZATION_RUNS_ENDPOINT }] : []),
  ];
  const backtestItems = useMemo<readonly BacktestSummary[]>(
    () => backtestsQ.data?.items ?? [],
    [backtestsQ.data?.items],
  );
  const optimizationItems = useMemo<readonly OptimizationRunResponse[]>(
    () => optimizationsQ.data?.items ?? [],
    [optimizationsQ.data?.items],
  );
  const recentRuns = useMemo<readonly RecentRun[]>(() => {
    const merged: RecentRun[] = [
      ...backtestItems.map((run) => ({
        type: "backtest" as const,
        createdAt: run.created_at,
        run,
      })),
      ...optimizationItems.map((run) => ({
        type: "optimization" as const,
        createdAt: run.created_at,
        run,
      })),
    ];
    return merged
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, DASHBOARD_RECENT_RUNS_LIMIT);
  }, [backtestItems, optimizationItems]);

  return (
    <section className="section rise d4" aria-label="최근 실행">
      <header className="section-head">
        <p className="eyebrow">
          <span className="num">03</span> 최근 실행
        </p>
        <h2 className="section-title">최근 실행 {recentRuns.length}건</h2>
        <p className="section-desc">
          백테스트와 최적화 원장을 각각 최근 순으로 가져와 합쳤습니다. 최적화 결과의 성과는 상세에서
          확인합니다.
        </p>
      </header>

      <div className="card">
        <div className="card-head">
          <div>
            <h3 className="card-title">실행 목록</h3>
            <p className="card-sub">
              최근 {recentRuns.length}건 표시 · 백테스트 전체{" "}
              <StatValue isError={backtestsQ.isError} isPending={backtestsQ.isPending}>
                <span className="mono">{backtestTotal}</span>건
              </StatValue>
              .
            </p>
          </div>
          <div className="chart-head-actions">
            <button
              className="btn btn-ghost btn-xs"
              type="button"
              onClick={() => backtestsQ.refetch()}
            >
              <RefreshCwIcon aria-hidden="true" />
              새로고침
            </button>
            <button
              className="btn btn-ghost btn-xs"
              type="button"
              onClick={() => optimizationsQ.refetch()}
            >
              최적화 새로고침
            </button>
          </div>
        </div>

        <div className="report-meta">
          {backtestsQ.isError ? <span className="chip warn">백테스트 확인 불가</span> : null}
          {optimizationsQ.isError ? <span className="chip warn">최적화 확인 불가</span> : null}
        </div>

        {/* 행이 0개일 때 한 원장이라도 로딩·실패면 「없다」가 아니라 「모른다」다. */}
        {recentRuns.length === 0 && (backtestsQ.isLoading || optimizationsQ.isLoading) ? (
          <RunsSkeleton columns={8} />
        ) : recentRuns.length === 0 && (backtestsQ.isError || optimizationsQ.isError) ? (
          <div className="card-body">
            <StateBox
              tone="failed"
              testId="runs-error"
              icon={<AlertTriangleIcon />}
              title="실행 원장을 불러오지 못했습니다."
              body={`${failedLedgers.map((l) => l.label).join("와 ")} 원장을 확인할 수 없습니다.`}
              code={failedLedgers.map((l) => l.endpoint).join(" · ")}
            >
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => {
                  void backtestsQ.refetch();
                  void optimizationsQ.refetch();
                }}
              >
                <RefreshCwIcon aria-hidden="true" />
                다시 시도
              </button>
            </StateBox>
          </div>
        ) : recentRuns.length === 0 ? (
          <div className="card-body">
            <StateBox
              testId="runs-empty"
              icon={<InboxIcon />}
              title="아직 실행한 작업이 없습니다."
              body="전략을 선택하고 기간을 설정하면 첫 백테스트 또는 최적화를 실행할 수 있습니다."
            >
              <Link className="btn btn-primary btn-xs" href="/backtests/new">
                첫 백테스트 실행
              </Link>
            </StateBox>
          </div>
        ) : (
          <TableScrollRegion label="최근 실행 표">
            <table className="trades runs-table" aria-label={`최근 실행 ${recentRuns.length}건`}>
              <thead>
                <tr>
                  <th scope="col">실행 ID</th>
                  <th scope="col">유형</th>
                  <th scope="col">전략</th>
                  <th scope="col">심볼 · 주기</th>
                  <th scope="col" className="num">
                    수익률
                  </th>
                  <th scope="col" className="num">
                    MDD
                  </th>
                  <th scope="col" className="col-status">
                    상태
                  </th>
                  <th scope="col">실행 시각</th>
                </tr>
              </thead>
              <tbody>
                {recentRuns.map((recent) => (
                  <RecentRunRow
                    key={`${recent.type}-${recent.run.id}`}
                    recent={recent}
                    strategyNameById={strategyNameById}
                  />
                ))}
              </tbody>
            </table>
          </TableScrollRegion>
        )}

        <div className="pager">
          <span>
            각 원장의 상위 {DASHBOARD_RECENT_RUNS_LIMIT}건을 실행 시각 내림차순으로 합쳐 보여
            줍니다. 백테스트 전체는{" "}
            <StatValue isError={backtestsQ.isError} isPending={backtestsQ.isPending}>
              <span className="mono">{backtestTotal}</span>건
            </StatValue>
            입니다.
          </span>
          <Link className="btn btn-ghost btn-xs" href="/backtests">
            백테스트 전체 보기
          </Link>
        </div>
      </div>
    </section>
  );
}

function RecentRunRow({
  recent,
  strategyNameById,
}: {
  recent: RecentRun;
  strategyNameById: ReadonlyMap<string, string>;
}) {
  if (recent.type === "optimization") {
    const { label, tone, showCheckIcon } = OPTIMIZATION_STATUS_LABEL[recent.run.status];
    const strategyName = recent.run.strategy_id
      ? (strategyNameById.get(recent.run.strategy_id) ?? EMPTY_CELL)
      : EMPTY_CELL;
    const symbolTimeframe = recent.run.backtest_symbol
      ? `${recent.run.backtest_symbol} · ${recent.run.backtest_timeframe ?? EMPTY_CELL}`
      : EMPTY_CELL;
    return (
      <tr data-testid={`run-row-${recent.run.id}`} data-status={recent.run.status}>
        <td className="mono-l run-id">
          <Link href={`/optimizer/${recent.run.id}`}>{recent.run.id.slice(0, 8)}</Link>
        </td>
        <td>{RECENT_RUN_TYPE_LABEL.optimization}</td>
        <td>{strategyName}</td>
        <td className="mono-l">{symbolTimeframe}</td>
        {/* BL-429 — best 조합의 백테스트 metric. 백테스트 행과 같은 열·같은 의미의 숫자다.
            값이 없는 실행(RUNNING·FAILED·best 미확정)은 MetricValue 가 빈칸으로 그린다. */}
        <MetricValue value={recent.run.best_total_return} format={formatPercent} />
        <MetricValue value={recent.run.best_max_drawdown} format={formatPercent} />
        <td className="col-status">
          <span className={CHIP_TONE_CLASS[tone]}>
            {showCheckIcon ? <CheckIcon /> : null}
            {label}
          </span>
        </td>
        <td className="mono-l dim">{formatDateTime(recent.run.created_at)}</td>
      </tr>
    );
  }

  const { label, tone, showCheckIcon } = BACKTEST_STATUS_LABEL[recent.run.status];
  return (
    <tr data-testid={`run-row-${recent.run.id}`} data-status={recent.run.status}>
      <td className="mono-l run-id">
        <Link href={`/backtests/${recent.run.id}`}>{recent.run.id.slice(0, 8)}</Link>
      </td>
      <td>{RECENT_RUN_TYPE_LABEL.backtest}</td>
      <td>{strategyNameById.get(recent.run.strategy_id) ?? EMPTY_CELL}</td>
      <td className="mono-l">
        {recent.run.symbol} · {recent.run.timeframe}
      </td>
      <MetricValue value={recent.run.metrics_summary?.total_return} format={formatPercent} />
      <MetricValue value={recent.run.metrics_summary?.max_drawdown} format={formatPercent} />
      <td className="col-status">
        <span className={CHIP_TONE_CLASS[tone]}>
          {showCheckIcon ? <CheckIcon /> : null}
          {label}
        </span>
      </td>
      <td className="mono-l dim">{formatDateTime(recent.run.created_at)}</td>
    </tr>
  );
}

function MetricValue({
  value,
  format,
}: {
  value: number | null | undefined;
  format: (value: number) => string;
}) {
  return <td className="num">{value == null ? EMPTY_CELL : format(value)}</td>;
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
