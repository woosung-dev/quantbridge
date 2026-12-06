"use client";

// 주문 원장 01 상태 필터 구획 — orders-blotter.tsx 에서 분리한 순수 표현 컴포넌트.
// 필터 상태와 건수 파생은 부모(OrdersBlotter)가 쥐고, 여기서는 그리기만 한다.

import {
  ORDER_FILTER_HINT,
  ORDER_LEDGER_COPY,
  ORDER_STATE_FILTER_LABEL,
  type OrderStateFilter,
} from "@/features/trading/labels";

const STATE_FILTERS: readonly OrderStateFilter[] = ["all", "filled", "open", "closed"];

export function OrdersStateFilter({
  filter,
  filterCounts,
  filteredCount,
  pageRowCount,
  onFilter,
}: {
  filter: OrderStateFilter;
  filterCounts: Record<OrderStateFilter, number>;
  filteredCount: number;
  pageRowCount: number;
  onFilter: (f: OrderStateFilter) => void;
}) {
  return (
    <section className="section" aria-label="상태 필터">
      <header className="section-head">
        <p className="eyebrow">
          <span className="num">01</span> {ORDER_LEDGER_COPY.filterEyebrow}
        </p>
        <h2 className="section-title">{ORDER_LEDGER_COPY.filterTitle}</h2>
        <p className="section-desc">{ORDER_LEDGER_COPY.filterDesc}</p>
      </header>

      <div className="card">
        <div className="card-body">
          {/* 탭이 아니라 상호배타 토글 — fieldset + aria-pressed (프로토타입 §3-6 교정). */}
          <fieldset className="tabs">
            <legend className="sr-only">주문 상태 필터</legend>
            {STATE_FILTERS.map((f) => {
              const active = f === filter;
              return (
                <button
                  key={f}
                  type="button"
                  className={`tab${active ? " active" : ""}`}
                  aria-pressed={active}
                  data-testid={`order-filter-${f}`}
                  onClick={() => onFilter(f)}
                >
                  {ORDER_STATE_FILTER_LABEL[f]} <span className="mono">{filterCounts[f]}</span>
                </button>
              );
            })}
          </fieldset>
          <p
            className="filter-state"
            role="status"
            aria-live="polite"
            data-testid="order-filter-state"
          >
            지금 보고 있는 상태는 <span className="mono">{ORDER_STATE_FILTER_LABEL[filter]}</span>{" "}
            입니다. 조건에 맞는 <span className="mono">{filteredCount}</span>건 가운데 이 페이지에
            실린 <span className="mono">{pageRowCount}</span>건이 아래 표에 보입니다.
          </p>
          <p className="filter-hint">{ORDER_FILTER_HINT.scope}</p>
          <p className="filter-hint">{ORDER_FILTER_HINT.navCount}</p>
        </div>
      </div>
    </section>
  );
}
