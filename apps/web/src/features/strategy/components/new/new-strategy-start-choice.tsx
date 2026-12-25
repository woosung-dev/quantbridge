"use client";

// 새 전략 만들기 — 시작 방법 선택(코드가 있다 / 말로 설명한다). 순수 표현이다.
// 선택 상태와 포커스 이동은 NewStrategyWizard 가 쥔다. children 은 「말로」 쪽이 펼치는 AI 초안 영역이다.

import type { ReactNode } from "react";
import { FileCode2Icon, MessageSquareTextIcon } from "lucide-react";

/** null = 아직 고르지 않음. 고르지 않아도 아래 붙여넣기 흐름은 그대로 쓸 수 있다. */
export type StartMode = "pine" | "ai" | null;

interface NewStrategyStartChoiceProps {
  startMode: StartMode;
  onChoosePine: () => void;
  onChooseAi: () => void;
  children?: ReactNode;
}

export function NewStrategyStartChoice({
  startMode,
  onChoosePine,
  onChooseAi,
  children,
}: NewStrategyStartChoiceProps) {
  return (
    <section className="section" aria-label="시작 방법">
      <header className="section-head">
        <h2 className="section-title">어떻게 시작할까요?</h2>
        <p className="section-desc">
          코드가 없어도 시작할 수 있습니다. 어느 쪽을 고르든 마지막에 전략 이름을 적고 저장합니다.
        </p>
      </header>

      <fieldset className="diag-2 m-0 min-w-0 border-0 p-0" aria-label="시작 방법 선택">
        <button
          type="button"
          className={`card cta cursor-pointer text-left${startMode === "pine" ? " recommended" : ""}`}
          aria-pressed={startMode === "pine"}
          onClick={onChoosePine}
        >
          <span className="cta-icon" aria-hidden="true">
            <FileCode2Icon />
          </span>
          <span className="cta-title">Pine 코드가 있어요</span>
          <span className="cta-desc">TradingView 에서 복사한 코드를 붙여넣거나 파일을 엽니다.</span>
        </button>
        <button
          type="button"
          className={`card cta cursor-pointer text-left${startMode === "ai" ? " recommended" : ""}`}
          aria-pressed={startMode === "ai"}
          onClick={onChooseAi}
        >
          <span className="cta-icon" aria-hidden="true">
            <MessageSquareTextIcon />
          </span>
          <span className="cta-title">말로 설명할게요</span>
          <span className="cta-desc">
            언제 사고팔지 적으면 AI 가 코드 초안을 만듭니다. 코드를 몰라도 됩니다.
          </span>
        </button>
      </fieldset>

      {children}
    </section>
  );
}
