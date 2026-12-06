// 워크스페이스 대시보드 §01 현황 — KPI 네 칸. 쿼리는 부모(`dashboard-cockpit.tsx`)가 쥐고
// 여기는 받은 값만 그린다. 부모가 client 경계라 "use client" 를 붙이지 않는다.

import { StatValue } from "@/components/stat-value";
// BL-662 — 배럴(`@/features/live-sessions`)이 아니라 직접 경로로 받는다.
// ★`useUnrealizedPnlEstimate` 는 `hooks` 가 아니라 `unrealized` 에 있다(배럴이 두 파일을 합친다).
import type { LiveSessionsAggregate } from "@/features/live-sessions/hooks";
import { useUnrealizedPnlEstimate } from "@/features/live-sessions/unrealized";
import type { LiveSession } from "@/features/live-sessions/schemas";
// BL-458 — 출처 어휘 SSOT. 블로터 칩·세션 상세 칩과 같은 두 단어를 쓴다.
import {
  ORDER_REALIZED_PNL_SOURCE_HINT,
  ORDER_REALIZED_PNL_SOURCE_LABEL,
} from "@/features/trading/labels";

interface QueryStatus {
  isError: boolean;
  isPending: boolean;
}

/** 부호 + 천단위 + 소수 2자리. USDT 이므로 통화 기호를 붙이지 않는다. */
function formatSignedUsd(n: number): string {
  const abs = Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  return `${sign}${abs}`;
}

export function WorkspaceKpiSection({
  strategyCount,
  strategyStatus,
  backtestTotal,
  backtestStatus,
  sessionsStatus,
  activeSessions,
  agg,
}: {
  strategyCount: number;
  strategyStatus: QueryStatus;
  backtestTotal: number;
  backtestStatus: QueryStatus;
  sessionsStatus: QueryStatus;
  activeSessions: readonly LiveSession[];
  agg: LiveSessionsAggregate;
}) {
  const pnlIncomplete = agg.incompleteSessions > 0;
  const pnlToneClass = pnlIncomplete
    ? ""
    : agg.totalRealizedPnl > 0
      ? "pos"
      : agg.totalRealizedPnl < 0
        ? "neg"
        : "";

  return (
    <section className="section rise d2" aria-label="워크스페이스 현황">
      <header className="section-head">
        <p className="eyebrow">
          <span className="num">01</span> 현황
        </p>
        <h2 className="section-title">지금 워크스페이스 상태</h2>
        <p className="section-desc">
          무엇을 만들어 뒀고, 데모 세션이 지금 얼마를 실현했는지 네 가지로 봅니다. 숫자는 각 원장이
          보고한 값을 그대로 받아 적습니다.
        </p>
      </header>

      <div className="kpi-row">
        <article className="card kpi">
          <p className="kpi-label">전략</p>
          <p className="kpi-value mono" data-testid="kpi-strategies">
            <StatValue isError={strategyStatus.isError} isPending={strategyStatus.isPending}>
              {strategyCount}
            </StatValue>
          </p>
          <p className="kpi-foot">아카이브 제외 등록 전략 수입니다.</p>
        </article>

        <article className="card kpi">
          <p className="kpi-label">백테스트</p>
          <p className="kpi-value mono" data-testid="kpi-backtests">
            <StatValue isError={backtestStatus.isError} isPending={backtestStatus.isPending}>
              {backtestTotal}
            </StatValue>
          </p>
          <p className="kpi-foot">바 단위 이벤트 루프 엔진으로 실행합니다.</p>
        </article>

        <article className="card kpi">
          <p className="kpi-label">
            {pnlIncomplete ? "데모 손익 · 알려진 소계" : "데모 실현 손익 · 합산"}
          </p>
          {/* 형제 KPI 와 같은 규율(StatValue) — 세션 목록/집계 조회가 실패·미수신이면
              합산 손익을 성공-0 처럼 그리지 않는다. 손익은 목록(어떤 세션인지)과 세션별
              state(합산 대상)에 모두 의존하므로 두 쿼리 상태를 OR 로 본다. */}
          <p className={`kpi-value mono ${pnlToneClass}`} data-testid="kpi-pnl">
            <StatValue
              isError={sessionsStatus.isError || agg.isError}
              isPending={sessionsStatus.isPending || agg.isPending}
            >
              {formatSignedUsd(agg.totalRealizedPnl)}
            </StatValue>
          </p>
          {/* BL-424 — 내용을 **하나의 자식**으로 싼다. `.kpi-foot` 은 `display:flex` 라
              (globals.css, KITPORT 정본 구간) 여러 줄 산문을 직접 넣으면 텍스트 노드마다
              익명 flex item 이 생겨 좌우로 흩어지고 `<br />` 이 줄바꿈으로 작동하지 않는다.
              2026-08-09 375px 실측 — 「건의 실현 손익 합입니다.」와 「미실현(추정)」이
              본문 오른쪽에 붙어 한 덩어리로 뭉쳤다(BL-424 가 「밀착」이라 적은 그 모양).
              flex item 이 하나면 그 안은 보통의 인라인 흐름이라 `<br />` 이 되살아난다.
              ★`.kpi-foot` 자체는 못 고친다 — KITPORT 센티넬 안이라 무결성 가드가 막는다. */}
          <p className="kpi-foot">
            <span>
              {pnlIncomplete ? (
                <>
                  미정산 {agg.incompleteSessions}개 세션. 표시 금액은 알려진 주문 소계이며 전체 실현
                  손익이 아닙니다.
                </>
              ) : (
                <>USDT. 활성 세션이 보고한 실현 손익의 합입니다.</>
              )}
              <br />
              미실현(추정) <UnrealizedPnlEstimateText sessions={activeSessions} />
              {/* BL-458 — 이 합계의 신뢰 등급. 채워진 세션 중 하나라도 소계를 안
                  보고하면 집계가 null 이라 아무것도 그리지 않는다 — 반쪽 분할을
                  전체인 것처럼 보여주지 않는다. */}
              {agg.confirmedRealizedPnl != null && agg.estimatedRealizedPnl != null ? (
                <>
                  <br />이 중 {ORDER_REALIZED_PNL_SOURCE_LABEL.confirmed}{" "}
                  {formatSignedUsd(agg.confirmedRealizedPnl)} ·{" "}
                  {ORDER_REALIZED_PNL_SOURCE_LABEL.estimated}{" "}
                  {formatSignedUsd(agg.estimatedRealizedPnl)} 입니다.{" "}
                  {ORDER_REALIZED_PNL_SOURCE_HINT.estimated}.
                </>
              ) : null}
            </span>
          </p>
        </article>

        <article className="card kpi">
          <p className="kpi-label">활성 세션</p>
          <p className="kpi-value mono" data-testid="kpi-sessions">
            <StatValue isError={sessionsStatus.isError} isPending={sessionsStatus.isPending}>
              {activeSessions.length}
            </StatValue>
          </p>
          <p className="kpi-foot">지금 거래를 돌리고 있는 라이브 세션 수입니다.</p>
        </article>
      </div>
    </section>
  );
}

// WS ticker 구독을 이 텍스트 하나에 가둔다 — 틱마다 재렌더되는 범위는 이 leaf 뿐이다.
function UnrealizedPnlEstimateText({ sessions }: { sessions: readonly LiveSession[] }) {
  const unrealized = useUnrealizedPnlEstimate(sessions);
  return unrealized.total === null ? "—" : formatSignedUsd(unrealized.total);
}
