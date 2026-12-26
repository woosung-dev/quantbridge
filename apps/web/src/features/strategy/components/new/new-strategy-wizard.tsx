"use client";

// 새 전략 만들기 — C 디자인 언어 이식 (screen-07). 프로토타입의 좌(기본정보 + Pine 소스) /
// 우(파싱 결과) 단일 페이지 레이아웃을 따른다. 이전 스텝 위저드(method/code/metadata step)는 폐기.
// 초기 자본 필드는 CreateStrategyRequest 에 대응 필드가 0건이라 렌더하지 않는다(§4.9).
// draft(localStorage) 복원과 create/parse 훅은 그대로 보존한다.

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { FileCode2Icon, FolderOpenIcon, SaveIcon, SearchIcon } from "lucide-react";

import { PineEditor, type PineEditorHandle } from "@/components/monaco/pine-editor";
import { useAuthCtx } from "@/hooks/use-auth-ctx";
import { useCreateStrategy, useCurrentSourceParse } from "@/features/strategy/hooks";
import { handleMutationError } from "@/features/strategy/error-handler";
import {
  clearOtherUsersDrafts,
  clearWizardDraft,
  saveWizardDraft,
  useAutoSaveDraft,
  useDraftSnapshot,
} from "@/features/strategy/draft";

import { DraftRestoreDialog } from "./draft-restore-dialog";
import { NewStrategyBasicInfo, SYMBOL_OPTIONS, TIMEFRAME_OPTIONS } from "./new-strategy-basic-info";
import { NewStrategyDiagnosticsSection } from "./new-strategy-diagnostics-section";
import { NewStrategyStartChoice, type StartMode } from "./new-strategy-start-choice";
import { ParseResultPanel } from "./parse-result-panel";

const GenerateWithAI = dynamic(() => import("./generate-with-ai").then((m) => m.GenerateWithAI));

// 레포 내 실존 예제 스크립트. apps/web/public/samples/ema-crossover.pine (정적 자산).
const EXAMPLE_PINE_URL = "/samples/ema-crossover.pine";

export function NewStrategyWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userId } = useAuthCtx();

  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState<string>(SYMBOL_OPTIONS[0]);
  const [timeframe, setTimeframe] = useState<string>(TIMEFRAME_OPTIONS[1]);
  const [description, setDescription] = useState("");
  const [pineSource, setPineSource] = useState("");
  // `?start=ai` — 온보딩 완주 화면이 거는 링크. 처음부터 AI 초안을 펼친다.
  const [startMode, setStartMode] = useState<StartMode>(() =>
    searchParams.get("start") === "ai" ? "ai" : null,
  );
  // 한 번 연 AI 초안은 접어도 마운트해 둔다 — 적던 요청과 만든 결과가 사라지지 않게 한다.
  const [hasOpenedAi, setHasOpenedAi] = useState(startMode === "ai");
  const [aiFocusRequest, setAiFocusRequest] = useState(0);
  const pineEditorRef = useRef<PineEditorHandle>(null);
  const pineSourceSectionRef = useRef<HTMLElement>(null);

  const handleRevealLine = useCallback((line: number) => {
    const sourceSection = pineSourceSectionRef.current;
    const revealed = pineEditorRef.current?.revealLine1(line) ?? false;
    if (!revealed) sourceSection?.focus({ preventScroll: true });
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sourceSection?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  const handleChoosePine = () => {
    // AI 초안이 접힌 **뒤의** 위치로 스크롤해야 하므로 상태를 먼저 반영한다.
    flushSync(() => setStartMode("pine"));
    handleRevealLine(1);
  };

  const handleChooseAi = () => {
    setStartMode("ai");
    setHasOpenedAi(true);
    setAiFocusRequest((count) => count + 1);
  };

  // 파일 열기(로컬 파일 선택 → 소스 주입) + 예제 불러오기(정적 자산 fetch → 소스 주입).
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exampleLoading, setExampleLoading] = useState(false);

  // Draft 복원 — render-time 에 localStorage 를 derive (LESSON-004, set-state-in-effect 금지).
  const availableDraft = useDraftSnapshot(userId);
  // 의미 있는 초안 = 원문 또는 이름이 있는 것. 자동 저장이 만드는 빈 초안(원문·이름 없음)은
  // 저장된 작업이 없는 것과 같으므로 04 진단 카드에서 빈 상태로 취급한다(복원 Dialog 와 같은 게이트).
  const hasMeaningfulDraft =
    availableDraft !== null &&
    (availableDraft.pineSource.trim().length > 0 || Boolean(availableDraft.metadata.name));
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [restorePromptHidden, setRestorePromptHidden] = useState(false);
  const shouldPromptRestore = !promptDismissed && hasMeaningfulDraft;

  // ★복원 모달은 **이전 세션의** 초안에만 뜬다(BL-823). useDraftSnapshot 이 라이브 구독이라
  //   useAutoSaveDraft/수동 저장이 방금 쓴 「지금 세션의」 초안을 즉시 되읽는다 — 이 세션에서
  //   저장을 만들 수 있는 입력이 시작되면 게이트를 닫는다. 전부 이벤트 핸들러 안 setState 다
  //   (H-1: 구독 결과를 dep 로 갖는 effect 를 쓰면 dev 전용 무한 루프가 된다).
  const applyPineSource = (value: string) => {
    setPineSource(value);
    setPromptDismissed(true);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    setPromptDismissed(true);
  };

  // 계정 전환 대비 — 다른 userId 의 잔여 draft 를 best-effort 로 정리.
  useEffect(() => {
    if (!userId) return;
    clearOtherUsersDrafts(userId);
  }, [userId]);

  useAutoSaveDraft(
    userId,
    {
      method: "direct",
      pineSource,
      metadata: { name, description, symbol, timeframe },
    },
    !shouldPromptRestore,
  );

  // 파싱 — debounce 후 자동(useQuery, StrictMode 안전) + ⌘+Enter 수동(mutation).
  const {
    result: parseResult,
    loading: parseLoading,
    error: parseError,
    parse,
  } = useCurrentSourceParse(pineSource);

  const create = useCreateStrategy();

  const trimmedName = name.trim();
  const canSave =
    trimmedName.length > 0 && pineSource.trim().length > 0 && parseResult?.is_runnable === true;

  const handleSave = () => {
    if (!canSave || create.isPending) return;
    create.mutate(
      {
        name: trimmedName,
        description: description.trim() ? description.trim() : null,
        symbol: symbol || null,
        timeframe: timeframe || null,
        tags: [],
        pine_source: pineSource,
      },
      {
        onSuccess: (data) => {
          clearWizardDraft(userId);
          toast.success(`"${data.name}" 전략이 생성되었습니다`);
          // Sprint 14 Phase A: webhook plaintext 1회 노출을 위해 편집 화면 webhook 컨텍스트로 진입.
          router.push(`/strategies/${data.id}/edit?tab=webhook`);
        },
        onError: (err) => handleMutationError(err),
      },
    );
  };

  const handleSaveDraft = () => {
    saveWizardDraft(userId, {
      method: "direct",
      pineSource,
      metadata: { name, description, symbol, timeframe },
    });
    setPromptDismissed(true);
    toast.success("초안을 저장했습니다");
  };

  const handleOpenFile = () => fileInputRef.current?.click();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // 같은 파일 재선택 허용
    if (!file) return;
    try {
      const text = await file.text();
      applyPineSource(text);
      toast.success(`"${file.name}" 을 불러왔습니다`);
    } catch {
      toast.error("파일을 읽지 못했습니다");
    }
  };

  const handleLoadExample = async () => {
    setExampleLoading(true);
    try {
      const res = await fetch(EXAMPLE_PINE_URL);
      if (!res.ok) throw new Error(`샘플 응답 ${res.status}`);
      const text = await res.text();
      applyPineSource(text);
      toast.success("예제 스크립트를 불러왔습니다");
    } catch {
      toast.error("예제를 불러오지 못했습니다");
    } finally {
      setExampleLoading(false);
    }
  };

  const handleRestore = () => {
    if (availableDraft) {
      setPineSource(availableDraft.pineSource);
      if (availableDraft.metadata.name) setName(availableDraft.metadata.name);
      if (availableDraft.metadata.description) setDescription(availableDraft.metadata.description);
      if (availableDraft.metadata.symbol) setSymbol(availableDraft.metadata.symbol);
      if (availableDraft.metadata.timeframe) setTimeframe(availableDraft.metadata.timeframe);
    }
    setPromptDismissed(true);
  };

  const handleDiscardDraft = () => {
    clearWizardDraft(userId);
    setPromptDismissed(true);
  };

  return (
    <div className="page strategy-create">
      {/* ===== 화면 헤더 ===== */}
      <section className="card" aria-label="새 전략 개요">
        <div className="report">
          <div>
            <h1 className="report-title">새 전략</h1>
            <div className="report-meta">
              <span className="chip">{symbol}</span>
              <span className="chip">{timeframe}</span>
              <span className="chip">Bybit</span>
              <span className="chip accent">봉마다 원문 실행</span>
            </div>
          </div>
          <div className="report-actions">
            <Link className="btn btn-ghost" href="/strategies">
              취소
            </Link>
            <button className="btn" type="button" onClick={handleSaveDraft}>
              <SaveIcon aria-hidden="true" />
              초안 저장
            </button>
          </div>
        </div>
      </section>

      {/* ===== 시작 방법 ===== */}
      <NewStrategyStartChoice
        startMode={startMode}
        onChoosePine={handleChoosePine}
        onChooseAi={handleChooseAi}
      >
        {/* [ADR-041] 자연어 → 전략 생성. ★결과는 **바로 저장되지 않는다** —
            `applyPineSource` 로 편집기에 넣을 뿐이고 판정은 아래 03 파싱 결과가 다시 낸다. */}
        {hasOpenedAi ? (
          <div className="card create-ai-tools" hidden={startMode !== "ai"}>
            <div className="card-body">
              <GenerateWithAI
                symbol={symbol}
                timeframe={timeframe}
                currentPine={pineSource}
                hasName={trimmedName.length > 0}
                focusRequest={aiFocusRequest}
                onUsePine={applyPineSource}
              />
            </div>
          </div>
        ) : null}
      </NewStrategyStartChoice>

      <div className="create-grid">
        {/* ============ 좌: 입력 ============ */}
        <div className="create-col">
          {/* ===== 01 기본 정보 ===== */}
          <NewStrategyBasicInfo
            name={name}
            symbol={symbol}
            timeframe={timeframe}
            description={description}
            onNameChange={handleNameChange}
            onSymbolChange={setSymbol}
            onTimeframeChange={setTimeframe}
            onDescriptionChange={setDescription}
          />

          {/* ===== 02 Pine 소스 ===== */}
          <section
            className="section"
            id="strategy-pine-source"
            aria-label="Pine 소스"
            tabIndex={-1}
            ref={pineSourceSectionRef}
          >
            <header className="section-head">
              <p className="eyebrow">
                <span className="num">02</span> Pine 소스
              </p>
              <h2 className="section-title">스크립트 붙여넣기</h2>
              <p className="section-desc">
                TradingView 에서 복사한 Pine 원문을 그대로 붙여넣습니다. 변환하지 않고 원문을
                보관합니다.
              </p>
            </header>

            <div className="card">
              <div className="card-head">
                <div>
                  <h3 className="card-title">Pine Script 원문</h3>
                  <p className="card-sub">봉마다 원문 실행 · ⌘/Ctrl+Enter 로 즉시 파싱</p>
                </div>
                <div className="toolbar">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pine,.txt,text/plain"
                    onChange={handleFileChange}
                    hidden
                    data-testid="pine-file-input"
                  />
                  <button className="btn btn-ghost" type="button" onClick={handleOpenFile}>
                    <FolderOpenIcon aria-hidden="true" />
                    파일 열기
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    onClick={handleLoadExample}
                    disabled={exampleLoading}
                  >
                    <FileCode2Icon aria-hidden="true" />
                    예제로 원문 바꾸기
                  </button>
                  <button
                    className="btn btn-primary"
                    type="button"
                    onClick={parse}
                    disabled={pineSource.trim().length === 0}
                  >
                    <SearchIcon aria-hidden="true" />
                    파싱 검사
                  </button>
                  {pineSource.trim() ? (
                    <a className="btn btn-ghost" href="#strategy-parse-result">
                      판정 결과 보기
                    </a>
                  ) : null}
                </div>
              </div>

              <div className="card-body">
                <div className="editor-shell">
                  <PineEditor
                    ref={pineEditorRef}
                    value={pineSource}
                    onChange={applyPineSource}
                    onTriggerParse={parse}
                    height={360}
                  />
                </div>
              </div>

              <p className="disclaimer">
                <span>지원 여부는 서버에서 판정하며, Pine 원문은 변환 없이 봉마다 실행됩니다.</span>
              </p>
              <p className="disclaimer">
                키보드로 나가기: Mac Ctrl+Shift+M / Windows·Linux Ctrl+M 후 Tab을 누르세요.
              </p>
            </div>
          </section>
        </div>

        {/* ============ 우: 파싱 결과 ============ */}
        <div className="create-col">
          <section
            className="section"
            id="strategy-parse-result"
            aria-label="파싱 결과"
            tabIndex={-1}
          >
            <header className="section-head">
              <p className="eyebrow">
                <span className="num">03</span> 파싱 결과
              </p>
              <h2 className="section-title">지원 여부 판정</h2>
              <p className="section-desc">
                붙여넣은 스크립트를 서버가 파싱해 지원 여부를 판정합니다.
              </p>
              <a className="btn btn-ghost" href="#strategy-pine-source">
                원문 다시 보기
              </a>
            </header>

            <ParseResultPanel
              result={parseResult}
              loading={parseLoading}
              error={parseError}
              onSave={handleSave}
              saving={create.isPending}
              canSave={canSave}
              indicatorCode={pineSource}
              onRevealLine={handleRevealLine}
              onConverted={(result) => {
                applyPineSource(result.converted_code);
                if (result.warnings.length > 0) {
                  toast.info(result.warnings.join("\n"));
                }
              }}
            />
          </section>
        </div>
      </div>

      {/* ===== 04 진단 ===== */}
      <NewStrategyDiagnosticsSection
        availableDraft={availableDraft}
        hasMeaningfulDraft={hasMeaningfulDraft}
        onRestore={handleRestore}
        onSaveDraft={handleSaveDraft}
      />

      {/* Draft 복원 Dialog */}
      <DraftRestoreDialog
        open={shouldPromptRestore && !restorePromptHidden}
        savedAt={availableDraft?.savedAt}
        onHide={() => setRestorePromptHidden(true)}
        onDiscard={handleDiscardDraft}
        onRestore={handleRestore}
      />
    </div>
  );
}
