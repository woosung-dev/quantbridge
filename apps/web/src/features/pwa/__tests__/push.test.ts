// Push API 접착층 — 지원 판정 · VAPID 키 디코딩 · 등록 본문 · 구독 해제 (pwa.md §2.7).
// jsdom 에는 serviceWorker·PushManager·Notification 이 없다 → 테스트마다 최소 스텁을 깐다.
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

import { deletePushSubscription } from "../api";
import {
  base64UrlToBytes,
  getDeviceSubscription,
  isPushSupported,
  toSubscriptionRequest,
  unsubscribeDevice,
  unsubscribeThisDevice,
} from "../push";
import { CreatePushSubscriptionRequestSchema } from "../schemas";

vi.mock("../api", () => ({ deletePushSubscription: vi.fn() }));

const deletePushSubscriptionMock = vi.mocked(deletePushSubscription);

const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";
const KEYS = { p256dh: "p", auth: "a" };

function makeSubscription(json: PushSubscriptionJSON = { endpoint: ENDPOINT, keys: KEYS }) {
  const unsubscribe = vi.fn(async () => true);
  const subscription = {
    endpoint: ENDPOINT,
    toJSON: () => json,
    unsubscribe,
  } as unknown as PushSubscription;
  return { subscription, unsubscribe };
}

function stubPushSupport(registration?: {
  pushManager: { getSubscription: () => Promise<PushSubscription | null> };
}) {
  const getRegistration = vi.fn(async () => registration);
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration },
  });
  vi.stubGlobal("PushManager", function PushManager() {});
  vi.stubGlobal("Notification", function Notification() {});
  return { getRegistration };
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
  vi.restoreAllMocks();
  deletePushSubscriptionMock.mockReset();
});

describe("isPushSupported · getDeviceSubscription", () => {
  it.each([
    { missing: "serviceWorker", owner: () => navigator },
    { missing: "PushManager", owner: () => window },
    { missing: "Notification", owner: () => window },
  ])("$missing 하나만 없어도 미지원이다", ({ missing, owner }) => {
    stubPushSupport();
    // 양성 대조 — 셋 다 있으면 지원이다. 아래 false 가 이 한 가지 때문임을 보인다.
    expect(isPushSupported()).toBe(true);

    Reflect.deleteProperty(owner(), missing);

    expect(isPushSupported()).toBe(false);
  });

  it("서비스 워커가 아직 등록되지 않았으면 throw 없이 null 이다", async () => {
    const { getRegistration } = stubPushSupport(undefined);

    await expect(getDeviceSubscription()).resolves.toBeNull();
    expect(getRegistration).toHaveBeenCalledWith("/");
  });
});

describe("base64UrlToBytes", () => {
  it("base64url 전용 문자 '-' 와 '_' 를 '+' 와 '/' 로 읽는다", () => {
    // 6비트 값 62·63·62·63 → 11111011 11111111 10111111.
    expect(Array.from(base64UrlToBytes("-_-_"))).toEqual([251, 255, 191]);
  });

  it("패딩이 1자·2자 빠진 길이도 디코딩한다", () => {
    // VAPID 공개 키(65바이트)는 패딩 없이 온다.
    expect(Array.from(base64UrlToBytes("AQI"))).toEqual([1, 2]);
    expect(Array.from(base64UrlToBytes("BA"))).toEqual([4]);
  });
});

describe("toSubscriptionRequest", () => {
  it("toJSON() 에 endpoint 가 없으면 subscription.endpoint 를 싣는다", () => {
    const { subscription } = makeSubscription({ keys: KEYS });

    expect(toSubscriptionRequest(subscription).endpoint).toBe(ENDPOINT);
  });

  it("600자 userAgent 는 앞 512자만 실어 스키마 상한을 지킨다", () => {
    // 앞뒤 글자를 다르게 둬야 「뒤 512자」로 잘못 잘라도 드러난다.
    const head = "A".repeat(512);
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(head + "B".repeat(88));
    const { subscription } = makeSubscription();

    const body = toSubscriptionRequest(subscription);

    expect(body.user_agent).toBe(head);
    expect(CreatePushSubscriptionRequestSchema.safeParse(body).success).toBe(true);
  });

  it("toJSON() 에 keys 가 없으면 본문을 돌려주지 않고 keys 를 지목해 throw 한다", () => {
    // 키 없는 구독은 서버가 암호화할 수 없다 — 등록하면 알림이 안 오는 행만 남는다.
    const { subscription } = makeSubscription({ endpoint: ENDPOINT });

    expect(() => toSubscriptionRequest(subscription)).toThrow(
      expect.objectContaining({
        name: "ZodError",
        issues: [expect.objectContaining({ code: "invalid_type", path: ["keys"] })],
      }),
    );
  });
});

describe("unsubscribeDevice", () => {
  it("DELETE 가 404 면 이미 없는 행이라 성공으로 치고, 기기 구독은 한 번 끊는다", async () => {
    deletePushSubscriptionMock.mockRejectedValueOnce(
      new ApiError(404, "push_subscription_not_found", "API 404"),
    );
    const { subscription, unsubscribe } = makeSubscription();

    await expect(unsubscribeDevice(subscription, "jwt")).resolves.toBeUndefined();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(deletePushSubscriptionMock).toHaveBeenCalledWith(ENDPOINT, "jwt");
  });

  it("DELETE 가 500 이면 그 ApiError 를 그대로 던진다", async () => {
    // 삼키면 서버 행이 남았는데 화면은 「꺼짐」이라고 말한다.
    const error = new ApiError(500, "unknown_error", "API 500");
    deletePushSubscriptionMock.mockRejectedValueOnce(error);
    const { subscription } = makeSubscription();

    await expect(unsubscribeDevice(subscription, "jwt")).rejects.toBe(error);
  });

  it("DELETE 가 네트워크 오류면 그 오류를 그대로 던진다", async () => {
    // ApiError 가 아니라 status 가 없다 — 404 판정에 걸리면 안 된다.
    const error = new TypeError("Failed to fetch");
    deletePushSubscriptionMock.mockRejectedValueOnce(error);
    const { subscription } = makeSubscription();

    await expect(unsubscribeDevice(subscription, "jwt")).rejects.toBe(error);
  });
});

describe("unsubscribeThisDevice", () => {
  it("푸시 미지원 브라우저에서는 토큰도 DELETE 도 부르지 않고 끝난다", async () => {
    // 구독이 잡히는 상태로 둬야 0회가 지원 판정 덕분임이 드러난다.
    const { subscription } = makeSubscription();
    stubPushSupport({ pushManager: { getSubscription: async () => subscription } });
    Reflect.deleteProperty(window, "PushManager");
    const getToken = vi.fn(async () => "jwt");

    await expect(unsubscribeThisDevice(getToken)).resolves.toBeUndefined();

    expect(getToken).toHaveBeenCalledTimes(0);
    expect(deletePushSubscriptionMock).toHaveBeenCalledTimes(0);
  });

  it("지원하지만 이 기기에 구독이 없으면 토큰도 DELETE 도 부르지 않는다", async () => {
    const getSubscription = vi.fn(async () => null);
    stubPushSupport({ pushManager: { getSubscription } });
    const getToken = vi.fn(async () => "jwt");

    await unsubscribeThisDevice(getToken);

    // 구독 조회까지는 갔다 — 지원 판정에서 일찍 끝난 0회가 아니다.
    expect(getSubscription).toHaveBeenCalledTimes(1);
    expect(getToken).toHaveBeenCalledTimes(0);
    expect(deletePushSubscriptionMock).toHaveBeenCalledTimes(0);
  });
});
