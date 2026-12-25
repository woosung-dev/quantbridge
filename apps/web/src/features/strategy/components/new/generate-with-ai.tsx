"use client";

// [ADR-041] 자연어 → 전략 생성.
//
// ★★**Pine 이 정본이고 Python 은 사람이 읽는 뷰다.** 둘이 어긋나는 것을 **막을 수단이 없고**,
//   이 화면은 그 위험을 제거하는 대신 **가시화**한다([ADR-041] §트레이드오프).
//   그래서 문구가 「다릅니다」가 아니라 「**다를 수 있습니다**」다 — 탐지기는 식별자 집합 비교라
//   「의미가 같은데 표현이 다름」과 「표현이 같은데 의미가 다름」을 완전히 못 가른다.
// ★판정(실행 가능/미지원)은 LLM 이 아니라 서버의 `analyze_coverage` 가 낸다.
// ★생성은 **저장하지 않는다** — 사용자가 검토하고 「이 코드 쓰기」를 눌러야 소스에 들어간다.

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

import { StateBox } from "@/components/state-box";
import { useGenerateStrategy } from "@/features/strategy/hooks";
import { hasDrift } from "@/features/strategy/schemas";
import { ApiError } from "@/lib/api-client";
import { CHIP_TONE_CLASS } from "@/lib/labels";
import { TableScrollRegion } from "@/components/table-scroll-region";

// 서버 계약(`GenerateStrategyRequest`)과 **같은 수**여야 한다. 어긋나면 화면이 통과시킨 입력이 422 가 된다.
const PROMPT_MIN = 10;
const PROMPT_MAX = 2000;

/**
 * 생성 실패를 「왜」와 「그래서 무엇을」로 나눠 말한다. 코드는 `strategy/router.py` 의 `/generate` 가 낸다.
 *
 * ★503 은 「AI 미설정」과 「모든 AI 서비스 호출 실패」를 **합친** 코드다. 화면이 둘을 못 가르므로
 *   「꺼져 있습니다」라고 단정하지 않는다.
 */
function describeGenerateFailure(error: unknown): { title: string; body: string } {
  if (error instanceof ApiError) {
    if (error.code === "generate_provider_unavailable") {
      return {
        title: "지금은 AI 초안을 쓸 수 없습니다.",
        body: "서버에 AI 가 연결돼 있지 않거나 AI 서비스가 답하지 않습니다. 바로 다시 눌러도 같을 수 있으니 「예제로 원문 바꾸기」로 먼저 시작해 보세요.",
      };
    }
    if (error.code === "generate_provider_timeout") {
      return {
        title: "AI 가 제시간에 답하지 않았습니다.",
        body: "적어 주신 설명은 그대로 있습니다. 잠시 후 다시 눌러 주세요.",
      };
    }
    if (error.status === 429) {
      return {
        title: "짧은 시간에 너무 많이 요청했습니다.",
        body: "적어 주신 설명은 그대로 있습니다. 1분쯤 뒤에 다시 눌러 주세요.",
      };
    }
  }
  return {
    title: "전략을 만들지 못했습니다.",
    body: "잠시 후 다시 시도해 주세요. 계속 실패하면 「예제로 원문 바꾸기」로 먼저 시작할 수 있습니다.",
  };
}

export function GenerateWithAI({
  symbol,
  timeframe,
  currentPine,
  hasName,
  focusRequest,
  onUsePine,
}: {
  symbol: string;
  timeframe: string;
  /** 편집기의 현재 원문. 만든 코드와 같으면 「편집기에 들어 있다」고 말한다. */
  currentPine: string;
  /** 전략 이름이 채워졌는가 — 저장까지 남은 일이 달라진다. */
  hasName: boolean;
  /** 늘어날 때마다 입력칸에 포커스한다. 0 이면 포커스를 옮기지 않는다(`?start=ai` 진입). */
  focusRequest: number;
  /** 검토를 마친 Pine 을 편집기로 넣는다. ★정본은 언제나 Pine 이다. */
  onUsePine: (pine: string) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const tooShort = prompt.trim().length > 0 && prompt.trim().length < PROMPT_MIN;
  const generate = useGenerateStrategy();
  const result = generate.data ?? null;
  const failure = generate.isError ? describeGenerateFailure(generate.error) : null;
  // 클릭 여부가 아니라 **편집기의 현재 내용**으로 판단한다. 그 뒤 원문을 고치면 안내도 사라진다.
  const isApplied = result?.is_runnable === true && currentPine === result.pine_source;

  const promptRef = useRef<HTMLTextAreaElement>(null);
  const nextStepRef = useRef<HTMLElement>(null);

  // 이 컴포넌트는 지연 로드라 「말로 설명할게요」를 누른 순간에는 입력칸이 아직 없을 수 있다.
  useEffect(() => {
    if (focusRequest > 0) promptRef.current?.focus();
  }, [focusRequest]);

  const handleUsePine = (pine: string) => {
    flushSync(() => onUsePine(pine));
    // ★다음 버튼(「전략으로 저장」)은 다른 카드에 생긴다. 누른 자리에 확인과 다음 할 일을 띄우고
    //   포커스를 옮겨 화면 안으로 들인다.
    nextStepRef.current?.focus();
    toast.success("생성한 Pine 을 편집기에 넣었습니다. 기존 소스는 덮어썼습니다.");
  };

  return (
    <div className="brief-section" data-testid="generate-with-ai">
      <label className="field-label" htmlFor="generate-prompt">
        어떤 전략을 원하시나요?
      </label>
      <textarea
        ref={promptRef}
        id="generate-prompt"
        className="textarea"
        rows={3}
        // ★서버 계약이 `Field(min_length=10, max_length=2000)` 이다. 상한을 화면이 막지 않으면
        //   사용자는 422 를 받고 「잠시 후 다시 시도」라는, 절대 통하지 않는 조언을 듣는다.
        maxLength={PROMPT_MAX}
        aria-describedby="generate-prompt-hint"
        placeholder="예: RSI 가 30 아래로 내려갔다 올라오면 롱, 70 위에서 청산"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
      />
      <p className="field-hint" id="generate-prompt-hint">
        {tooShort
          ? `조금 더 자세히 적어주세요. ${PROMPT_MIN}자 이상 필요합니다. (현재 ${prompt.trim().length}자)`
          : `${prompt.length} / ${PROMPT_MAX}자`}
      </p>
      <p className="field-hint">
        {symbol} · {timeframe} 봉 기준으로 만듭니다. 아래 「기본 정보」에서 바꿀 수 있습니다.
      </p>
      <button
        type="button"
        className="btn btn-ghost btn-xs"
        disabled={prompt.trim().length < 10 || generate.isPending}
        onClick={() => generate.mutate({ prompt: prompt.trim(), symbol, timeframe })}
      >
        {generate.isPending ? "만드는 중..." : "AI 로 만들기"}
      </button>
      <p className="strip-note">
        <span>
          만든 결과는 <strong>바로 저장되지 않습니다.</strong> 검토한 뒤 직접 넣으세요. 실행 가능
          여부는 AI 가 아니라 코드 분석기가 판정합니다.
        </span>
      </p>

      {failure ? (
        <StateBox testId="generate-error" tone="failed" title={failure.title} body={failure.body}>
          <a className="btn btn-ghost btn-xs" href="#strategy-pine-source">
            예제 버튼으로 가기
          </a>
        </StateBox>
      ) : null}

      <p className="sr-only" role="status">
        {generate.isPending
          ? "전략을 만들고 있습니다."
          : result
            ? `전략을 만들었습니다. ${result.is_runnable ? "실행 가능합니다." : "실행 불가입니다."}`
            : ""}
      </p>

      {result ? (
        <div className="brief-section" data-testid="generate-result">
          <div className="brief-verdict">
            <span
              className={result.is_runnable ? CHIP_TONE_CLASS.done : CHIP_TONE_CLASS.warn}
              data-testid="generate-verdict"
            >
              {result.is_runnable ? "실행 가능" : "실행 불가"}
            </span>
          </div>

          {result.is_runnable ? null : (
            <div data-testid="generate-blocked">
              <p className="metric-group-title">지원하지 않는 함수가 있습니다</p>
              <ul className="brief-list">
                {result.unsupported.map((name) => (
                  <li className="mono" key={name}>
                    {name}
                  </li>
                ))}
              </ul>
              <p className="strip-note">
                <span>
                  미지원 함수가 하나라도 있으면 <strong>부분 실행하지 않습니다</strong>. 요청을 바꿔
                  다시 만들어 보세요.
                </span>
              </p>
            </div>
          )}

          {hasDrift(result.drift) && result.drift ? (
            <StateBox
              testId="generate-drift"
              tone="failed"
              title="AI 가 쓴 두 버전이 서로 다를 수 있습니다."
            >
              {/* `body` 는 34ch 가운데 정렬이라 이 길이의 글이 좁고 길게 쪼개진다. */}
              <p className="state-body max-w-[60ch] text-left">
                AI 는 같은 전략을 실행용 Pine 코드와 읽기용 파이썬으로 따로 씁니다. 두 글에 쓰인
                이름만 비교했더니 어긋난 것이 있지만, 정말 다른 전략인지는 확정하지 못합니다.
                실행되는 것은 아래 Pine 코드뿐입니다.
              </p>
              <p className="state-body max-w-[60ch] text-left" data-testid="generate-drift-action">
                <strong>이렇게 하세요.</strong> 저장한 뒤 백테스트의 거래 내역에서 사고판 시점이
                설명과 맞는지 확인하세요. 다르면 조건을 더 자세히 적어 다시 만드세요.
              </p>
              {/* ★어긋난 식별자를 보여주지 않으면 「다를 수 있다」가 확인 불가능한 주장이 된다. */}
              <details className="max-w-full">
                <summary>
                  {`어긋난 이름 보기 (${result.drift.only_in_llm.length + result.drift.only_in_rendered.length}개)`}
                </summary>
                {result.drift.only_in_llm.length > 0 ? (
                  <p className="dim mono break-words">
                    {`파이썬에만: ${result.drift.only_in_llm.join(", ")}`}
                  </p>
                ) : null}
                {result.drift.only_in_rendered.length > 0 ? (
                  <p className="dim mono break-words">
                    {`Pine 에만: ${result.drift.only_in_rendered.join(", ")}`}
                  </p>
                ) : null}
              </details>
            </StateBox>
          ) : null}

          {/* ★AI 층 격리 — 위의 판정 칩·미지원 목록은 코드 분석기 산출이고 여기는 LLM 산문이다.
              같은 서체·같은 좌측 바로 나란히 두면 사용자가 어느 줄이 검증된 사실인지 못 가른다. */}
          {result.notes.length > 0 ? (
            <div className="narrative" data-testid="generate-notes">
              <div className="brief-verdict">
                <span className="chip ai">AI 가 덧붙인 말 · 판정이 아닙니다</span>
              </div>
              <ul className="brief-list">
                {result.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <TableScrollRegion label="생성된 Pine 소스">
            <pre className="python-view">
              <code>{result.pine_source}</code>
            </pre>
          </TableScrollRegion>

          <button
            type="button"
            className={isApplied ? "btn btn-ghost btn-xs" : "btn btn-primary btn-xs"}
            disabled={!result.is_runnable}
            onClick={() => handleUsePine(result.pine_source)}
          >
            이 Pine 코드 쓰기
          </button>

          {isApplied ? (
            <section
              ref={nextStepRef}
              tabIndex={-1}
              aria-label="다음 할 일"
              data-testid="generate-next-step"
            >
              <StateBox
                title="편집기에 넣었습니다. 아직 저장되지 않았습니다."
                body={
                  hasName
                    ? "이제 지원 여부 판정을 확인하고 「전략으로 저장」을 누르세요."
                    : "이제 전략 이름을 적고 「전략으로 저장」을 누르세요."
                }
              >
                <div className="state-actions">
                  {hasName ? null : (
                    <a className="btn btn-primary btn-xs" href="#f-name">
                      전략 이름 적기
                    </a>
                  )}
                  <a
                    className={hasName ? "btn btn-primary btn-xs" : "btn btn-ghost btn-xs"}
                    href="#strategy-parse-result"
                  >
                    「전략으로 저장」으로 가기
                  </a>
                </div>
              </StateBox>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
