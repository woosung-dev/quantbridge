// 전략 목록 URL 정렬 옵션·정규화 + 목록 쿼리 생성 — 서버·클라이언트 공용 순수 모듈.
import type { StrategyListQuery } from "./schemas";

type StrategyOrderBy = NonNullable<StrategyListQuery["order_by"]>;
type StrategyOrder = NonNullable<StrategyListQuery["order"]>;

export const STRATEGY_PAGE_SIZE = 20;

export const STRATEGY_SORT_OPTIONS = [
  { id: "updated_at", order: "desc", label: "마지막 수정 순" },
  { id: "total_return", order: "desc", label: "수익률 높은 순" },
  { id: "sharpe_ratio", order: "desc", label: "샤프 높은 순" },
  { id: "name", order: "asc", label: "이름 순" },
] as const satisfies ReadonlyArray<{
  id: StrategyOrderBy;
  order: StrategyOrder;
  label: string;
}>;

export function resolveStrategySort(
  orderByParam: string | null | undefined,
  _orderParam: string | null | undefined,
): { order_by: StrategyOrderBy; order: StrategyOrder } {
  const { id: orderBy, order } =
    STRATEGY_SORT_OPTIONS.find(({ id }) => id === orderByParam) ?? STRATEGY_SORT_OPTIONS[0];

  return { order_by: orderBy, order };
}

/**
 * 목록 queryKey 와 요청 파라미터의 **유일한** 생성자 — 페이지(SSR prefetch)와 `StrategyList` 가 함께 부른다.
 *
 * ★키를 두 곳에서 각자 조립하지 않는 것이 요점이다 — 한쪽만 필드를 늘리면 hydrate 캐시가 조용히
 * 어긋나 같은 목록을 두 번 부른다(backtest 쪽 [BL-786] 과 같은 모양, `backtest/list-query.ts`).
 */
export function buildStrategyListQuery(
  orderByParam: string | null | undefined,
  orderParam: string | null | undefined,
): StrategyListQuery {
  return {
    limit: STRATEGY_PAGE_SIZE,
    offset: 0,
    is_archived: false,
    ...resolveStrategySort(orderByParam, orderParam),
  };
}
