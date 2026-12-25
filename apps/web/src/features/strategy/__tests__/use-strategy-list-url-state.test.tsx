// 전략 목록 URL 상태 훅 — 잘못된 필터 정규화와, 필터·정렬 변경이 서로의 파라미터를 지우지 않는지 검증한다.

import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

import { useStrategyListUrlState } from "@/features/strategy/use-strategy-list-url-state";

const replace = vi.fn();
let queryString = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/strategies",
  useSearchParams: () => new URLSearchParams(queryString),
}));

function renderUrlState(search: string) {
  queryString = search;
  return renderHook(() => useStrategyListUrlState()).result;
}

describe("useStrategyListUrlState", () => {
  afterEach(() => {
    queryString = "";
    replace.mockReset();
  });

  it("목록에 없는 parse_status 는 all 로 본다", () => {
    const result = renderUrlState("parse_status=bogus");
    expect(result.current.activeStatus).toBe("all");
  });

  it("parse_status 는 activeStatus 만 바꾸고 목록 쿼리는 기본값 그대로다", () => {
    const result = renderUrlState("parse_status=unsupported");

    expect(result.current.activeStatus).toBe("unsupported");
    // 필터가 쿼리에 섞이면 서버 prefetch 키와 어긋나 같은 목록을 두 번 부른다.
    expect(result.current.query).toEqual({
      limit: 20,
      offset: 0,
      is_archived: false,
      order_by: "updated_at",
      order: "desc",
    });
  });

  it("상태 필터를 걸어도 기존 정렬 파라미터를 유지한다", () => {
    const result = renderUrlState("order_by=name&order=asc");

    result.current.pushStatus("error");

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/strategies?order_by=name&order=asc&parse_status=error");
  });

  it("마지막 파라미터를 all 로 지우면 물음표 없는 경로로 바꾼다", () => {
    const result = renderUrlState("parse_status=ok");

    result.current.pushStatus("all");

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/strategies");
  });

  it("all 은 parse_status 만 지우고 정렬은 남긴다", () => {
    const result = renderUrlState("order_by=name&order=asc&parse_status=ok");

    result.current.pushStatus("all");

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/strategies?order_by=name&order=asc");
  });

  it("정렬을 바꾸면 그 옵션의 방향으로 덮고 상태 필터는 유지한다", () => {
    const result = renderUrlState("parse_status=ok&order_by=name&order=asc");

    result.current.pushSort("total_return");

    // 이전 정렬의 asc 가 남으면 주소가 실제 정렬(수익률 높은 순)과 다른 말을 한다.
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith(
      "/strategies?parse_status=ok&order_by=total_return&order=desc",
    );
  });
});
