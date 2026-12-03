// 랜딩과 웨이트리스트의 로그인 전 서버 렌더 계약을 고정한다.
// 랜딩은 세션을 조회하지 않고(정적 프리렌더), 웨이트리스트는 이메일만 정규화한다.

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const landingSectionMocks = vi.hoisted(() => ({
  GeoBlockBanner: vi.fn(),
  LandingCta: vi.fn(),
  LandingFaq: vi.fn(),
  LandingFeatures: vi.fn(),
  LandingFooter: vi.fn(),
  LandingHero: vi.fn(),
  LandingHowItWorks: vi.fn(),
  LandingNav: vi.fn(),
  LandingPerformance: vi.fn(),
  LandingSupport: vi.fn(),
}));

const waitlistMocks = vi.hoisted(() => ({
  WaitlistFormCard: vi.fn(),
}));

vi.mock("@/lib/auth-server", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("@/components/geo-block-banner", () => ({
  GeoBlockBanner: () => {
    landingSectionMocks.GeoBlockBanner();
    return <span data-testid="landing-GeoBlockBanner" />;
  },
}));

vi.mock("@/features/marketing/components/landing-cta", () => ({
  LandingCta: () => {
    landingSectionMocks.LandingCta();
    return <span data-testid="landing-LandingCta" />;
  },
}));

vi.mock("@/features/marketing/components/landing-faq", () => ({
  LandingFaq: () => {
    landingSectionMocks.LandingFaq();
    return <span data-testid="landing-LandingFaq" />;
  },
}));

vi.mock("@/features/marketing/components/landing-features", () => ({
  LandingFeatures: () => {
    landingSectionMocks.LandingFeatures();
    return <span data-testid="landing-LandingFeatures" />;
  },
}));

vi.mock("@/features/marketing/components/landing-footer", () => ({
  LandingFooter: () => {
    landingSectionMocks.LandingFooter();
    return <span data-testid="landing-LandingFooter" />;
  },
}));

vi.mock("@/features/marketing/components/landing-hero", () => ({
  LandingHero: () => {
    landingSectionMocks.LandingHero();
    return <span data-testid="landing-LandingHero" />;
  },
}));

vi.mock("@/features/marketing/components/landing-how-it-works", () => ({
  LandingHowItWorks: () => {
    landingSectionMocks.LandingHowItWorks();
    return <span data-testid="landing-LandingHowItWorks" />;
  },
}));

vi.mock("@/features/marketing/components/landing-nav", () => ({
  LandingNav: () => {
    landingSectionMocks.LandingNav();
    return <span data-testid="landing-LandingNav" />;
  },
}));

vi.mock("@/features/marketing/components/landing-performance", () => ({
  LandingPerformance: () => {
    landingSectionMocks.LandingPerformance();
    return <span data-testid="landing-LandingPerformance" />;
  },
}));

vi.mock("@/features/marketing/components/landing-support", () => ({
  LandingSupport: () => {
    landingSectionMocks.LandingSupport();
    return <span data-testid="landing-LandingSupport" />;
  },
}));

vi.mock("@/components/exchange-support-table", () => ({
  ExchangeSupportTable: () => <span data-testid="waitlist-ExchangeSupportTable" />,
}));

vi.mock("@/features/waitlist/components/waitlist-faq", () => ({
  WaitlistFaq: () => <span data-testid="waitlist-WaitlistFaq" />,
}));

vi.mock("@/features/waitlist/components/waitlist-form-card", () => ({
  WaitlistFormCard: ({ defaultEmail }: { defaultEmail: string }) => {
    waitlistMocks.WaitlistFormCard(defaultEmail);
    return <span data-testid="waitlist-WaitlistFormCard" />;
  },
}));

vi.mock("@/features/waitlist/components/waitlist-header", () => ({
  WaitlistHeader: () => <span data-testid="waitlist-WaitlistHeader" />,
}));

vi.mock("@/features/waitlist/components/waitlist-hero", () => ({
  WaitlistHero: () => <span data-testid="waitlist-WaitlistHero" />,
}));

vi.mock("@/features/waitlist/components/waitlist-product", () => ({
  WaitlistProduct: () => <span data-testid="waitlist-WaitlistProduct" />,
}));

import * as LandingPageModule from "../page";
import LandingPage from "../page";
import WaitlistPage, { metadata as waitlistMetadata } from "../waitlist/page";
import { getServerSession } from "@/lib/auth-server";
import { redirect } from "next/navigation";

const mockedGetServerSession = vi.mocked(getServerSession);
const mockedRedirect = vi.mocked(redirect);

const LANDING_SECTION_NAMES = [
  "GeoBlockBanner",
  "LandingNav",
  "LandingHero",
  "LandingFeatures",
  "LandingHowItWorks",
  "LandingSupport",
  "LandingPerformance",
  "LandingFaq",
  "LandingCta",
  "LandingFooter",
] as const;

function renderLanding(): string {
  return renderToStaticMarkup(LandingPage());
}

async function renderWaitlist(searchParams: unknown): Promise<string> {
  const page = await WaitlistPage({
    searchParams: Promise.resolve(searchParams as { email?: string }),
  });
  return renderToStaticMarkup(page);
}

afterEach(() => vi.resetAllMocks());

describe("랜딩 페이지의 인증 전 서버 렌더", () => {
  // 로그인 사용자의 / → /strategies 는 proxy.ts 가 단독으로 맡는다(proxy-gate.test.ts).
  // 페이지가 세션을 조회하면 headers() 때문에 /가 정적 프리렌더에서 빠진다.
  it("세션을 조회하지 않고 동기적으로 렌더한다", () => {
    const page = LandingPage();

    expect(page).not.toBeInstanceOf(Promise);
    expect(mockedGetServerSession).not.toHaveBeenCalled();
    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it("랜딩을 렌더한다", () => {
    expect(renderLanding()).not.toBe("");
  });

  it("skip link 목적지 #main-content 를 가진다", () => {
    const html = renderLanding();

    expect(html).toContain('id="main-content"');
  });

  it("page.tsx 가 조립하는 모든 마케팅 섹션을 렌더한다", () => {
    renderLanding();

    for (const name of LANDING_SECTION_NAMES) {
      expect(landingSectionMocks[name]).toHaveBeenCalledOnce();
    }
  });

  it("제한 지역 안내용 GeoBlockBanner 를 렌더한다", () => {
    renderLanding();

    expect(landingSectionMocks.GeoBlockBanner).toHaveBeenCalledOnce();
  });
});

describe("웨이트리스트 이메일 프리필", () => {
  it("단일 email 쿼리를 WaitlistFormCard 로 그대로 전달한다", async () => {
    await renderWaitlist({ email: "a@b.co" });

    expect(waitlistMocks.WaitlistFormCard).toHaveBeenCalledOnce();
    expect(waitlistMocks.WaitlistFormCard).toHaveBeenCalledWith("a@b.co");
  });

  it.each([
    ["email 값 undefined", { email: undefined }],
    ["배열", { email: ["a@b.co"] }],
    ["email 키 없음", {}],
  ])("%s 입력은 빈 문자열로 정규화한다", async (_label, searchParams) => {
    await renderWaitlist(searchParams);

    expect(waitlistMocks.WaitlistFormCard).toHaveBeenCalledOnce();
    expect(waitlistMocks.WaitlistFormCard).toHaveBeenCalledWith("");
  });
});

describe("마케팅 페이지 메타데이터", () => {
  it("웨이트리스트 title·description 은 비어 있지 않고 랜딩은 metadata 를 내보내지 않는다", () => {
    expect(waitlistMetadata.title).toBeTruthy();
    expect(waitlistMetadata.description).toBeTruthy();

    // root layout title template 이 이미 브랜드명을 붙인다.
    // 랜딩이 title 을 내보내지 않아 "QuantBridge · QuantBridge" 중복을 막는다.
    expect(LandingPageModule).not.toHaveProperty("metadata");
  });
});
