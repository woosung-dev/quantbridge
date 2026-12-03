// 랜딩 페이지 (/) — C 디자인 언어 이식. 인증 사용자의 /strategies redirect 는 proxy.ts 가 맡는다.
// 여기서 세션을 조회하면 headers() 때문에 / 가 정적 프리렌더에서 빠진다.
// screen-14-landing.html 6섹션 구조: 히어로 → 기능 → 작동 방식 → 지원 현황 → 성능 → FAQ → 시작.
import { GeoBlockBanner } from "@/components/geo-block-banner";

import { LandingCta } from "@/features/marketing/components/landing-cta";
import { LandingFaq } from "@/features/marketing/components/landing-faq";
import { LandingFeatures } from "@/features/marketing/components/landing-features";
import { LandingFooter } from "@/features/marketing/components/landing-footer";
import { LandingHero } from "@/features/marketing/components/landing-hero";
import { LandingHowItWorks } from "@/features/marketing/components/landing-how-it-works";
import { LandingNav } from "@/features/marketing/components/landing-nav";
import { LandingPerformance } from "@/features/marketing/components/landing-performance";
import { LandingSupport } from "@/features/marketing/components/landing-support";

export default function LandingPage() {
  return (
    <div className="lp-page">
      <GeoBlockBanner />
      <LandingNav />
      <main id="main-content">
        <div className="page">
          <LandingHero />
          <LandingFeatures />
          <LandingHowItWorks />
          <LandingSupport />
          <LandingPerformance />
          <LandingFaq />
          <LandingCta />
          <LandingFooter />
        </div>
      </main>
    </div>
  );
}
