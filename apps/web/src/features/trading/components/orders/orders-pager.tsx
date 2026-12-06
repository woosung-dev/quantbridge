"use client";

// 주문 원장 페이저 — orders-blotter.tsx 에서 분리한 순수 표현 컴포넌트.
// ★setPage 는 부모의 useState setter 를 그대로 받는다. 이전·다음 버튼의 함수형 updater 는
//   safePage 가 아니라 raw page 를 기준으로 계산한다 — 폴링으로 목록이 줄어 page > safePage 일 때도
//   분리 전과 같은 결과를 내려면 이 의미론을 바꾸지 않는다.

import type { Dispatch, SetStateAction } from "react";

export function OrdersPager({
  filteredCount,
  pageStart,
  pageSize,
  safePage,
  pageCount,
  setPage,
}: {
  filteredCount: number;
  pageStart: number;
  pageSize: number;
  safePage: number;
  pageCount: number;
  setPage: Dispatch<SetStateAction<number>>;
}) {
  return (
    <div className="pager">
      <span>
        {filteredCount}건 중 {filteredCount === 0 ? 0 : pageStart + 1}번부터{" "}
        {Math.min(pageStart + pageSize, filteredCount)}번까지
      </span>
      <span className="pager-nums">
        <button
          className="pg"
          type="button"
          aria-label="이전 페이지"
          disabled={safePage === 0}
          onClick={() => setPage((p) => Math.max(0, p - 1))}
        >
          ‹
        </button>
        {Array.from({ length: pageCount }, (_, page) => page + 1).map((pageNumber) => (
          <button
            key={pageNumber}
            className={`pg${pageNumber - 1 === safePage ? " active" : ""}`}
            type="button"
            aria-current={pageNumber - 1 === safePage ? "page" : undefined}
            onClick={() => setPage(pageNumber - 1)}
          >
            {pageNumber}
          </button>
        ))}
        <button
          className="pg"
          type="button"
          aria-label="다음 페이지"
          disabled={safePage >= pageCount - 1}
          onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
        >
          ›
        </button>
      </span>
    </div>
  );
}
