// LandingFeatures (C 이식) — 6 기능 카드 + 섹션 헤더 + note 노출.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { EXCHANGE_SUPPORT } from "@/lib/marketing-canon";

import { LandingFeatures } from "../landing-features";

describe("LandingFeatures", () => {
  afterEach(() => {
    cleanup();
  });

  it("section id=features + 번호 아이브로우 없음 (BL-810)", () => {
    const { container } = render(<LandingFeatures />);
    expect(container.querySelector("#features")).not.toBeNull();
    expect(container.querySelector(".eyebrow .num")).toBeNull();
    expect(container.querySelector(".eyebrow")?.textContent).toBe("기능");
  });

  it("앵커로 이동해도 제목이 sticky 헤더에 가리지 않게 위쪽 여백을 예약한다", () => {
    const { container } = render(<LandingFeatures />);
    expect(container.querySelector("#features")).toHaveClass(
      "scroll-mt-[calc(var(--topbar-h)+16px)]",
    );
  });

  it("6개 기능 카드(.lp-feat) + 대표 타이틀 노출", () => {
    const [supportedExchange] = EXCHANGE_SUPPORT.filter(({ status }) => status === "supported");
    const { container } = render(<LandingFeatures />);
    expect(container.querySelectorAll(".lp-feat").length).toBe(6);
    expect(screen.getByText("Pine Script 파싱")).toBeInTheDocument();
    expect(screen.getByText("데모 트레이딩")).toBeInTheDocument();
    expect(
      screen.getByText(`${supportedExchange?.exchange} ${supportedExchange?.environment}`),
    ).toBeInTheDocument();
    expect(screen.getByText("리스크 가드와 Kill Switch")).toBeInTheDocument();
  });

  it("Pine 전체 거부 정책 문구 노출 (ADR-003)", () => {
    render(<LandingFeatures />);
    expect(
      screen.getByText(/미지원 함수가 하나라도 있으면 전체를 지원되지 않음/),
    ).toBeInTheDocument();
  });
});
