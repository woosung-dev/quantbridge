import { describe, expect, it } from "vitest";

import {
  buildResultSummary,
  formatSignedPercent,
  toCalculatedDays,
  toPeriodDays,
  type ResultSummaryInput,
} from "../result-summary";

const SAMPLE_NOTE = "샘플 전략은 사용법을 보여 주기 위한 것이라 성과가 좋도록 고른 것이 아닙니다.";

const BASE: ResultSummaryInput = {
  totalReturn: -0.0002,
  winRate: 0.25,
  completedTrades: 8,
  openTrades: 0,
  periodDays: 30,
};

function build(overrides: Partial<ResultSummaryInput> = {}): string | null {
  return buildResultSummary({ ...BASE, ...overrides });
}

describe("buildResultSummary", () => {
  it("기간·승수·수익률을 한 문장으로 풀고 샘플의 목적을 밝힌다", () => {
    expect(build()).toBe(
      `30일 동안 거래를 8번 마쳐 2번 이겼고, 초기 자본 대비 거의 본전(-0.02%)입니다. ${SAMPLE_NOTE}`,
    );
  });

  it("기간을 모르면 기간 문구를 넣지 않는다", () => {
    const text = build({ periodDays: null });
    expect(text).toMatch(/^거래를 8번 마쳐/);
    expect(text).not.toContain("일 동안");
  });

  it.each([
    [0, "거의 본전(+0.00%)"],
    [0.0004, "거의 본전(+0.04%)"],
    [-0.0004, "거의 본전(-0.04%)"],
    [0.0005, "+0.05% 이익"],
    [-0.0005, "-0.05% 손실"],
    // 화면에 0.05% 로 찍히는 값은 판정도 0.05% 로 한다.
    [0.000496, "+0.05% 이익"],
    // 자본 10% 씩 8번 거래해 약 42 USDT 를 잃은 실행 — 본전이라 부르지 않는다.
    [-0.0042, "-0.42% 손실"],
    [1.274, "+127.40% 이익"],
    [-0.9967, "-99.67% 손실"],
  ])("수익률 %s 은 「%s」로 읽는다", (totalReturn, expected) => {
    expect(build({ totalReturn })).toContain(`초기 자본 대비 ${expected}입니다.`);
  });

  it("한 번도 못 이긴 경우와 모두 이긴 경우", () => {
    expect(build({ winRate: 0 })).toContain("거래를 8번 마쳐 한 번도 이기지 못했고,");
    expect(build({ winRate: 1 })).toContain("거래를 8번 마쳐 8번 이겼고,");
  });

  it("반올림된 승률 문자열에서도 승수를 복원한다", () => {
    expect(build({ winRate: 0.166667, completedTrades: 12 })).toContain("12번 마쳐 2번 이겼고");
  });

  it("승률 × 거래 수가 정수가 아니면 승수를 지어내지 않고 승률만 말한다", () => {
    const text = build({ winRate: 0.166667, completedTrades: 13 });
    expect(text).toContain("거래를 13번 마쳐 승률은 16.67%이고,");
    expect(text).not.toContain("이겼고");
  });

  it("승률을 모르면 승패를 말하지 않는다", () => {
    const text = build({ winRate: null });
    expect(text).toContain("거래를 8번 마쳤고,");
    expect(text).not.toMatch(/이겼|이기지|승률/);
  });

  it("거래가 0건이면 승패도 본전도 말하지 않는다 (BE 는 win_rate 를 0 으로 준다)", () => {
    expect(build({ totalReturn: 0, winRate: 0, completedTrades: 0 })).toBe(
      `30일 동안 거래가 한 번도 없어 성과를 판단할 수 없습니다. ${SAMPLE_NOTE}`,
    );
  });

  it("미청산만 있으면 끝난 거래가 없다고 말하고 평가손익 포함을 밝힌다", () => {
    const text = build({ totalReturn: 0.012, winRate: 0, completedTrades: 0, openTrades: 1 });
    expect(text).toContain("30일 동안 끝난 거래가 아직 없고, 초기 자본 대비 +1.20% 이익입니다.");
    expect(text).toContain("미청산) 거래 1건의 평가손익도 들어 있습니다.");
    expect(text).not.toMatch(/이겼|이기지/);
  });

  it("미청산이 있을 때만 평가손익 문장을 붙인다", () => {
    expect(build({ openTrades: 2 })).toContain(
      "총 수익률에는 아직 끝나지 않은(미청산) 거래 2건의 평가손익도 들어 있습니다.",
    );
    expect(build({ openTrades: 0 })).not.toContain("미청산");
  });

  it("수익률이나 거래 수를 모르면 문장을 만들지 않는다", () => {
    expect(build({ totalReturn: null })).toBeNull();
    expect(build({ completedTrades: null })).toBeNull();
  });
});

describe("toPeriodDays", () => {
  it("시작·종료 시각을 일수로 바꾼다", () => {
    expect(toPeriodDays("2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z")).toBe(30);
  });

  it.each([
    [undefined, undefined],
    [null, "2026-12-01T00:00:00Z"],
    ["날짜 아님", "2026-12-01T00:00:00Z"],
    ["2026-12-01T00:00:00Z", "2026-12-01T06:00:00Z"],
    ["2026-12-01T00:00:00Z", "2026-11-01T00:00:00Z"],
  ])("%s ~ %s 는 모르는 기간이다", (start, end) => {
    expect(toPeriodDays(start, end)).toBeNull();
  });
});

describe("toCalculatedDays", () => {
  // 온보딩 요청 시각은 봉 경계에 안 맞고(10:23:45), 실제 봉은 1시간 격자 위에 있다.
  const REQUEST = {
    period_start: "2026-11-01T10:23:45Z",
    period_end: "2026-12-01T10:23:45Z",
  };
  const FULL = {
    actual_start: "2026-11-01T11:00:00Z",
    actual_end: "2026-12-01T10:00:00Z",
    bar_count: 720,
    expected_bars: 720,
    missing_bars: 0,
  };

  it("누락 봉이 없고 실제 구간이 요청 구간과 같으면 일수를 준다", () => {
    expect(toCalculatedDays({ ...REQUEST, data_coverage: FULL })).toBe(30);
  });

  it.each([
    ["응답 없음", undefined],
    ["커버리지 필드 없음", REQUEST],
    ["커버리지 null", { ...REQUEST, data_coverage: null }],
    [
      "중간 봉 누락 — 양 끝은 같다",
      { ...REQUEST, data_coverage: { ...FULL, bar_count: 700, missing_bars: 20 } },
    ],
    [
      "안 닫힌 마지막 봉 1개 누락",
      {
        ...REQUEST,
        data_coverage: {
          ...FULL,
          actual_end: "2026-12-01T09:00:00Z",
          bar_count: 719,
          missing_bars: 1,
        },
      },
    ],
    [
      "실제 구간이 요청보다 짧다",
      { ...REQUEST, data_coverage: { ...FULL, actual_start: "2026-11-21T11:00:00Z" } },
    ],
    [
      "봉이 하나도 없다",
      { ...REQUEST, data_coverage: { ...FULL, actual_start: null, actual_end: null } },
    ],
  ])("%s이면 일수를 말하지 않는다", (_label, detail) => {
    expect(toCalculatedDays(detail)).toBeNull();
  });
});

describe("formatSignedPercent", () => {
  it("부호를 붙이고, 값이 없으면 빈 칸 표기를 쓴다", () => {
    expect(formatSignedPercent(1.274)).toBe("+127.40%");
    expect(formatSignedPercent(-0.0002)).toBe("-0.02%");
    expect(formatSignedPercent(null)).toBe("—");
  });
});
