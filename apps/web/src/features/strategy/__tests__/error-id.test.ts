// 상관 ID 추출 — 서버 오류 본문이 약속한 모양이 아닐 때 화면이 죽거나 가짜 ID 를 보이지 않는지 검증한다.

import { describe, expect, it } from "vitest";

import { errorIdOf } from "@/features/strategy/error-id";
import { ApiError } from "@/lib/api-client";

function apiError(status: number, body: unknown) {
  return new ApiError(status, "x", `API ${status} /api/v1/strategies`, body);
}

describe("errorIdOf", () => {
  it("본문이 HTML 문자열인 502 는 던지지 않고 undefined 를 준다", () => {
    // 프록시 502 는 JSON 이 아니라 문자열 본문으로 온다. 문자열에 in 을 쓰면 TypeError 다.
    const error = apiError(502, "<html>Bad Gateway</html>");

    expect(() => errorIdOf(error)).not.toThrow();
    expect(errorIdOf(error)).toBeUndefined();
  });

  it.each<{ label: string; body: unknown }>([
    {
      label: "422 검증 오류 배열",
      body: { detail: [{ loc: ["body", "name"], msg: "Field required" }] },
    },
    { label: "error_id 없는 객체", body: { detail: { code: "x", detail: "생성 실패" } } },
    { label: "detail 이 null", body: { detail: null } },
  ])("error_id 가 없는 본문은 undefined 를 준다: $label", ({ body }) => {
    expect(errorIdOf(apiError(422, body))).toBeUndefined();
  });

  it("error_id 가 빈 문자열이거나 숫자면 undefined 를 준다", () => {
    const withErrorId = (errorId: unknown) =>
      apiError(502, { detail: { code: "x", detail: "생성 실패", error_id: errorId } });

    // 같은 모양에서 정상 ID 는 나온다 — 아래 undefined 가 값 때문임을 못 박는다.
    expect(errorIdOf(withErrorId("abc123def456"))).toBe("abc123def456");
    expect(errorIdOf(withErrorId(""))).toBeUndefined();
    expect(errorIdOf(withErrorId(123))).toBeUndefined();
  });
});
