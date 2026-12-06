"use client";

// 전략 목록의 URL 스칼라 상태 — parse_status 필터와 정렬(order_by·order)을 읽고 바꾼다.
// ★hooks.ts 에 두지 않는다. strategy-list.test.tsx 가 `@/features/strategy/hooks` 를
// { useStrategies } 하나로 통째 교체하므로, 거기 두면 테스트에서 undefined 가 된다.

import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { ParseStatusFilter } from "@/features/strategy/labels";
import type { StrategyListQuery } from "@/features/strategy/schemas";
import {
  STRATEGY_SORT_OPTIONS,
  buildStrategyListQuery,
  resolveStrategySort,
} from "@/features/strategy/sort";

// parse_status 필터 옵션. 수명주기 칩과 별개로 파싱 결과를 좁히는 실존 필드다.
export const STATUS_FILTERS: ReadonlyArray<{ id: ParseStatusFilter }> = [
  { id: "all" },
  { id: "ok" },
  { id: "unsupported" },
  { id: "error" },
];

export type StrategyOrderBy = NonNullable<StrategyListQuery["order_by"]>;

export function useStrategyListUrlState() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const statusParam = searchParams.get("parse_status") ?? "all";
  const activeStatus: ParseStatusFilter = STATUS_FILTERS.some((f) => f.id === statusParam)
    ? (statusParam as ParseStatusFilter)
    : "all";

  const orderByParam = searchParams.get("order_by");
  const orderParam = searchParams.get("order");
  const { order_by: orderBy } = resolveStrategySort(orderByParam, orderParam);

  // ★queryKey 는 페이지(Server Component)의 prefetch 키와 **같은 생성자**로 만든다.
  const query = useMemo(
    () => buildStrategyListQuery(orderByParam, orderParam),
    [orderByParam, orderParam],
  );

  const pushStatus = (id: ParseStatusFilter) => {
    const params = new URLSearchParams(searchParams.toString());
    if (id === "all") params.delete("parse_status");
    else params.set("parse_status", id);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  const pushSort = (nextOrderBy: StrategyOrderBy) => {
    const option = STRATEGY_SORT_OPTIONS.find((candidate) => candidate.id === nextOrderBy);
    if (!option) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("order_by", option.id);
    params.set("order", option.order);
    router.replace(`${pathname}?${params.toString()}`);
  };

  return { activeStatus, orderBy, query, pushStatus, pushSort };
}
