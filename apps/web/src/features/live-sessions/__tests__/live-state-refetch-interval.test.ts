// liveStateRefetchInterval 회귀 테스트 — aggregate 팬아웃의 error 가드 누락(LESSON-004 위반) 수정 고정.

import { describe, expect, it } from "vitest";
import type { Query } from "@tanstack/react-query";

import {
  liveSessionEventsRefetchInterval,
  liveSessionPositionsQuery,
  liveSessionStateQuery,
  liveStateRefetchInterval,
} from "../hooks";
import type { LiveSessionPositions, LiveSignalEvent, LiveSignalState } from "../schemas";
import { LIVE_SESSION_LIST_REFETCH_MS, LIVE_SESSION_STATE_REFETCH_ACTIVE_MS } from "../utils";

function fakeQuery(status: "success" | "error"): Query<LiveSignalState | null, Error> {
  return { state: { status, data: undefined } } as unknown as Query<LiveSignalState | null, Error>;
}

function fakeEventsQuery(status: "success" | "error"): Query<{ items: LiveSignalEvent[] }, Error> {
  return { state: { status, data: undefined } } as unknown as Query<
    { items: LiveSignalEvent[] },
    Error
  >;
}

describe("liveStateRefetchInterval", () => {
  it("active 세션 — 정상 상태면 active 간격", () => {
    expect(liveStateRefetchInterval(true)(fakeQuery("success"))).toBe(
      LIVE_SESSION_STATE_REFETCH_ACTIVE_MS,
    );
  });

  it("종료 세션은 정상 상태여도 폴링하지 않는다", () => {
    expect(liveStateRefetchInterval(false)(fakeQuery("success"))).toBe(false);
  });

  it("error 상태 — active/idle 무관 폴링 중단 (LESSON-004)", () => {
    expect(liveStateRefetchInterval(true)(fakeQuery("error"))).toBe(false);
    expect(liveStateRefetchInterval(false)(fakeQuery("error"))).toBe(false);
  });

  it("종료 세션의 이벤트도 폴링하지 않는다", () => {
    expect(liveSessionEventsRefetchInterval(false)(fakeEventsQuery("success"))).toBe(false);
  });
});

// 단건 훅과 두 팬아웃이 소비하는 한 정의. 여기서 고정하면 세 소비자가 함께 고정된다.
describe("liveSessionStateQuery", () => {
  const getToken = async () => "jwt";

  it("polling 은 넘겨받은 isActive 를 따른다", () => {
    const active = liveSessionStateQuery("user-1", "s-1", true, getToken);
    const ended = liveSessionStateQuery("user-1", "s-1", false, getToken);

    expect(active.refetchInterval(fakeQuery("success"))).toBe(LIVE_SESSION_STATE_REFETCH_ACTIVE_MS);
    expect(ended.refetchInterval(fakeQuery("success"))).toBe(false);
  });

  it("queryKey 는 uid·sessionId 뿐이고 sessionId 가 없으면 빈 키 + 비활성이다", () => {
    expect(liveSessionStateQuery("user-1", "s-1", true, getToken)).toMatchObject({
      queryKey: ["live-sessions", "user-1", "state", "s-1"],
      enabled: true,
    });
    expect(liveSessionStateQuery("user-1", null, true, getToken)).toMatchObject({
      queryKey: ["live-sessions", "user-1", "state", ""],
      enabled: false,
    });
  });
});

// 단건 포지션 훅과 포지션 팬아웃이 소비하는 한 정의.
describe("liveSessionPositionsQuery", () => {
  const getToken = async () => "jwt";
  const fakePositionsQuery = (status: "success" | "error") =>
    ({ state: { status, data: undefined } }) as unknown as Query<LiveSessionPositions, Error>;

  it("queryKey 는 uid·sessionId 뿐이고 sessionId 가 없으면 빈 키 + 비활성이다", () => {
    expect(liveSessionPositionsQuery("user-1", "s-1", getToken)).toMatchObject({
      queryKey: ["live-sessions", "user-1", "positions", "s-1"],
      enabled: true,
    });
    expect(liveSessionPositionsQuery("user-1", null, getToken)).toMatchObject({
      queryKey: ["live-sessions", "user-1", "positions", ""],
      enabled: false,
    });
  });

  it("목록 간격으로 폴링하고 error 상태면 멈춘다 (LESSON-004)", () => {
    const { refetchInterval } = liveSessionPositionsQuery("user-1", "s-1", getToken);
    expect(refetchInterval(fakePositionsQuery("success"))).toBe(LIVE_SESSION_LIST_REFETCH_MS);
    expect(refetchInterval(fakePositionsQuery("error"))).toBe(false);
  });
});
