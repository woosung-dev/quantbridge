"use client";

// 워크스페이스 대시보드 — C 디자인 언어 이식 (S7). 프로토타입 screen-02 의 시맨틱 CSS 를
// 소비하되, 스키마가 받치는 값만 그린다(캐논 §4.9). 최근 실행은 백테스트·최적화 원장을 함께
// 보이고, 전략 성과는 목록의 latest_backtest projection을 재사용한다.
//  - 손익 KPI 는 라이브 세션 집계의 "실현" 손익이며, WS ticker 기반 미실현 추정치는 foot에만 부기한다.
//  - 전략 §04 는 수명주기 칩을 그리지 않는다(schemas.ts 에 draft/validated/deployed 0건).
// 데이터 흐름은 S3 셸과의 중복 페치를 걷어냈다(주문 페치 제거 → transition-toast 이중 발화 차단,
// 카운트는 목록 쿼리의 total 로 파생 → 코크핏당 도메인 쿼리 1개). 상세는 context-notes 참조.

import { useMemo } from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import { InfoIcon } from "@/components/info-icon";
import type { ChartPoint } from "@/components/charts/trading-chart";
import { useBacktests } from "@/features/backtest/hooks";
// BL-662 — 배럴(`@/features/live-sessions`)이 아니라 직접 경로로 받는다. 이 화면은 훅만 쓰고
// 배럴이 함께 내보내는 세션 컴포넌트 4종을 하나도 렌더하지 않는다.
import { useLiveSessions, useLiveSessionsAggregate } from "@/features/live-sessions/hooks";
import { useStrategies } from "@/features/strategy/hooks";
import type { StrategyListItem } from "@/features/strategy/schemas";
import { useOptimizationRuns } from "@/features/optimizer/hooks";
// BL-662 — 같은 이유. `@/features/trading` 배럴은 패널·다이얼로그 5종을 함께 내보낸다.
import { useExchangeAccounts } from "@/features/trading/hooks";

import {
  DASHBOARD_BACKTEST_LIST_QUERY,
  DASHBOARD_OPTIMIZATION_LIST_QUERY,
  DASHBOARD_STRATEGY_LIST_QUERY,
} from "../queries";
import { RecentRunsSection } from "./recent-runs-section";
import { StrategyPerformanceSection } from "./strategy-performance-section";
import { WorkspaceEquityCard } from "./workspace-equity-card";
import { WorkspaceKpiSection } from "./workspace-kpi-section";

export function DashboardCockpit() {
  const sessionsQ = useLiveSessions();
  const sessionItems = sessionsQ.data?.items;
  const activeSessions = useMemo(
    () => (sessionItems ?? []).filter((s) => s.is_active),
    [sessionItems],
  );
  const agg = useLiveSessionsAggregate(activeSessions);
  // 미실현 추정은 WS ticker 를 구독한다 — 여기서 부르면 활성 세션 심볼이 틱할 때마다
  // 코크핏 전체(§01~§04 · 자산 곡선 차트)가 재렌더된다. 값을 그리는 leaf 로 내렸다
  // (트레이딩 코크핏 BL-663 `UnrealizedPnlKpi` 와 같은 처방).

  const accountsQ = useExchangeAccounts();
  // 목록 쿼리 하나로 §04 전략 목록 + 실행표의 전략명 매핑 + KPI 카운트(.total)를 모두 얻는다.
  // 쿼리 인자는 서버 page 의 prefetch 와 같은 상수다(`../queries`) — 키가 어긋날 수 없게 한다.
  const strategyListQ = useStrategies(DASHBOARD_STRATEGY_LIST_QUERY);
  // 실행표 + 백테스트 KPI 카운트(.total). 별도 count 쿼리를 두지 않는다.
  const backtestsQ = useBacktests(DASHBOARD_BACKTEST_LIST_QUERY);
  const optimizationsQ = useOptimizationRuns(DASHBOARD_OPTIMIZATION_LIST_QUERY);

  const accounts = accountsQ.data?.length ?? 0;
  const strategyItems = useMemo<readonly StrategyListItem[]>(
    () => strategyListQ.data?.items ?? [],
    [strategyListQ.data?.items],
  );
  const strategyCount = strategyListQ.data?.total ?? 0;
  const backtestTotal = backtestsQ.data?.total ?? 0;

  const strategyNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of strategyItems) map.set(s.id, s.name);
    return map;
  }, [strategyItems]);

  const equityData = useMemo<ChartPoint[]>(
    () => agg.mergedEquityCurve.map((p) => ({ time: p.time, value: p.value })),
    [agg.mergedEquityCurve],
  );

  const pnlIncomplete = agg.incompleteSessions > 0;

  return (
    <main className="page">
      {/* ===== 워크스페이스 헤더 ===== */}
      <section className="card rise d1" aria-label="워크스페이스 개요">
        <div className="report">
          <div>
            <h1 className="report-title">워크스페이스</h1>
            <div className="report-meta">
              <span className={accountsQ.isError ? "chip warn" : "chip"}>
                {accountsQ.isError
                  ? "거래소 확인 불가"
                  : accounts > 0
                    ? `거래소 ${accounts}개 연결`
                    : "거래소 미등록"}
              </span>
              <span className="chip">
                활성 세션 {sessionsQ.isError ? "확인 불가" : activeSessions.length}
              </span>
            </div>
          </div>
          <div className="report-actions">
            <Link className="btn" href="/strategies/new">
              <PlusIcon aria-hidden="true" />새 전략
            </Link>
            <Link className="btn btn-primary" href="/backtests/new">
              <PlusIcon aria-hidden="true" />새 백테스트
            </Link>
          </div>
        </div>
      </section>

      {/* ===== 01 현황 ===== */}
      <WorkspaceKpiSection
        strategyCount={strategyCount}
        strategyStatus={strategyListQ}
        backtestTotal={backtestTotal}
        backtestStatus={backtestsQ}
        sessionsStatus={sessionsQ}
        activeSessions={activeSessions}
        agg={agg}
      />

      {/* ===== 02 데모 계좌 자산 곡선 ===== */}
      <section className="section rise d3" aria-label="데모 계좌 자산 곡선">
        <header className="section-head">
          <p className="eyebrow">
            <span className="num">02</span> 데모 계좌
          </p>
          <h2 className="section-title">자산 곡선</h2>
          <p className="section-desc">
            활성 세션들이 시간에 따라 실현한 손익을 합쳐서 봅니다. 세션이 자산 곡선을 보고하기
            전에는 곡선을 그리지 않습니다.
          </p>
        </header>

        {pnlIncomplete ? (
          <div className="card">
            <div className="card-body" role="status">
              미정산 청산이 있어 자산 곡선을 보류합니다. 세션 상세에서 알려진 주문 소계를
              확인하세요.
              <Link className="mt-2 block" href="/trading">
                세션 확인
              </Link>
            </div>
          </div>
        ) : (
          <WorkspaceEquityCard
            data={equityData}
            isLoading={agg.isLoading}
            activeSessionCount={activeSessions.length}
            latestValue={agg.totalRealizedPnl}
            hasProvenanceSplit={
              agg.confirmedRealizedPnl != null && agg.estimatedRealizedPnl != null
            }
          />
        )}
      </section>

      {/* ===== 03 최근 실행 ===== */}
      <RecentRunsSection
        backtestsQ={backtestsQ}
        optimizationsQ={optimizationsQ}
        strategyNameById={strategyNameById}
      />

      {/* ===== 04 전략 ===== */}
      <StrategyPerformanceSection
        strategyListQ={strategyListQ}
        strategyItems={strategyItems}
        strategyCount={strategyCount}
      />

      <p className="disclaimer">
        <InfoIcon />
        <span>
          데모 계좌는 Bybit 데모 환경의 주문 결과이며 실자금이 아닙니다. 자산 곡선은 활성 세션이
          실현한 손익만 반영하고, 미실현 손익과 수수료 이후 잔고는 포함하지 않습니다.
        </span>
      </p>

      <footer className="foot">
        <span>QuantBridge · 워크스페이스 대시보드</span>
        <span>바 단위 이벤트 루프 엔진</span>
      </footer>
    </main>
  );
}
