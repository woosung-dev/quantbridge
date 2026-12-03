// useChartTheme 이 테마 토글 뒤 옛 테마 팔레트를 새 키로 캐시하지 않는지 검사하는 회귀 테스트
//
// next-themes 의 setTheme 는 state 만 먼저 바꾸고 `<html>` 클래스는 커밋 뒤 effect 에서 바꾼다.
// 그래서 resolvedTheme 가 'light' 로 바뀐 렌더에서도 DOM 에는 아직 `.dark` 가 남아 있다.
// 이 테스트는 그 순서(resolvedTheme 먼저 → 클래스 나중)를 그대로 재현한다.
// jsdom 은 스타일시트의 커스텀 프로퍼티를 해석하지 못하므로 인라인 style 로 값을 넣는다.

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const themeState = vi.hoisted(() => ({ resolvedTheme: "dark" as string | undefined }));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: themeState.resolvedTheme }),
}));

import { useChartTheme } from "@/lib/chart-tokens";

const DARK_BULLISH = "#2dd4a7";
const LIGHT_BULLISH = "#074b34";

function applyThemeClass(theme: "dark" | "light"): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.setProperty("--bullish", theme === "dark" ? DARK_BULLISH : LIGHT_BULLISH);
}

afterEach(() => {
  document.documentElement.classList.remove("dark");
  document.documentElement.style.removeProperty("--bullish");
});

describe("useChartTheme 테마 토글", () => {
  it("resolvedTheme 가 클래스보다 먼저 바뀌어도 클래스 변경 뒤 새 테마 팔레트를 준다", async () => {
    themeState.resolvedTheme = "dark";
    applyThemeClass("dark");
    const { result, rerender } = renderHook(() => useChartTheme());
    expect(result.current.bullish).toBe(DARK_BULLISH);

    // setTheme("light") 직후 렌더 — state 는 light, DOM 은 아직 dark
    themeState.resolvedTheme = "light";
    rerender();

    // next-themes 의 effect 가 클래스를 바꾼다
    await act(async () => {
      applyThemeClass("light");
    });

    expect(result.current.bullish).toBe(LIGHT_BULLISH);
  });
});
