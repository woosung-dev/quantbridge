"use client";

// 새 전략 만들기 — 04 진단 구획(지원 함수 사전 + 저장된 초안). 순수 표현이다.
// 초안 복원·저장 핸들러는 NewStrategyWizard 가 쥔다.

import { InfoIcon, SaveIcon } from "lucide-react";

import { StateBox } from "@/components/state-box";
import { formatDateTime } from "@/lib/format";
import type { useDraftSnapshot } from "@/features/strategy/draft";
import { PINE_FUNCTION_LEXICON } from "@/features/strategy/pine-lexicon";

// 지원 함수 사전(04 진단) — pine-lexicon 정적 상수를 삽입 순서대로 나열한다. 동기 데이터라
// 로딩/스켈레톤 상태가 없다(§4.9 가짜 로딩 금지). 실제 지원 여부 판정은 서버 파서가 한다.
const LEXICON_ENTRIES = Object.entries(PINE_FUNCTION_LEXICON);
// 지원 함수 사전 목록 — 입력과 무관한 정적 JSX 라 모듈 스코프로 올린다(rendering-hoist-jsx).
// ★위저드는 Monaco 키 입력마다 다시 그려지므로, 컴포넌트 안에 두면 사전 항목 전부를
//   입력마다 다시 만든다.
// ★tabIndex/role — 이 목록은 `max-height: 236px` 안에서 1,102px 를 스크롤한다.
// 포커스 가능한 자식이 하나도 없어서 **키보드 사용자는 866px 를 읽을 방법이
// 없었다**(2026-09-06 실측, axe `scrollable-region-focusable` serious).
// ★`role="region"` 을 붙이지 않는다 — `ul` 의 list 롤을 덮어써 「N개 항목」
// 안내가 사라진다. 포커스 가능성만 주고 이름은 `aria-label` 로 단다.
// ★`TableScrollRegion` 을 못 쓴다 — 그것은 `div` 래퍼이고 여기는 `ul` 자신이
// 스크롤 컨테이너다(래퍼를 끼우면 list 롤과 항목 수 안내가 갈라진다).
const LEXICON_LIST = (
  <ul
    className="lexicon-list"
    data-testid="lexicon-list"
    // biome-ignore lint/a11y/noNoninteractiveTabindex: 스크롤 컨테이너는 tabindex=0 이 있어야 키보드로 스크롤된다(WCAG 2.1.1). 위젯화가 아니다.
    tabIndex={0}
    aria-label={`지원 함수 사전 ${LEXICON_ENTRIES.length}종`}
  >
    {LEXICON_ENTRIES.map(([fnName, desc]) => (
      <li key={fnName}>
        <code className="mono">{fnName}</code>
        <span>{desc.summary}</span>
      </li>
    ))}
  </ul>
);

interface NewStrategyDiagnosticsSectionProps {
  availableDraft: ReturnType<typeof useDraftSnapshot>;
  hasMeaningfulDraft: boolean;
  onRestore: () => void;
  onSaveDraft: () => void;
}

export function NewStrategyDiagnosticsSection({
  availableDraft,
  hasMeaningfulDraft,
  onRestore,
  onSaveDraft,
}: NewStrategyDiagnosticsSectionProps) {
  return (
    <section className="section" aria-label="진단">
      <header className="section-head">
        <p className="eyebrow">
          <span className="num">04</span> 진단
        </p>
        <h2 className="section-title">지원 함수와 저장된 초안</h2>
        <p className="section-desc">
          지원 함수의 의미를 찾아보고, 이 브라우저에 저장된 초안을 이어서 작성할 수 있습니다.
        </p>
      </header>

      <div className="diag-2">
        {/* (a) 지원 함수 사전 — pine-lexicon 정적 목록 (backed) */}
        <article className="card diag" aria-label="지원 함수 사전">
          <div className="card-head">
            <div>
              <h3 className="card-title">지원 함수 사전</h3>
              <p className="card-sub">지원 함수 {LEXICON_ENTRIES.length}종의 의미</p>
            </div>
          </div>
          <div className="card-body">
            {LEXICON_LIST}
            <p className="state-note">
              <InfoIcon aria-hidden="true" />
              미지원 함수가 하나라도 있으면 부분 실행 없이 전체를 지원되지 않음으로 처리합니다.
            </p>
          </div>
        </article>

        {/* (b) 저장된 초안 — localStorage draft (이 브라우저에만 남음) */}
        <article className="card diag" aria-label="저장된 초안">
          <div className="card-head">
            <div>
              <h3 className="card-title">저장된 초안</h3>
              <p className="card-sub">이 브라우저에만 남습니다.</p>
            </div>
          </div>
          <div className="card-body">
            {hasMeaningfulDraft && availableDraft ? (
              <div className="draft-present" data-testid="draft-present">
                <p className="draft-meta">
                  {formatDateTime(availableDraft.savedAt)}에 저장한 초안이 있습니다.
                  {availableDraft.metadata.name ? ` 이름 "${availableDraft.metadata.name}".` : ""}
                </p>
                <div className="draft-actions">
                  <button className="btn btn-ghost btn-xs" type="button" onClick={onRestore}>
                    이어서 작성
                  </button>
                  <button className="btn btn-ghost btn-xs" type="button" onClick={onSaveDraft}>
                    <SaveIcon aria-hidden="true" />
                    지금 다시 저장
                  </button>
                </div>
              </div>
            ) : (
              <StateBox
                testId="draft-empty"
                icon={<SaveIcon />}
                title="저장된 초안이 없습니다."
                body="지금 입력한 내용을 초안으로 두면 파싱 검사에 실패해도 원문이 남습니다."
              >
                <button className="btn btn-ghost" type="button" onClick={onSaveDraft}>
                  <SaveIcon aria-hidden="true" />
                  현재 입력을 초안으로 저장
                </button>
              </StateBox>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
