// 보안 응답 헤더 계약 — `next.config.ts` 의 `headers()` 가 모든 경로에 거는 값을 직접 불러 확인한다.
// 실제 HTTP 응답에 실리는지는 재지 않는다(그것은 dev server·배포본의 `curl -I` 가 본다).
import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

async function siteWideHeader(key: string): Promise<string | undefined> {
  const rules = await nextConfig.headers?.();
  const siteWide = rules?.find((rule) => rule.source === "/(.*)");
  return siteWide?.headers.find((header) => header.key === key)?.value;
}

describe("next.config 보안 헤더", () => {
  it("기존 프레임 차단 헤더가 전 경로에 걸린다 (양성 대조)", async () => {
    expect(await siteWideHeader("X-Frame-Options")).toBe("DENY");
  });

  it("COOP 가 전 경로에 same-origin-allow-popups 로 걸린다", async () => {
    expect(await siteWideHeader("Cross-Origin-Opener-Policy")).toBe("same-origin-allow-popups");
  });
});
