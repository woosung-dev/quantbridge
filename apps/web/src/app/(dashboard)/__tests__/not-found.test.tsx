// 셸 안에서 그려지는 404 — `notFound()` 를 부른 대시보드 라우트의 화면은 셸의 `<main id="main-content">` 안에 들어간다.
// 화면만 따로 렌더하면 id 중복이 보이지 않는다. 그래서 「셸 + 404」를 함께 그려 잰다.

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("next/navigation", () => ({
  usePathname: () => "/strategies/abc/edit",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/features/realtime/realtime-bridge", () => ({ RealtimeBridge: () => null }));

import { DashboardShell } from "@/features/dashboard/components/dashboard-shell";

import DashboardNotFound from "../not-found";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("대시보드 셸 안의 404", () => {
  it("skip link 목적지 #main-content 는 셸의 main 하나뿐이다", () => {
    // 응답이 오지 않는 백엔드 — 사이드바 배지 조회가 네트워크로 나가지 않게 한다.
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <DashboardShell>
          <DashboardNotFound />
        </DashboardShell>
      </QueryClientProvider>,
    );

    const targets = container.querySelectorAll("#main-content");
    expect(targets).toHaveLength(1);
    expect(container.querySelectorAll("main")).toHaveLength(1);
    // 404 본문이 실제로 셸 안에 그려졌는지 — 빈 화면이면 위 단언은 항상 참이다.
    expect(targets[0]).toContainElement(screen.getByTestId("not-found-state"));
  });
});
