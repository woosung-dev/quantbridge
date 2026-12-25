// 차트 위 마우스 휠을 페이지 스크롤로 돌려준다. Ctrl/⌘+휠(트랙패드 핀치 포함)만 차트로 보낸다.
//
// lightweight-charts 4.2.3 의 `handleScale.mouseWheel`·`handleScroll.mouseWheel` 은 boolean 이라
// 「보조 키를 눌렀을 때만」을 표현하지 못한다(typings.d.ts 의 HandleScaleOptions). 끄면 Ctrl+휠도
// 함께 죽는다. 그래서 라이브러리가 자기 요소에 단 wheel 리스너(항상 preventDefault)에 닿기 전에
// 캡처 단계에서 멈춘다. 전파만 멈추므로 브라우저 기본 스크롤은 그대로 일어난다.
// 트랙패드 핀치는 브라우저가 ctrlKey=true 인 wheel 로 보내므로 확대가 유지된다.

import type { WheelEvent } from "react";

export function releasePlainWheelToPage(event: WheelEvent<HTMLElement>): void {
  if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
}

export const CHART_WHEEL_HINT =
  "차트 확대는 Ctrl(⌘)+휠이나 핀치, 이동은 드래그입니다. 휠만 굴리면 페이지가 스크롤됩니다.";
