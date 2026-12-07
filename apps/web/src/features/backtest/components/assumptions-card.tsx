// 08 실행 조건 — variant-c "가정과 데이터 출처" 이식. 공용 .trust-grid/.trust-row/.disclaimer 를 소비한다.
// 프로토타입 variant-c.html:1587-1609 의 2열(실행 가정 / 데이터·비용) 구조. 봉 개수·결측 봉·소요 시간은
// 데이터 구간·봉 수·누락은 실행 당시 저장된 관측만 표시한다. 고지 문구는 프로토타입의 "샘플 데이터"
// 카피가 아니라 실데이터 화면의 정직한 가설적 결과 고지를 유지한다(카피 재설계 아님, 도메인 정합).
//
// LESSON-004: render body 에서 ref/state 변경 없음. props → 파생값만 계산.

import { AlertTriangle } from "lucide-react";

import { InfoIcon } from "@/components/info-icon";
import { researchPolicyLabel } from "@/features/strategy/research-contract";
import type { BacktestConfig, DataCoverage } from "@/features/backtest/schemas";
import { formatDate, formatDateTime, formatPercent } from "@/features/backtest/utils";
import { DEFAULT_FEES_PCT, DEFAULT_SLIPPAGE_PCT } from "@/features/backtest/cost-defaults";

// PRD `BacktestConfig` dataclass 기본값의 거울이다. ★BL-603(2026-08-07) — 종전 값은
// 거래소 공시 표준가에서 온 추정치였고, 라이브 원장 실측(taker 0.055%/leg · 진입가 잔차
// 중앙 0.014%)으로 교체했다. 백엔드 `engine/types.py` + `backtest/schemas.py` 와 **셋이
// 같이 움직여야 한다** — 여기만 낡으면 화면이 반증된 가정을 계속 주장한다.
// ★[BL-730] — 값은 `features/backtest/cost-defaults.ts` 가 갖는다. 여기서 베끼지 않는다.
const DEFAULT_FEES = DEFAULT_FEES_PCT;
const DEFAULT_SLIPPAGE = DEFAULT_SLIPPAGE_PCT;

// 엔진은 도메인 상수 — 바 단위 이벤트 루프 (ADR-011, 벡터화 아님). 내부 모듈명(pine_v2)은
// no-internal-ids 가드에 따라 노출 카피에서 제외하고, backtest-list/코크핏 칩과 같은 문구를 쓴다.
const ENGINE_LABEL = "바 단위 이벤트 루프";

interface AssumptionRow {
  readonly label: string;
  readonly value: string;
  readonly title?: string;
  readonly isDefault: boolean;
}

export interface AssumptionsCardProps {
  readonly initialCapital: number;
  readonly config?: BacktestConfig | null;
  readonly totalFees?: number | null;
  readonly totalSlippage?: number | null;
  readonly totalFunding?: number | null;
  /** true = 관측 정산 미반영, false = 펀딩 노출 없음, null/미제공 = 완전성 미검증. */
  readonly fundingDataIncomplete?: boolean | null;
  /** 데이터·기간 열 파생용 (BacktestDetail 에서 shell 이 전달). 없으면 그 행 미렌더. */
  readonly periodStart?: string | null;
  readonly periodEnd?: string | null;
  readonly ranAt?: string | null;
  readonly dataCoverage?: DataCoverage | null;
  /**
   * 엔진이 이 실행에 대해 남긴 경고 (2026-08-15 surface-truth · U8).
   *
   * ★서버는 이 값을 **계산하고 있었는데** 아무도 받지 않았다 — 엔진 주석이 스스로
   * 「사용자가 silent success 받지 않도록 노출」이라 적어 뒀는데 소비자가 0건이었다.
   * 지정가 진입처럼 **백테스트와 라이브가 다르게 행동하는** 경우가 여기로 나온다.
   *
   * ★`null`(이 컬럼 이전 실행 = 모른다)과 `[]`(경고 없이 돌았다)는 다른 값이다.
   * 둘 다 아무것도 그리지 않지만, 「모른다」를 「없다」로 바꿔 말하지 않기 위해 구분을 유지한다.
   */
  readonly warnings?: readonly string[] | null;
}

function formatUsdt(v: number): string {
  return `${v.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDT`;
}

const SIZING_SOURCE_LABEL = {
  pine: "Pine 지정",
  form: "수동 입력",
  live: "Live 미러",
  fallback: "기본값",
} as const;

// [BL-887] 주문 크기 한 행 — 값과 출처를 같이 적는다. 폼 요약(「20% · 자기자본 · Pine 지정」)과 같은 모양.
// ★`sizing` 이 없는 실행은 「기록 없음」이다. 모르는 것을 기본값이라고 적지 않는다.
function sizingRow(sizing: NonNullable<BacktestConfig>["sizing"]): AssumptionRow {
  if (sizing == null) {
    return {
      label: "주문 크기",
      value: "기록 없음",
      title: "주문 크기의 출처를 기록하기 전에 돈 실행입니다.",
      isDefault: false,
    };
  }
  const source = SIZING_SOURCE_LABEL[sizing.source];
  let size: string | null = null;
  if (sizing.source === "live") {
    size = sizing.live_position_size_pct != null ? `${sizing.live_position_size_pct}%` : null;
  } else if (sizing.source === "fallback") {
    size = "1 수량";
  } else if (sizing.qty_value != null) {
    if (sizing.qty_type === "strategy.percent_of_equity") size = `${sizing.qty_value}% · 자기자본`;
    else if (sizing.qty_type === "strategy.cash") size = formatUsdt(sizing.qty_value);
    else if (sizing.qty_type === "strategy.fixed") size = `${sizing.qty_value} 수량`;
    else size = `${sizing.qty_value}`;
  }
  return {
    label: "주문 크기",
    value: size == null ? source : `${size} · ${source}`,
    title:
      sizing.source === "pine"
        ? "Pine 코드의 strategy() 선언값으로 실행했습니다. 폼의 수동 입력보다 우선합니다."
        : undefined,
    isDefault: false,
  };
}

function daysBetween(startIso: string, endIso: string): number | null {
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return null;
  return Math.round((e - s) / (24 * 60 * 60 * 1000));
}

export function AssumptionsCard({
  initialCapital,
  config,
  totalFees,
  totalSlippage,
  totalFunding,
  fundingDataIncomplete,
  periodStart,
  periodEnd,
  ranAt,
  warnings,
  dataCoverage,
}: AssumptionsCardProps) {
  const fees = config?.fees ?? DEFAULT_FEES;
  const slippage = config?.slippage ?? DEFAULT_SLIPPAGE;
  const leverage = config?.leverage ?? 1;
  const hasMarginModel = leverage > 1;
  const hasFunding = config?.include_funding === true || totalFunding != null;
  const fundingCompletenessUnknown = hasFunding && fundingDataIncomplete == null;
  const fundingAssumption = hasFunding
    ? "펀딩 정산의 기준은 종목별 실제 정산 시각입니다 (총 펀딩·완전성 안내 참조)."
    : "펀딩 비용 미반영.";
  const isNextBarOpen = config?.fill_timing === "next_bar_open";
  const marketFillTiming = isNextBarOpen ? "다음 봉 시가" : "신호 봉 종가";

  // 실행 가정 열 (variant-c 좌열).
  const execRows: readonly AssumptionRow[] = [
    { label: "엔진", value: ENGINE_LABEL, isDefault: false },
    ...(config?.execution_policy === "code_research_v1" && config.research_execution
      ? [
          {
            label: "연구 청산",
            value: researchPolicyLabel(config.research_execution),
            isDefault: false,
          },
          {
            label: "maker 수수료",
            value: config.maker_fee == null ? "미확인" : formatPercent(config.maker_fee, 3),
            isDefault: false,
          },
          { label: "재진입", value: "새 진입 신호마다 잔량 청산 후 재진입", isDefault: false },
          {
            label: "신호 비교",
            value:
              config.research_execution.signal_mode === "shared_events"
                ? "A/B 공통 신호"
                : "포지션 반영 신호",
            isDefault: false,
          },
        ]
      : []),
    {
      label: "포지션 모델",
      value: hasMarginModel ? `${leverage}x · 롱/숏 · 격리마진` : "1x · 롱/숏",
      title: hasMarginModel
        ? `플랫 유지증거금률 0.5% · 단일 tier · Bybit 기준 강제청산 반영. tier 계단·파산수수료 미반영. ${fundingAssumption}`
        : hasFunding
          ? `강제 청산 / 유지 증거금 미반영. ${fundingAssumption}`
          : "1x 비레버리지. 롱/숏 모두 가능 (자기자본 한도 내). " +
            "전략의 수량 지정 3종 (자본 비율 / 현금 / 고정 수량) 사용. " +
            "펀딩 비용 / 강제 청산 / 유지 증거금 미반영.",
      isDefault: false,
    },
    {
      label: "체결 타이밍",
      value: isNextBarOpen ? `${marketFillTiming} (TV 정합)` : marketFillTiming,
      title:
        "시장가 주문 체결 시점. TradingView 기본은 다음 봉 시가 " +
        "(process_orders_on_close=false), QuantBridge 기본은 신호 봉 종가.",
      isDefault: config?.fill_timing == null,
    },
    {
      label: "수수료",
      // ★소수 2자리로는 0.055% 가 "0.06%" 로 반올림돼 실측값이 화면에서 사라진다.
      value: formatPercent(fees, 3),
      title:
        config?.execution_policy === "code_research_v1"
          ? `이번 연구의 taker 수수료 가정 ${formatPercent(fees, 3)}`
          : "Bybit demo 원장 실측 taker 수수료 (leg 당 0.055%) 가정",
      isDefault: config?.fees == null,
    },
    {
      label: "슬리피지",
      value: formatPercent(slippage, 3),
      title:
        config?.execution_policy === "code_research_v1"
          ? `이번 연구의 슬리피지 가정 ${formatPercent(slippage, 3)}`
          : "체결 진입가 잔차 실측 (매칭쌍 중앙 0.014%) 가정",
      isDefault: config?.slippage == null,
    },
  ];

  // 데이터·비용 열 (variant-c 우열). 스키마가 받치는 값만.
  const dataRows: AssumptionRow[] = [
    {
      label: "초기 자본",
      value: `${initialCapital.toLocaleString("en-US", { maximumFractionDigits: 0 })} USDT`,
      isDefault: false,
    },
    sizingRow(config?.sizing),
  ];
  if (periodStart != null && periodEnd != null) {
    const d = daysBetween(periodStart, periodEnd);
    dataRows.push({
      label: "요청 기간",
      value: `${formatDate(periodStart)} ~ ${formatDate(periodEnd)}${d != null ? ` (${d}일)` : ""}`,
      isDefault: false,
    });
  }
  dataRows.push({
    label: "실제 데이터 구간",
    value:
      dataCoverage?.actual_start && dataCoverage.actual_end
        ? `${formatDateTime(dataCoverage.actual_start)} ~ ${formatDateTime(dataCoverage.actual_end)}`
        : "미기록: 요청 기간과 같다고 보장할 수 없습니다",
    isDefault: false,
  });
  if (dataCoverage) {
    dataRows.push({
      label: "사용 봉 / 예상 봉",
      value: `${dataCoverage.bar_count.toLocaleString()} / ${dataCoverage.expected_bars.toLocaleString()}`,
      isDefault: false,
    });
    dataRows.push({
      label: "누락 봉",
      value: `${dataCoverage.missing_bars.toLocaleString()}개`,
      isDefault: false,
    });
  }
  if (ranAt != null) {
    dataRows.push({ label: "실행 시각", value: formatDateTime(ranAt), isDefault: false });
  }
  if (totalFees != null) {
    dataRows.push({ label: "총 수수료", value: formatUsdt(totalFees), isDefault: false });
  }
  if (totalSlippage != null) {
    dataRows.push({ label: "총 슬리피지", value: formatUsdt(totalSlippage), isDefault: false });
  }
  if (totalFunding != null) {
    dataRows.push({
      label: "총 펀딩",
      value: formatUsdt(totalFunding),
      title:
        "관측 정산 시각의 rate와 해당 봉 종가×수량으로 근사한 펀딩 순액. 양수 = 지급, 음수 = 수취. 데이터 완전성은 별도 확인합니다.",
      isDefault: false,
    });
  }

  // 수수료 + 슬리피지 모두 default = BE config 미응답.
  const allAssumptionsDefaulted = execRows.slice(3).every((it) => it.isDefault);

  return (
    <section className="card" aria-label="백테스트 가정">
      {allAssumptionsDefaulted ? (
        <div className="card-head">
          <span className="card-sub assumptions-notice" data-testid="assumptions-default-notice">
            <InfoIcon />
            표준 가정값 (BE config 미응답)
          </span>
        </div>
      ) : null}

      <div className="trust-grid">
        <div className="trust-col">
          {execRows.map((row) => (
            <TrustRow key={row.label} row={row} />
          ))}
        </div>
        <div className="trust-col">
          {dataRows.map((row) => (
            <TrustRow key={row.label} row={row} />
          ))}
        </div>
      </div>

      <p className="disclaimer" data-testid="backtest-honesty-note">
        <InfoIcon />
        <span>
          가설적 결과입니다. 후행 데이터로 계산되며 위 수수료·슬리피지가 차감된 순(net) 수치입니다.
          체결 가정. 시장가는 {marketFillTiming}, 지정가·스톱은 다음 봉 이후 트리거가에 체결됩니다.
        </span>
      </p>

      {dataCoverage && dataCoverage.missing_bars > 0 ? (
        <p className="disclaimer report-note-warn" data-testid="backtest-data-incomplete-note">
          <AlertTriangle aria-hidden="true" />
          <span>
            요청 기간에 누락된 캔들이 있습니다. 이 결과는 확보된 봉만 계산했으며, 전체 요청 기간의
            성과를 보장하지 않습니다.
          </span>
        </p>
      ) : null}

      {fundingDataIncomplete === true ? (
        <p className="disclaimer report-note-warn" data-testid="backtest-funding-incomplete-note">
          <AlertTriangle aria-hidden="true" />
          <span>
            펀딩 정산 미반영 또는 완전성 불명 구간이 있습니다. 미반영 정산은 지급·수취 양쪽일 수
            있으므로 손익 영향의 방향과 크기를 단정할 수 없습니다.
          </span>
        </p>
      ) : null}

      {fundingCompletenessUnknown ? (
        <p className="disclaimer report-note-warn" data-testid="backtest-funding-unverified-note">
          <AlertTriangle aria-hidden="true" />
          <span>
            펀딩 정산 데이터 완전성 미검증.{" "}
            {totalFunding == null
              ? "총액이 없어 실제 정산 반영 여부를 확인할 수 없습니다."
              : "모든 정산 시각·구간이 반영되었는지 확인되지 않았습니다."}
          </span>
        </p>
      ) : null}

      {warnings != null && warnings.length > 0 ? (
        <div className="disclaimer report-note-warn" data-testid="backtest-engine-warnings">
          <AlertTriangle aria-hidden="true" />
          <div>
            <p>이 실행에서 엔진이 남긴 알림입니다. 숫자를 읽기 전에 먼저 보세요.</p>
            {/*
             * ★건수를 세지 않는다 (2026-08-15 적대 리뷰 P3). 서버는 서로 다른 경고가 상한
             * (50건)을 넘으면 **합성 요약 한 줄**("… N건이 더 있습니다")을 배열 끝에 붙인다.
             * 그 배열 길이를 「엔진이 남긴 알림 수」로 말하면 **51건**이라 거짓이다(실제 60).
             * 잘렸다는 사실은 그 마지막 줄이 스스로 말하므로, 화면은 세지 말고 그대로 인쇄한다.
             */}
            <ul>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** trust-key 는 라벨 텍스트 노드 + (기본) 마크를 함께 담고 title 을 갖는다. */
function TrustRow({ row }: { row: AssumptionRow }) {
  return (
    <div className="trust-row">
      <span className="trust-key" title={row.title}>
        <span>{row.label}</span>
        {row.isDefault ? <span className="dim"> (기본)</span> : null}
      </span>
      <span className="trust-val">{row.value}</span>
    </div>
  );
}
