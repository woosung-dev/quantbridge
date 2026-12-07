import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AssumptionsCard } from "@/features/backtest/components/assumptions-card";

describe("AssumptionsCard (Sprint 37 BL-187a — 라벨 simplify + 레버리지/펀딩 row 제거)", () => {
  it("config 미제공 시 가정 default 표시 + 안내 문구 (수수료/슬리피지 만)", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    // 초기 자본 (default 마크 없음)
    expect(screen.getByText("10,000 USDT")).toBeInTheDocument();
    // 포지션 모델 = "1x · 롱/숏" (BL-187a)
    expect(screen.getByText("1x · 롱/숏")).toBeInTheDocument();
    // 수수료/슬리피지 default
    expect(screen.getByText("0.055%")).toBeInTheDocument();
    expect(screen.getByText("0.014%")).toBeInTheDocument();
    // BL-187a: 레버리지 / 펀딩비 row 제거
    expect(screen.queryByText("레버리지")).toBeNull();
    expect(screen.queryByText("펀딩비 반영")).toBeNull();
    // BE config 미응답 안내 (수수료 + 슬리피지 둘 다 default)
    expect(screen.getByTestId("assumptions-default-notice")).toHaveTextContent(/표준 가정값/);
  });

  it("초기 자본은 천단위 콤마 + USDT 포맷 (소수점 없음)", () => {
    render(<AssumptionsCard initialCapital={50000} />);
    expect(screen.getByText("50,000 USDT")).toBeInTheDocument();
  });

  it("config 일부 set 시 graceful upgrade — 나머지는 default", () => {
    render(<AssumptionsCard initialCapital={10000} config={{ fees: 0.0006, slippage: null }} />);
    // fees set → 0.060% (BL-603: 0.055% 를 살리려 소수 3자리로 넓혔다)
    expect(screen.getByText("0.060%")).toBeInTheDocument();
    // slippage null → default 0.014%
    expect(screen.getByText("0.014%")).toBeInTheDocument();
    // 일부만 default 이므로 안내 문구 없음
    expect(screen.queryByTestId("assumptions-default-notice")).not.toBeInTheDocument();
  });

  it("aria-label '백테스트 가정' a11y 적용", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    expect(screen.getByLabelText("백테스트 가정")).toBeInTheDocument();
  });

  // Sprint 37 BL-185 → BL-187a — 라벨 "Spot-equivalent" → "1x · 롱/숏".
  // 사용자 명시: "Spot" 단어 오해 회피 (롱/숏 모두 가능 명시).
  it("BL-187a: '포지션 모델' = '1x · 롱/숏' visible row", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    expect(screen.getByText("포지션 모델")).toBeInTheDocument();
    expect(screen.getByText("1x · 롱/숏")).toBeInTheDocument();
    // 이전 라벨 "Spot-equivalent" 제거 검증
    expect(screen.queryByText("Spot-equivalent")).toBeNull();
  });

  it("BL-187a: '포지션 모델' tooltip 에 롱/숏 명시 + BL-186 후속 안내", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    const modelDt = screen.getByText("포지션 모델").parentElement;
    // tooltip = title attribute
    expect(modelDt?.title ?? "").toMatch(/롱\s*\/\s*숏|롱과 숏/i);
    expect(modelDt?.title ?? "").toMatch(/BL-186|미반영|후속/i);
  });

  it("펀딩 반영 config 시 종목별 실제 정산 시각을 설명", () => {
    render(<AssumptionsCard initialCapital={10000} config={{ include_funding: true }} />);
    const modelDt = screen.getByText("포지션 모델").parentElement;
    expect(modelDt?.title).toContain("종목별 실제 정산 시각");
    expect(modelDt?.title).not.toContain("8시간");
  });

  it("Nx config 시 격리마진과 강제청산 가정을 표시한다", () => {
    render(
      <AssumptionsCard initialCapital={10000} config={{ leverage: 5, include_funding: true }} />,
    );

    expect(screen.getByText("5x · 롱/숏 · 격리마진")).toBeInTheDocument();
    const title = screen.getByText("포지션 모델").parentElement?.title;
    expect(title).toContain("강제청산 반영");
    expect(title).toContain("종목별 실제 정산 시각");
    expect(title).not.toContain("8시간");
  });

  it("BL-187a: 레버리지 / 펀딩비 row 완전 제거 (사용자 명시)", () => {
    render(
      <AssumptionsCard initialCapital={10000} config={{ leverage: 5, include_funding: false }} />,
    );
    // config 에 명시되어도 row 자체 미렌더 (BL-187a)
    expect(screen.queryByText("레버리지")).toBeNull();
    expect(screen.queryByText("펀딩비 반영")).toBeNull();
    expect(screen.queryByText(/5\.0x/)).toBeNull();
    expect(screen.queryByText("OFF")).toBeNull();
  });
});

describe("AssumptionsCard — C14 정직성 (총비용 + 가설적 고지 + 체결 가정)", () => {
  it("총 수수료 / 총 슬리피지 / 총 펀딩을 표시하고 펀딩 부호를 보존", () => {
    render(
      <AssumptionsCard
        initialCapital={10000}
        config={{ fees: 0.001, slippage: 0.0005 }}
        totalFees={12.5}
        totalSlippage={6.25}
        totalFunding={12.34}
      />,
    );
    expect(screen.getByText("총 수수료")).toBeInTheDocument();
    expect(screen.getByText("12.5 USDT")).toBeInTheDocument();
    expect(screen.getByText("총 슬리피지")).toBeInTheDocument();
    expect(screen.getByText("6.25 USDT")).toBeInTheDocument();
    expect(screen.getByText("총 펀딩")).toBeInTheDocument();
    expect(screen.getByText("12.34 USDT")).toBeInTheDocument();
  });

  it("totalFunding null 은 미렌더하고 음수 부호를 보존", () => {
    const { rerender } = render(<AssumptionsCard initialCapital={10000} totalFunding={null} />);
    expect(screen.queryByText("총 펀딩")).toBeNull();

    rerender(<AssumptionsCard initialCapital={10000} totalFunding={-5.6} />);
    expect(screen.getByText("-5.6 USDT")).toBeInTheDocument();
  });

  it("가설적 결과 고지 + 순(net) + 체결 가정 문구 상시 표시", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    const note = screen.getByTestId("backtest-honesty-note");
    expect(note).toHaveTextContent("가설적");
    expect(note).toHaveTextContent("net");
    expect(note).toHaveTextContent("종가");
  });

  it("다음 봉 시가 설정은 하단 체결 고지에도 같은 시점으로 표시한다", () => {
    render(<AssumptionsCard initialCapital={10000} config={{ fill_timing: "next_bar_open" }} />);
    expect(screen.getByText("다음 봉 시가 (TV 정합)")).toBeInTheDocument();
    const note = screen.getByTestId("backtest-honesty-note");
    expect(note).toHaveTextContent("시장가는 다음 봉 시가");
    expect(note).not.toHaveTextContent("시장가는 현재 봉 종가");
  });

  it("종가 기본값은 하단 체결 고지에도 같은 시점으로 표시한다", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    expect(screen.getByText("신호 봉 종가")).toBeInTheDocument();
    expect(screen.getByTestId("backtest-honesty-note")).toHaveTextContent("시장가는 신호 봉 종가");
  });

  it("총 펀딩 tooltip 은 관측 정산 근사와 완전성 한계를 밝히고 지급·수취를 구분한다", () => {
    render(<AssumptionsCard initialCapital={10000} totalFunding={-5.6} />);
    const title = screen.getByText("총 펀딩").parentElement?.title;
    expect(title).toContain("관측 정산 시각");
    expect(title).toContain("근사한 펀딩 순액");
    expect(title).toContain("양수 = 지급");
    expect(title).toContain("음수 = 수취");
    expect(title).toContain("데이터 완전성은 별도 확인");
    expect(title).not.toContain("8시간");
  });

  it("totalFees 미제공 시 총비용 row 미렌더 (구 백테스트 호환)", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    expect(screen.queryByText("총 수수료")).toBeNull();
  });
});

describe("AssumptionsCard — C6 정직성 (펀딩 비용 미반영 구간 고지)", () => {
  it("fundingDataIncomplete=true 시 펀딩 미반영 경고 렌더 (왜를 설명)", () => {
    render(<AssumptionsCard initialCapital={10000} fundingDataIncomplete />);
    const note = screen.getByTestId("backtest-funding-incomplete-note");
    expect(note).toBeInTheDocument();
    expect(note).toHaveTextContent("펀딩");
  });

  it("fundingDataIncomplete=false 시 경고 미렌더 (노출 없음 또는 완전 확인)", () => {
    render(<AssumptionsCard initialCapital={10000} fundingDataIncomplete={false} />);
    expect(screen.queryByTestId("backtest-funding-incomplete-note")).toBeNull();
  });

  it("fundingDataIncomplete 미제공(구 백테스트/펀딩 미반영) 시 경고 미렌더", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    expect(screen.queryByTestId("backtest-funding-incomplete-note")).toBeNull();
  });
});

describe("AssumptionsCard — 펀딩 완전성 tri-state", () => {
  it.each([null, undefined])("펀딩 설정이 켜졌고 완전성 %s 이면 미검증을 알린다", (flag) => {
    render(
      <AssumptionsCard
        initialCapital={10000}
        config={{ include_funding: true }}
        fundingDataIncomplete={flag}
      />,
    );
    expect(screen.getByTestId("backtest-funding-unverified-note")).toHaveTextContent(
      "완전성 미검증",
    );
    expect(screen.queryByTestId("backtest-funding-incomplete-note")).toBeNull();
  });

  it.each([0, -5.6])(
    "설정이 없어도 총 펀딩 %s 이 있고 완전성 null 이면 미검증을 알린다",
    (totalFunding) => {
      render(
        <AssumptionsCard
          initialCapital={10000}
          totalFunding={totalFunding}
          fundingDataIncomplete={null}
        />,
      );
      expect(screen.getByTestId("backtest-funding-unverified-note")).toHaveTextContent(
        "완전성 미검증",
      );
    },
  );

  it("총액 없는 legacy 결과는 실제 정산 계산을 완료했다고 단정하지 않는다", () => {
    render(
      <AssumptionsCard
        initialCapital={10000}
        config={{ include_funding: true }}
        totalFunding={null}
        fundingDataIncomplete={null}
      />,
    );
    const note = screen.getByTestId("backtest-funding-unverified-note");
    expect(note).toHaveTextContent("총액이 없어 실제 정산 반영 여부를 확인할 수 없습니다");
    expect(screen.queryByText("총 펀딩")).toBeNull();
  });

  it("확인된 false 는 펀딩 설정이 켜져도 미검증으로 다시 분류하지 않는다", () => {
    render(
      <AssumptionsCard
        initialCapital={10000}
        config={{ include_funding: true }}
        totalFunding={0}
        fundingDataIncomplete={false}
      />,
    );
    expect(screen.queryByTestId("backtest-funding-unverified-note")).toBeNull();
    expect(screen.queryByTestId("backtest-funding-incomplete-note")).toBeNull();
  });

  it("true 는 미반영 또는 불명 구간을 알리고 손익 영향 방향을 단정하지 않는다", () => {
    render(<AssumptionsCard initialCapital={10000} totalFunding={-5.6} fundingDataIncomplete />);
    const note = screen.getByTestId("backtest-funding-incomplete-note");
    expect(note).toHaveTextContent("미반영 또는 완전성 불명 구간");
    expect(note).toHaveTextContent("지급·수취");
    expect(note).not.toHaveTextContent(/최근 Bybit BTC\/ETH|가용 범위 밖|낙관 편향/);
    expect(screen.queryByTestId("backtest-funding-unverified-note")).toBeNull();
  });

  it.each([undefined, { include_funding: false }])(
    "펀딩 설정·총액 증거가 없으면 미검증 경고를 만들지 않는다: %j",
    (config) => {
      render(
        <AssumptionsCard
          initialCapital={10000}
          config={config}
          totalFunding={null}
          fundingDataIncomplete={null}
        />,
      );
      expect(screen.queryByTestId("backtest-funding-unverified-note")).toBeNull();
    },
  );
});

describe("AssumptionsCard — 엔진 경고 (2026-08-15 surface-truth · U8)", () => {
  // 서버는 이 값을 **계산하고 있었는데** 아무도 받지 않았다. 엔진 주석이 스스로
  // 「사용자가 silent success 받지 않도록 노출」이라 적어 뒀는데 소비자가 0건이었다.
  const LIMIT_WARNING =
    "strategy.entry('L'): 지정가 진입은 **백테스트에서만** 지정가로 체결됩니다. " +
    "라이브 실행에서는 안전상 해당 진입을 차단합니다 " +
    "(엔진이 지정가 의도를 거래소 주문으로 표현하지 못합니다).";

  it("경고가 있으면 리포트 ⑨ 에 그대로 인쇄한다", () => {
    render(<AssumptionsCard initialCapital={10000} warnings={[LIMIT_WARNING]} />);

    const box = screen.getByTestId("backtest-engine-warnings");
    expect(box).toHaveTextContent("라이브 실행에서는 안전상 해당 진입을 차단합니다");
  });

  it("경고 여러 건을 모두 인쇄한다 — 첫 건만 보여주고 나머지를 숨기지 않는다", () => {
    render(
      <AssumptionsCard
        initialCapital={10000}
        warnings={["첫 번째 경고", "두 번째 경고", "세 번째 경고"]}
      />,
    );

    const box = screen.getByTestId("backtest-engine-warnings");
    expect(box).toHaveTextContent("첫 번째 경고");
    expect(box).toHaveTextContent("두 번째 경고");
    expect(box).toHaveTextContent("세 번째 경고");
  });

  // ★건수를 세지 않는다 (2026-08-15 적대 리뷰 P3) — 서버가 상한 초과 시 **합성 요약 한 줄**을
  //   배열 끝에 붙이므로, 배열 길이는 「엔진이 남긴 알림 수」가 아니다(60건 → 길이 51).
  it("잘림 요약 줄이 섞여도 거짓 건수를 주장하지 않는다", () => {
    const truncated = [
      ...Array.from({ length: 50 }, (_, i) => `경고 ${i}`),
      "… 서로 다른 경고 10건이 더 있습니다 (표시 상한 50건)",
    ];
    render(<AssumptionsCard initialCapital={10000} warnings={truncated} />);

    const box = screen.getByTestId("backtest-engine-warnings");
    expect(box).not.toHaveTextContent("51건입니다");
    // 잘렸다는 사실은 서버가 붙인 마지막 줄이 스스로 말한다.
    expect(box).toHaveTextContent("10건이 더 있습니다");
  });

  // ★음성 대조 3종 — 이게 없으면 「항상 경고 상자 그리기」로도 위 둘이 통과한다(판별력 0).
  it("경고가 빈 배열이면 상자를 그리지 않는다", () => {
    render(<AssumptionsCard initialCapital={10000} warnings={[]} />);
    expect(screen.queryByTestId("backtest-engine-warnings")).toBeNull();
  });

  it("경고가 null(= 이 컬럼 이전 실행, 모른다)이면 상자를 그리지 않는다", () => {
    render(<AssumptionsCard initialCapital={10000} warnings={null} />);
    expect(screen.queryByTestId("backtest-engine-warnings")).toBeNull();
  });

  it("prop 자체가 없으면(구 호출부) 상자를 그리지 않는다", () => {
    render(<AssumptionsCard initialCapital={10000} />);
    expect(screen.queryByTestId("backtest-engine-warnings")).toBeNull();
  });
});

describe("AssumptionsCard 주문 크기 행 [BL-887]", () => {
  it("Pine 선언으로 돈 실행은 값과 출처를 한 행에 적는다", () => {
    render(
      <AssumptionsCard
        initialCapital={10000}
        config={{
          sizing: {
            source: "pine",
            qty_type: "strategy.percent_of_equity",
            qty_value: 20,
            live_position_size_pct: null,
          },
        }}
      />,
    );
    expect(screen.getByText("주문 크기")).toBeInTheDocument();
    expect(screen.getByText("20% · 자기자본 · Pine 지정")).toBeInTheDocument();
  });

  it("수동 입력·Live 미러·기본값도 출처를 적는다", () => {
    const { rerender } = render(
      <AssumptionsCard
        initialCapital={10000}
        config={{ sizing: { source: "form", qty_type: "strategy.cash", qty_value: 5000 } }}
      />,
    );
    expect(screen.getByText("5,000 USDT · 수동 입력")).toBeInTheDocument();

    rerender(
      <AssumptionsCard
        initialCapital={10000}
        config={{ sizing: { source: "live", live_position_size_pct: 30 } }}
      />,
    );
    expect(screen.getByText("30% · Live 미러")).toBeInTheDocument();

    rerender(
      <AssumptionsCard initialCapital={10000} config={{ sizing: { source: "fallback" } }} />,
    );
    expect(screen.getByText("1 수량 · 기본값")).toBeInTheDocument();
  });

  it("출처 기록이 없는 옛 실행은 「기록 없음」이다 — 기본값이라고 지어내지 않는다", () => {
    const { rerender } = render(
      <AssumptionsCard initialCapital={10000} config={{ fees: 0.0006, sizing: null }} />,
    );
    expect(screen.getByText("기록 없음")).toBeInTheDocument();

    rerender(<AssumptionsCard initialCapital={10000} />);
    expect(screen.getByText("기록 없음")).toBeInTheDocument();
  });
});
