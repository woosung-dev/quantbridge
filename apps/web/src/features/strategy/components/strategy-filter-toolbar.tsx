"use client";

// 전략 목록 "01 필터" 구획 — 검색(전략명·전략 ID)·심볼 필터·정렬 toolbar 와 필터 요약.
// 상태는 StrategyList 가 쥐고, 이 컴포넌트는 표현만 한다.

import type { ParseStatus } from "@/features/strategy/schemas";
import { STRATEGY_SORT_OPTIONS } from "@/features/strategy/sort";
import type { StrategyOrderBy } from "@/features/strategy/use-strategy-list-url-state";

export const SYMBOL_ALL = "all";

export function StrategyFilterToolbar({
  searchText,
  onSearchChange,
  symbolFilter,
  onSymbolChange,
  symbolOptions,
  orderBy,
  onSortChange,
  isFiltering,
  filteredCount,
  itemCount,
  counts,
}: {
  searchText: string;
  onSearchChange: (value: string) => void;
  symbolFilter: string;
  onSymbolChange: (value: string) => void;
  symbolOptions: readonly string[];
  orderBy: StrategyOrderBy;
  onSortChange: (orderBy: StrategyOrderBy) => void;
  isFiltering: boolean;
  filteredCount: number;
  itemCount: number;
  counts: Record<ParseStatus, number>;
}) {
  return (
    <section className="section" aria-label="전략 필터">
      <header className="section-head">
        <p className="eyebrow">
          <span className="num">01</span> 필터
        </p>
        <h2 className="section-title">전략 찾기</h2>
        <p className="section-desc">
          전략명이나 전략 ID 로 검색하고, 심볼과 정렬로 범위를 좁힙니다. 필터는 지금 페이지에 불러온
          목록에 적용됩니다.
        </p>
      </header>

      <div className="card">
        <div className="card-body">
          <div className="toolbar">
            <input
              className="input"
              type="text"
              value={searchText}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="전략명, 전략 ID 검색"
              aria-label="전략 검색"
              data-testid="strategy-search"
            />
            <select
              className="select"
              value={symbolFilter}
              onChange={(e) => onSymbolChange(e.target.value)}
              aria-label="심볼 필터"
              data-testid="strategy-symbol-filter"
            >
              <option value={SYMBOL_ALL}>심볼 전체</option>
              {symbolOptions.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>
            <select
              className="select"
              value={orderBy}
              onChange={(e) => onSortChange(e.target.value as StrategyOrderBy)}
              aria-label="정렬 기준"
              data-testid="strategy-sort"
            >
              {STRATEGY_SORT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <p className="filter-note" data-testid="strategy-filter-note">
            {isFiltering ? (
              <>
                <span>필터 적용 결과</span>
                <span>
                  <span className="mono">{filteredCount}</span>개 · 불러온{" "}
                  <span className="mono">{itemCount}</span>개 중
                </span>
              </>
            ) : (
              <>
                <span>필터를 적용하지 않았습니다. 지금 보이는 것은</span>
                <span>
                  <span className="mono">{itemCount}</span>개 · 변환 가능{" "}
                  <span className="mono">{counts.ok}</span> · 일부 미지원{" "}
                  <span className="mono">{counts.unsupported}</span> · 오류{" "}
                  <span className="mono">{counts.error}</span> 입니다.
                </span>
              </>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
