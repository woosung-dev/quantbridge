"use client";

// 전략 목록 — C 디자인 언어 이식 (screen-06). latest_backtest projection으로 최근 수익률/MDD/샤프를
// 그리고, 서버가 내려주는 파라미터 수·수명주기 칩(초안/검증됨/배포됨)을 함께 표시한다.
// 파싱 상태는 실존 필드 parse_status 를 필터 축으로 사용한다.
//
// screen-06 "01 필터" 구획 재도입 (W3-fix). 검색(전략명·전략 ID)·심볼 필터·정렬을 프로토타입의
// .toolbar/.input/.select 구조로 그린다. 검색·심볼·parse_status 필터는 현재 페이지에 적용하고,
// 정렬은 URL 스칼라를 통해 서버에 위임한다. 상태 select 는 실존 필드 parse_status 토글(role=group)이
// 이미 담당하므로 여기 재현하지 않는다.

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangleIcon, DownloadIcon, InboxIcon, PlusIcon, RefreshCwIcon } from "lucide-react";

import { PARSE_STATUS_FILTER_LABEL, STRATEGY_LIFECYCLE_LABEL } from "@/features/strategy/labels";
import { useStrategies } from "@/features/strategy/hooks";
import type { ParseStatus, StrategyListItem } from "@/features/strategy/schemas";
import {
  STATUS_FILTERS,
  useStrategyListUrlState,
} from "@/features/strategy/use-strategy-list-url-state";
import {
  SYMBOL_ALL,
  StrategyFilterToolbar,
} from "@/features/strategy/components/strategy-filter-toolbar";
import { StrategyTable } from "@/features/strategy/components/strategy-table";
import { formatDateTime } from "@/features/strategy/utils";
import { formatPercent } from "@/lib/format";
import { csvQuote, neutralizeCsvFormula } from "@/lib/csv";
import { describeSharpe } from "@/features/backtest/sharpe-convention";
import { StateBox } from "@/components/state-box";
import { StatValue } from "@/components/stat-value";
import { EMPTY_CELL } from "@/lib/labels";
import { describeApiError } from "@/lib/api-client";

const SKELETON_ROW_KEYS = ["row-1", "row-2", "row-3", "row-4", "row-5", "row-6"] as const;
const SKELETON_CELL_KEYS = [
  "cell-1",
  "cell-2",
  "cell-3",
  "cell-4",
  "cell-5",
  "cell-6",
  "cell-7",
  "cell-8",
  "cell-9",
  "cell-10",
] as const;
// 목록 조회 엔드포인트 — 에러 상태에 실제 경로를 노출한다 (프로토타입 state-code 관례).
const LIST_ENDPOINT = "GET /api/v1/strategies";

export function StrategyList() {
  const { activeStatus, orderBy, query, pushStatus, pushSort } = useStrategyListUrlState();

  // 검색·심볼은 클라이언트 로컬 상태로 두고, parse_status·정렬은 URL 스칼라로 유지한다.
  // hook query가 URL 정렬 축·방향을 포함하므로 queryKey와 서버 요청이 함께 바뀐다(H-2 정합).
  const [searchText, setSearchText] = useState("");
  const [symbolFilter, setSymbolFilter] = useState<string>(SYMBOL_ALL);

  const { data, isLoading, isError, error, refetch } = useStrategies(query);

  // useMemo dep 안정성을 위해 items reference 자체를 memoize (H-1 정합 — RQ data 직접 dep 금지).
  const items = useMemo<readonly StrategyListItem[]>(() => data?.items ?? [], [data?.items]);
  const total = data?.total ?? 0;
  const hasMorePages = total > items.length;
  const counts = useMemo(() => buildParseStatusCounts(items), [items]);

  // 심볼 필터 후보는 로드된 데이터에서 실측한다(프로토타입 하드코딩 BTC/ETH/SOL 대신 backed 값).
  const symbolOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of items) if (s.symbol) set.add(s.symbol);
    return Array.from(set).sort();
  }, [items]);

  // 필터 파이프라인 — parse_status → 검색(이름/ID) → 심볼. 정렬은 서버에서 처리한다.
  const filtered = useMemo<readonly StrategyListItem[]>(() => {
    const q = searchText.trim().toLowerCase();
    const matched = items.filter((s) => {
      if (activeStatus !== "all" && s.parse_status !== activeStatus) return false;
      if (symbolFilter !== SYMBOL_ALL && s.symbol !== symbolFilter) return false;
      if (q) {
        const haystack = `${s.name} ${s.id}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    return matched;
  }, [items, activeStatus, symbolFilter, searchText]);

  const isFiltering =
    activeStatus !== "all" || symbolFilter !== SYMBOL_ALL || searchText.trim() !== "";

  const resetFilters = () => {
    setSearchText("");
    setSymbolFilter(SYMBOL_ALL);
    pushStatus("all");
  };

  // 목록 CSV 내보내기 — 헤더는 렌더 중인 backed 열과 일치한다.
  // 지금 필터·정렬이 적용된 결과를 그대로 내보낸다.
  const handleExportCsv = () => {
    const csv = buildCsv(filtered);
    // Excel 한글 인코딩 보정용 UTF-8 BOM 접두.
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "strategies.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="page">
      {/* ===== 목록 헤더 카드 ===== */}
      <section className="card" aria-label="전략 목록 개요">
        <div className="report">
          <div>
            <h1 className="report-title">전략</h1>
            <div className="report-meta">
              <span className="chip">
                <StatValue isError={isError}>{total}개</StatValue>
              </span>
              <span className="chip accent">바 단위 이벤트 루프</span>
              <span className="chip">Bybit</span>
            </div>
          </div>
          <div className="report-actions">
            <button
              className="btn"
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              data-testid="strategy-export-csv"
            >
              <DownloadIcon aria-hidden="true" />
              목록 CSV 내보내기
            </button>
            <button className="btn" type="button" onClick={() => refetch()}>
              <RefreshCwIcon aria-hidden="true" />
              목록 새로고침
            </button>
            <Link className="btn btn-primary" href="/strategies/new">
              <PlusIcon aria-hidden="true" />새 전략
            </Link>
            <Link className="btn" href="/strategies/code">
              코드 전략
            </Link>
          </div>
        </div>
      </section>

      {/* ===== 01 필터 ===== */}
      <StrategyFilterToolbar
        searchText={searchText}
        onSearchChange={setSearchText}
        symbolFilter={symbolFilter}
        onSymbolChange={setSymbolFilter}
        symbolOptions={symbolOptions}
        orderBy={orderBy}
        onSortChange={pushSort}
        isFiltering={isFiltering}
        filteredCount={filtered.length}
        itemCount={items.length}
        counts={counts}
      />

      {/* ===== 02 목록 ===== */}
      <section className="section" aria-label="전략 목록">
        <header className="section-head">
          <p className="eyebrow">
            <span className="num">02</span> 목록
          </p>
          <h2 className="section-title">
            전략 <StatValue isError={isError}>{total}개</StatValue>
          </h2>
          <p className="section-desc">
            선택한 기준으로 서버에서 정렬합니다. 심볼과 주기는 그 전략에 저장된 기본값입니다.
          </p>
        </header>

        <div className="card">
          <div className="card-head">
            <div>
              <h3 className="card-title">전략 목록</h3>
              <p className="card-sub">
                {filtered.length}개 표시{hasMorePages ? ` · 전체 ${total}개 중` : ""}
              </p>
            </div>
            <div className="chart-head-actions">
              <fieldset className="tabs m-0 min-w-0" aria-label="파싱 상태 필터">
                {STATUS_FILTERS.map((f) => {
                  const active = f.id === activeStatus;
                  const isDisabled = hasMorePages && f.id !== "all";
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`tab${active ? " active" : ""}`}
                      aria-pressed={active}
                      aria-disabled={isDisabled || undefined}
                      disabled={isDisabled}
                      title={
                        isDisabled
                          ? "현재 페이지(20개)만 필터되므로 비활성화됩니다. Beta 에 서버 필터 추가 예정"
                          : undefined
                      }
                      data-testid={`strategy-filter-${f.id}`}
                      onClick={() => {
                        if (isDisabled) return;
                        pushStatus(f.id);
                      }}
                    >
                      {PARSE_STATUS_FILTER_LABEL[f.id]}
                    </button>
                  );
                })}
              </fieldset>
            </div>
          </div>

          {/* total 은 BE 전역 건수지만 상태 분해는 client-side counts 라 현재 페이지(≤20)만
              반영한다. 페이지가 더 있으면 '이 페이지 기준' 을 붙여 전역 집계로 오인하지 않게 한다. */}
          <p className="runs-summary">
            <span className="mono">
              <StatValue isError={isError}>{total}개</StatValue>
            </span>{" "}
            · {hasMorePages ? "이 페이지 기준 " : ""}
            변환 가능 <span className="mono">{counts.ok}</span> · 일부 미지원{" "}
            <span className="mono">{counts.unsupported}</span> · 오류{" "}
            <span className="mono">{counts.error}</span>
          </p>
          {hasMorePages ? (
            <p className="runs-summary" data-testid="strategy-filter-notice">
              정렬은 서버에서 전체 전략에 적용되며, 필터는 현재 페이지(20개)에만 적용됩니다.
            </p>
          ) : null}
          {isLoading ? (
            <ListSkeleton />
          ) : isError ? (
            <div className="card-body">
              <StateBox
                tone="failed"
                testId="strategy-error"
                icon={<AlertTriangleIcon />}
                title="목록을 불러오지 못했습니다."
                body={
                  error
                    ? describeApiError(error)
                    : "네트워크 또는 서버 상태 일시적 오류일 수 있습니다."
                }
                code={LIST_ENDPOINT}
              >
                <button className="btn btn-ghost" type="button" onClick={() => refetch()}>
                  <RefreshCwIcon aria-hidden="true" />
                  다시 시도
                </button>
              </StateBox>
            </div>
          ) : filtered.length === 0 ? (
            <div className="card-body">
              <StateBox
                testId="strategy-empty"
                icon={<InboxIcon />}
                title={items.length === 0 ? "첫 전략을 등록하세요" : "조건에 맞는 전략이 없습니다"}
                body={
                  items.length === 0
                    ? "TradingView Pine Script 를 붙여넣으면 파싱 검사 후 전략으로 저장됩니다. 처음이라면 샘플 전략으로 5분 코스를 돌아볼 수 있습니다."
                    : "검색어나 필터를 바꾸거나 새 전략을 등록하세요."
                }
              >
                {items.length === 0 ? (
                  <>
                    <Link className="btn btn-primary btn-xs" href="/strategies/new">
                      새 전략 등록
                    </Link>
                    {/* 2026-09-06 d1 실사용 루프 — 온보딩 위저드에 도달할 링크가 앱 전체에
                        0건이었다(계측 실측). 이 자리에 두는 이유는 게이트가 items.length === 0
                        이라 전략을 가진 사용자에게는 구조적으로 안 보이기 때문이다 —
                        가입 리다이렉트만 두면 이탈 시 재방문 경로가 사라진다. */}
                    <Link className="btn btn-ghost btn-xs" href="/onboarding">
                      온보딩 5분 코스
                    </Link>
                  </>
                ) : (
                  <button className="btn btn-ghost btn-xs" type="button" onClick={resetFilters}>
                    필터 초기화
                  </button>
                )}
              </StateBox>
            </div>
          ) : (
            <StrategyTable rows={filtered} />
          )}
        </div>
      </section>
    </main>
  );
}

function buildParseStatusCounts(items: readonly StrategyListItem[]) {
  const result: Record<ParseStatus, number> = { ok: 0, unsupported: 0, error: 0 };
  for (const s of items) result[s.parse_status] += 1;
  return result;
}

// backed 열만 내보낸다 — 렌더 표와 열 구성이 같다.
function buildCsv(rows: readonly StrategyListItem[]): string {
  const header = [
    "전략명",
    "상태",
    "심볼 · 주기",
    "파라미터",
    "최근 수익률",
    "MDD",
    "샤프",
    "백테스트",
    "마지막 수정",
  ];
  const lines = [header.map(csvQuote).join(",")];
  for (const s of rows) {
    const lifecycleLabel = STRATEGY_LIFECYCLE_LABEL[s.lifecycle ?? "draft"].label;
    const symbolTf =
      s.symbol || s.timeframe ? `${s.symbol ?? ""} · ${s.timeframe ?? ""}`.trim() : "";
    lines.push(
      [
        neutralizeCsvFormula(s.name),
        lifecycleLabel,
        symbolTf,
        String(s.param_count ?? EMPTY_CELL),
        s.latest_backtest?.metrics?.total_return != null
          ? formatPercent(s.latest_backtest.metrics.total_return)
          : EMPTY_CELL,
        s.latest_backtest?.metrics?.max_drawdown != null
          ? formatPercent(s.latest_backtest.metrics.max_drawdown)
          : EMPTY_CELL,
        describeSharpe(
          s.latest_backtest?.metrics?.sharpe_convention,
          s.latest_backtest?.metrics?.sharpe_ratio,
        ).display,
        String(s.backtest_count ?? EMPTY_CELL),
        formatDateTime(s.updated_at),
      ]
        .map(csvQuote)
        .join(","),
    );
  }
  return lines.join("\r\n");
}

// 다음 페이지를 불러오는 동안의 스켈레톤 — 프로토타입 aria-busy tbody 관례 (.sk .sk-cell).
function ListSkeleton() {
  return (
    <div className="table-wrap" data-testid="strategy-skeleton" aria-hidden="true">
      <table className="trades runs-table">
        <tbody>
          {SKELETON_ROW_KEYS.map((rowKey) => (
            <tr key={rowKey}>
              {SKELETON_CELL_KEYS.map((cellKey) => (
                <td key={cellKey}>
                  <span className="sk sk-cell" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
