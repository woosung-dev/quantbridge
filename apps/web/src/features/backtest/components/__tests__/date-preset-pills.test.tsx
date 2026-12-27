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

describe("calcDateRange — 월말", () => {
  type LocalDate = readonly [year: number, month: number, day: number]; // 월은 1부터

  afterEach(() => {
    vi.useRealTimers();
  });

  // 시계는 로컬 시각 생성자로 만든다. calcDateRange 가 로컬 날짜를 읽어서 ISO 문자열이면 시간대를 탄다.
  function rangeOn([year, month, day]: LocalDate, preset: DatePreset) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(year, month - 1, day, 12));
    return calcDateRange(preset);
  }

  it.each<[LocalDate, DatePreset, string, string]>([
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
    "시작 달에 그 날짜가 없으면 그 달의 마지막 날 — 오늘 %o · %s → %s",
    (today, preset, startDate, endDate) => {
      expect(rangeOn(today, preset)).toEqual({ startDate, endDate });
    },
  );

  it.each<[LocalDate, DatePreset, string, string]>([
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
    "대조군, 그 날짜가 있으면 같은 날 — 오늘 %o · %s → %s",
    (today, preset, startDate, endDate) => {
      expect(rangeOn(today, preset)).toEqual({ startDate, endDate });
    },
  );
});
