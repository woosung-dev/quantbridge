"use client";

// 새 전략 만들기 — 01 기본 정보 구획(이름·심볼·타임프레임·설명). 순수 표현이다.
// 상태와 draft 게이트(이름 입력 시 promptDismissed)는 NewStrategyWizard 가 쥔다.

export const SYMBOL_OPTIONS = ["BTC/USDT", "ETH/USDT", "SOL/USDT"] as const;
export const TIMEFRAME_OPTIONS = ["15m", "1h", "4h", "1d"] as const;

interface NewStrategyBasicInfoProps {
  name: string;
  symbol: string;
  timeframe: string;
  description: string;
  onNameChange: (value: string) => void;
  onSymbolChange: (value: string) => void;
  onTimeframeChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
}

export function NewStrategyBasicInfo({
  name,
  symbol,
  timeframe,
  description,
  onNameChange,
  onSymbolChange,
  onTimeframeChange,
  onDescriptionChange,
}: NewStrategyBasicInfoProps) {
  return (
    <section className="section" aria-label="기본 정보">
      <header className="section-head">
        <p className="eyebrow">
          <span className="num">01</span> 기본 정보
        </p>
        <h2 className="section-title">전략 이름과 시장</h2>
        <p className="section-desc">
          여기서 고른 심볼과 타임프레임이 백테스트와 주문에 그대로 쓰입니다.
        </p>
      </header>

      <div className="card">
        <div className="card-body">
          <div className="field-grid">
            <div className="field span-2">
              <label className="field-label" htmlFor="f-name">
                전략 이름
              </label>
              <input
                // AI 초안의 「전략 이름 적기」 링크가 여기로 온다 — 고정 상단바에 라벨까지 가리지 않게 띄운다.
                className="input scroll-mt-[calc(var(--topbar-h)+48px)]"
                id="f-name"
                type="text"
                maxLength={120}
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="예: MA Crossover Strategy"
              />
              <span className="field-hint">목록과 리포트 제목에 그대로 표시됩니다.</span>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="f-symbol">
                심볼
              </label>
              <select
                className="select"
                id="f-symbol"
                value={symbol}
                onChange={(e) => onSymbolChange(e.target.value)}
              >
                {SYMBOL_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="field-hint">연결된 거래소는 Bybit 하나입니다.</span>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="f-tf">
                타임프레임
              </label>
              <select
                className="select"
                id="f-tf"
                value={timeframe}
                onChange={(e) => onTimeframeChange(e.target.value)}
              >
                {TIMEFRAME_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <span className="field-hint">선택한 봉 주기로 전략을 검사하고 실행합니다.</span>
            </div>

            <div className="field span-2">
              <label className="field-label" htmlFor="f-desc">
                설명
              </label>
              <textarea
                className="textarea"
                id="f-desc"
                maxLength={2000}
                value={description}
                onChange={(e) => onDescriptionChange(e.target.value)}
                placeholder="이 전략으로 검증하려는 가설을 적어 두면 나중에 결과와 비교하기 쉽습니다."
              />
              <span className="field-hint">선택 항목입니다. 나중에 수정할 수 있습니다.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
