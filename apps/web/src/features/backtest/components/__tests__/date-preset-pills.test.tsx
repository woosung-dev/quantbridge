// 날짜 preset pills onSelect / range 계산 테스트 — Sprint 42-polish W4
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DatePresetPills,
  calcDateRange,
  type DatePreset,
} from "@/features/backtest/components/forms/date-preset-pills";

describe("DatePresetPills", () => {
  it("1Y 클릭 시 onSelect 가 1y 와 12개월 range 와 함께 호출됨", () => {
    const onSelect = vi.fn();
    render(<DatePresetPills value="6m" onSelect={onSelect} />);

    fireEvent.click(screen.getByTestId("date-preset-1y"));

    expect(onSelect).toHaveBeenCalledTimes(1);
    const firstCall = onSelect.mock.calls[0];
    if (!firstCall) throw new Error("onSelect call missing");
    const [preset, range] = firstCall;
    expect(preset).toBe("1y");
    expect(range).not.toBeNull();
    if (range) {
      // 12개월 차이 — 윤년 / 28일 월 변동 허용 365 ± 5일
      const start = new Date(`${range.startDate}T00:00:00Z`).getTime();
      const end = new Date(`${range.endDate}T00:00:00Z`).getTime();
      const days = (end - start) / (1000 * 60 * 60 * 24);
      expect(days).toBeGreaterThan(360);
      expect(days).toBeLessThan(370);
    }
  });

  it("active tab 은 aria-pressed=true 표시 (C 이식: 상호배타 토글)", () => {
    const onSelect = vi.fn();
    render(<DatePresetPills value="3m" onSelect={onSelect} />);

    expect(screen.getByTestId("date-preset-3m")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("date-preset-1m")).toHaveAttribute("aria-pressed", "false");
  });

  it("커스텀 클릭 시 range=null 전달", () => {
    const onSelect = vi.fn();
    render(<DatePresetPills value="1m" onSelect={onSelect} />);

    fireEvent.click(screen.getByTestId("date-preset-custom"));

    expect(onSelect).toHaveBeenCalledWith("custom", null);
  });

  // C 이식(W3-A) — active tab 에 프로토타입 .tab.active 클래스 적용 (inactive 는 .tab 만)
  it("active tab 만 active class 추가 (inactive 는 미적용)", () => {
    const onSelect = vi.fn();
    render(<DatePresetPills value="6m" onSelect={onSelect} />);

    expect(screen.getByTestId("date-preset-6m").className).toContain("active");
    expect(screen.getByTestId("date-preset-1m").className).not.toContain("active");
  });

  it("좁은 폭에서 버튼이 넘치지 않고 다음 줄로 내려간다", () => {
    // 대리 지표다. jsdom 은 레이아웃을 계산하지 않아 실제 넘침은 브라우저에서만 잴 수 있다.
    render(<DatePresetPills value="1m" onSelect={vi.fn()} />);
    expect(screen.getByTestId("date-preset-pills")).toHaveClass("flex-wrap");
  });

  it("calcDateRange — 1m 은 약 30일 range", () => {
    const range = calcDateRange("1m");
    expect(range).not.toBeNull();
    if (range) {
      const days =
        (new Date(`${range.endDate}T00:00:00Z`).getTime() -
          new Date(`${range.startDate}T00:00:00Z`).getTime()) /
        (1000 * 60 * 60 * 24);
      expect(days).toBeGreaterThan(27);
      expect(days).toBeLessThan(33);
    }
  });
});

// CI 러너가 UTC 면 로컬 달력으로 계산해도 결과가 맞는다. 그래서 시간대를 테스트 안에서 강제한다.
function setClock(timeZone: string, instant: string | number) {
  vi.stubEnv("TZ", timeZone);
  vi.useFakeTimers();
  vi.setSystemTime(instant);
}

function restoreClock() {
  vi.useRealTimers();
  vi.unstubAllEnvs();
}

describe("calcDateRange — UTC 달력", () => {
  afterEach(restoreClock);

  it.each([
    // [시간대, 순간, 그 시간대의 날짜, 시작일, 종료일]
    ["Asia/Seoul", "2026-12-26T14:59:59Z", 26, "2026-11-25", "2026-12-25"], // 대조군, 로컬 = UTC 날짜
    ["Asia/Seoul", "2026-12-26T15:00:00Z", 27, "2026-11-25", "2026-12-25"],
    ["Asia/Seoul", "2026-12-26T18:00:00Z", 27, "2026-11-25", "2026-12-25"],
    ["Asia/Seoul", "2026-12-26T23:59:59Z", 27, "2026-11-25", "2026-12-25"],
    ["Asia/Seoul", "2026-12-27T00:00:00Z", 27, "2026-11-26", "2026-12-26"], // 대조군, KST 09:00
    ["Pacific/Kiritimati", "2026-12-26T10:00:00Z", 27, "2026-11-25", "2026-12-25"], // UTC+14
    ["America/Los_Angeles", "2026-12-26T05:00:00Z", 25, "2026-11-25", "2026-12-25"],
    ["Etc/GMT+12", "2026-12-26T11:59:59Z", 25, "2026-11-25", "2026-12-25"], // UTC-12
    ["America/Los_Angeles", "2026-11-02T00:30:00Z", 1, "2026-10-01", "2026-11-01"], // 서머타임이 끝난 날, 로컬 하루 전은 25시간 전
  ])(
    "종료일은 UTC 기준 어제 — %s · %s(로컬 %i일)",
    (timeZone, instant, localDay, startDate, endDate) => {
      setClock(timeZone, instant);
      // 양성 대조: 시간대 강제가 먹지 않으면 아래 기대값이 아니라 여기서 실패한다.
      expect(new Date().getDate()).toBe(localDay);

      expect(calcDateRange("1m")).toEqual({ startDate, endDate });
    },
  );
});

describe("calcDateRange — 월말", () => {
  type UtcDate = readonly [year: number, month: number, day: number]; // 월은 1부터

  const TIME_ZONES = [
    "UTC",
    "Asia/Seoul",
    "America/Los_Angeles",
    "Pacific/Kiritimati", // UTC+14
    "Etc/GMT+12", // UTC-12
  ];

  afterEach(restoreClock);

  // 그 UTC 날짜의 첫 순간과 마지막 순간을 여러 시간대에서 읽는다. 결과는 모두 같아야 한다.
  function expectRangeOn(
    [year, month, day]: UtcDate,
    preset: DatePreset,
    expected: { startDate: string; endDate: string },
  ) {
    const instants = [
      Date.UTC(year, month - 1, day, 0, 0, 0),
      Date.UTC(year, month - 1, day, 23, 59, 59),
    ];
    for (const timeZone of TIME_ZONES) {
      for (const instant of instants) {
        setClock(timeZone, instant);
        const label = `${timeZone} ${new Date(instant).toISOString()}`;
        expect(calcDateRange(preset), label).toEqual(expected);
      }
    }
  }

  it.each<[UtcDate, DatePreset, string, string]>([
    [[2026, 3, 31], "1m", "2026-02-28", "2026-03-30"],
    [[2028, 3, 31], "1m", "2028-02-29", "2028-03-30"], // 윤년 2월
    [[2028, 3, 1], "1y", "2027-02-28", "2028-02-29"], // 종료일이 윤일
    [[2028, 3, 1], "3y", "2025-02-28", "2028-02-29"],
    [[2028, 3, 1], "5y", "2023-02-28", "2028-02-29"],
    [[2026, 5, 31], "3m", "2026-02-28", "2026-05-30"],
    [[2026, 6, 1], "1m", "2026-04-30", "2026-05-31"],
    [[2026, 6, 1], "3m", "2026-02-28", "2026-05-31"],
    [[2026, 6, 1], "6m", "2025-11-30", "2026-05-31"],
    [[2026, 8, 1], "1m", "2026-06-30", "2026-07-31"],
    [[2026, 11, 1], "6m", "2026-04-30", "2026-10-31"],
    [[2027, 1, 1], "3m", "2026-09-30", "2026-12-31"],
  ])(
    "시작 달에 그 날짜가 없으면 그 달의 마지막 날 — UTC 오늘 %o · %s → %s",
    (today, preset, startDate, endDate) => {
      expectRangeOn(today, preset, { startDate, endDate });
    },
  );

  it.each<[UtcDate, DatePreset, string, string]>([
    [[2026, 6, 15], "1m", "2026-05-14", "2026-06-14"],
    [[2026, 6, 15], "3m", "2026-03-14", "2026-06-14"],
    [[2026, 6, 15], "6m", "2025-12-14", "2026-06-14"],
    [[2026, 6, 15], "1y", "2025-06-14", "2026-06-14"],
    [[2026, 5, 31], "1m", "2026-04-30", "2026-05-30"],
    [[2026, 7, 31], "3m", "2026-04-30", "2026-07-30"],
    [[2026, 10, 31], "6m", "2026-04-30", "2026-10-30"],
    [[2026, 12, 31], "1m", "2026-11-30", "2026-12-30"],
    [[2026, 8, 1], "6m", "2026-01-31", "2026-07-31"],
  ])(
    "대조군, 그 날짜가 있으면 같은 날 — UTC 오늘 %o · %s → %s",
    (today, preset, startDate, endDate) => {
      expectRangeOn(today, preset, { startDate, endDate });
    },
  );
});
