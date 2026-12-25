// webhook secret 임시 보관소 — TTL 만료 · 손상 값 · 전략 간 격리 · 구독 해제를 실제 sessionStorage 로 검증한다.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  cacheWebhookSecret,
  clearWebhookSecret,
  readWebhookSecret,
  subscribeWebhookSecret,
} from "@/features/strategy/webhook-secret-storage";

const STRATEGY_A = "strategy-a";
const STRATEGY_B = "strategy-b";
const KEY_A = "qb-webhook-secret-strategy-a";
const MINUTE_MS = 60_000;
const CACHED_AT = new Date("2026-07-24T00:00:00.000Z").getTime();

describe("webhook-secret-storage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(CACHED_AT);
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it("29분 59초까지는 평문을 주고 30분을 1ms 넘기면 null 과 함께 키를 지운다", () => {
    cacheWebhookSecret(STRATEGY_A, "plain-a");

    vi.setSystemTime(CACHED_AT + 29 * MINUTE_MS + 59_000);
    expect(readWebhookSecret(STRATEGY_A)).toBe("plain-a");
    expect(window.sessionStorage.getItem(KEY_A)).not.toBeNull();

    // 만료된 평문이 탭에 남으면 안 되므로 반환값과 저장소를 함께 본다.
    vi.setSystemTime(CACHED_AT + 30 * MINUTE_MS + 1);
    expect(readWebhookSecret(STRATEGY_A)).toBeNull();
    expect(window.sessionStorage.getItem(KEY_A)).toBeNull();
  });

  it("20분에 새 값으로 다시 캐시하면 31분에도 새 값을 준다", () => {
    cacheWebhookSecret(STRATEGY_A, "plain-old");

    vi.setSystemTime(CACHED_AT + 20 * MINUTE_MS);
    cacheWebhookSecret(STRATEGY_A, "plain-rotated");

    // 회전이 TTL 을 새로 시작하지 않으면 방금 발급한 secret 이 11분 만에 사라진다.
    vi.setSystemTime(CACHED_AT + 31 * MINUTE_MS);
    expect(readWebhookSecret(STRATEGY_A)).toBe("plain-rotated");
  });

  it("JSON 이 아닌 저장값은 던지지 않고 null 로 읽으며 키를 지운다", () => {
    window.sessionStorage.setItem(KEY_A, "{not-json");
    expect(window.sessionStorage.getItem(KEY_A)).toBe("{not-json");

    // 렌더 중 snapshot 으로 불리므로 예외가 새면 화면이 통째로 죽는다.
    expect(readWebhookSecret(STRATEGY_A)).toBeNull();
    expect(window.sessionStorage.getItem(KEY_A)).toBeNull();
  });

  it("전략 A 만 지우면 전략 B 의 평문은 그대로 남는다", () => {
    cacheWebhookSecret(STRATEGY_A, "plain-a");
    cacheWebhookSecret(STRATEGY_B, "plain-b");

    clearWebhookSecret(STRATEGY_A);

    expect(readWebhookSecret(STRATEGY_A)).toBeNull();
    expect(readWebhookSecret(STRATEGY_B)).toBe("plain-b");
  });

  it("구독을 해제하면 이후 캐시가 콜백을 부르지 않는다", () => {
    const callback = vi.fn();
    const unsubscribe = subscribeWebhookSecret(callback);
    // 구독이 실제로 걸렸음을 먼저 확인해야 해제 뒤의 침묵이 의미를 갖는다.
    cacheWebhookSecret(STRATEGY_A, "plain-1");
    expect(callback).toHaveBeenCalledTimes(1);

    unsubscribe();
    cacheWebhookSecret(STRATEGY_A, "plain-2");

    expect(callback).toHaveBeenCalledTimes(1);
    expect(readWebhookSecret(STRATEGY_A)).toBe("plain-2");
  });

  it("캐시는 sessionStorage 에만 쓰고 localStorage 에는 아무것도 남기지 않는다", () => {
    cacheWebhookSecret(STRATEGY_A, "plain-a");

    // 브라우저를 닫으면 평문이 사라진다는 보안 전제가 여기에 걸려 있다.
    expect(window.sessionStorage.getItem(KEY_A)).toContain("plain-a");
    expect(window.localStorage.length).toBe(0);
  });
});
